[CmdletBinding()]
param(
    [string]$JavaHome,
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version = '1.0.0'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
    if ($env:OS -ne 'Windows_NT') { throw 'Build the Windows executable on Windows.' }
    . (Join-Path $PSScriptRoot 'BuildSupport.ps1')
    $toolchain = Get-ProjectJava -JavaHome $JavaHome
    $jar = Join-Path $toolchain.Home 'bin/jar.exe'
    $jpackage = Join-Path $toolchain.Home 'bin/jpackage.exe'
    if (-not (Test-Path -LiteralPath $jar) -or -not (Test-Path -LiteralPath $jpackage)) {
        throw 'The selected JDK must include jar and jpackage.'
    }
    $dependencies = @(Get-ProjectDependencies -ProjectRoot $projectRoot)
    $work = Join-Path $projectRoot 'target/windows-package'
    $destination = Join-Path $projectRoot 'target/dist'
    $appName = 'DnD Companion'
    $image = Join-Path $destination $appName
    $archive = Join-Path $destination "DnD-Companion-$Version-windows.zip"
    $targetRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot 'target')) + [IO.Path]::DirectorySeparatorChar
    foreach ($generated in @($work, $image)) {
        $resolved = [IO.Path]::GetFullPath($generated)
        if (-not $resolved.StartsWith($targetRoot, [StringComparison]::OrdinalIgnoreCase)) {
            throw "Refusing to clean a directory outside target: $resolved"
        }
        if (Test-Path -LiteralPath $resolved) { Remove-Item -LiteralPath $resolved -Recurse -Force }
    }
    $classes = Join-Path $work 'classes'
    $input = Join-Path $work 'input'
    New-Item -ItemType Directory -Force $classes, $input, $destination | Out-Null
    $sources = @(Get-ChildItem src/main/java -Recurse -Filter *.java | ForEach-Object FullName)
    Write-Host "Compiling $($sources.Count) production sources with $($toolchain.Version)..."
    & $toolchain.Javac -encoding UTF-8 -cp ($dependencies -join ';') -d $classes $sources
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
    Copy-Item src/main/resources/* $classes -Recurse -Force
    foreach ($dependency in $dependencies) { Copy-Item -LiteralPath $dependency -Destination $input }
    $manifest = Join-Path $work 'MANIFEST.MF'
    $classPath = ($dependencies | ForEach-Object { Split-Path $_ -Leaf }) -join ' '
    [IO.File]::WriteAllText($manifest, "Manifest-Version: 1.0`r`nClass-Path: $classPath`r`n`r`n", [Text.UTF8Encoding]::new($false))
    & $jar --create --file (Join-Path $input 'DnDCompanion.jar') --main-class dndcompanion.Main --manifest $manifest -C $classes .
    if ($LASTEXITCODE -ne 0) { throw 'JAR creation failed.' }
    $icon = Join-Path $work 'app-icon.ico'
    & $toolchain.Java (Join-Path $PSScriptRoot 'BuildWindowsIcon.java') 'src/main/resources/icons/app-icon.png' $icon
    if ($LASTEXITCODE -ne 0) { throw 'Windows icon conversion failed.' }
    Write-Host 'Building the Windows executable and bundled Java runtime...'
    & $jpackage --type app-image --name $appName --app-version $Version `
        --description 'Offline PHB 2024 character and spell companion' --vendor 'DnD Companion' `
        --input $input --main-jar DnDCompanion.jar --main-class dndcompanion.Main `
        --dest $destination --icon $icon `
        --add-modules 'java.desktop,java.sql,java.management,java.naming,jdk.unsupported,jdk.crypto.ec,jdk.charsets' `
        --jlink-options '--strip-debug --no-man-pages --no-header-files' `
        --java-options '--enable-native-access=ALL-UNNAMED' `
        --java-options '-Ddndcompanion.dataDir=$LOCALAPPDATA/DnDCompanion/data'
    if ($LASTEXITCODE -ne 0) { throw 'Windows packaging failed.' }
    Copy-Item -LiteralPath SPELL_DATA_LICENSE.md -Destination $image
    $instructions = @'
DnD Companion

Double-click DnD Companion.exe to start. Java is included.
Keep this entire folder together; do not copy only the EXE.
To share the app, send the ZIP and extract it before running.

Saves: %LOCALAPPDATA%\DnDCompanion\data\characters.db
The package starts with a new roster. Use JSON export/import to transfer existing characters.
Rebuilding or replacing the app folder does not remove saved characters.
'@
    [IO.File]::WriteAllText((Join-Path $image 'Start here.txt'), $instructions, [Text.UTF8Encoding]::new($false))
    Write-Host 'Creating the distributable ZIP...'
    Compress-Archive -LiteralPath $image -DestinationPath $archive -Force
    Write-Host "EXE: $(Join-Path $image "$appName.exe")"
    Write-Host "ZIP: $archive"
} catch {
    Write-Host "Packaging failed: $_" -ForegroundColor Red
    exit 1
} finally {
    Pop-Location
}
