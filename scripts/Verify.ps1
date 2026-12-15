[CmdletBinding()]
param(
    [string]$JavaHome,
    [switch]$Headless
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
    . (Join-Path $PSScriptRoot 'BuildSupport.ps1')
    $toolchain = Get-ProjectJava -JavaHome $JavaHome
    $java = $toolchain.Java
    $javac = $toolchain.Javac
    $compilerVersion = $toolchain.Version
    $output = Join-Path $projectRoot 'target/verification'
    $classes = Join-Path $output 'classes'
    $resolvedClasses = [System.IO.Path]::GetFullPath($classes)
    $targetRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot 'target')) + [System.IO.Path]::DirectorySeparatorChar
    if (-not $resolvedClasses.StartsWith($targetRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw 'Refusing to clean a classes directory outside the project target directory.'
    }
    if (Test-Path $resolvedClasses) { Remove-Item -LiteralPath $resolvedClasses -Recurse -Force }
    New-Item -ItemType Directory -Force $classes | Out-Null
    $runtimeClasspath = (@(Get-ProjectDependencies -ProjectRoot $projectRoot) -join ';')
    $sources = @(Get-ChildItem src/main/java,src/test/java -Recurse -Filter *.java | ForEach-Object FullName)
    Write-Host "Compiling $($sources.Count) sources with $compilerVersion..."
    & $javac -encoding UTF-8 -cp $runtimeClasspath -d $classes $sources
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
    Copy-Item src/main/resources/* $classes -Recurse -Force
    $headlessChecks = @('SorcererChecks','PlayChecks','SpellBookChecks','SpeciesChecks','GrimoireChecks','DamageDiceChecks','SpellRulesChecks','CharacterStoreChecks','SpellRepositoryChecks','CleanupRulesChecks','FeatEffectsChecks','FeatRemovalChecks','FighterChecks','RosterStoreChecks','LaunchPathChecks')
    $failed = @()
    $passed = 0
    $skipped = 0
    foreach ($source in (Get-ChildItem src/test/java -Recurse -Filter *Checks.java | Sort-Object FullName)) {
        $content = Get-Content $source.FullName -Raw
        if ($content -notmatch 'public static void main\(') { continue }
        $package = [regex]::Match($content, 'package\s+([\w.]+);').Groups[1].Value
        $check = "$package.$($source.BaseName)"
        if ($Headless -and $source.BaseName -notin $headlessChecks) {
            Write-Host "SKIP $check (requires desktop verification)"
            $skipped++
            continue
        }
        Write-Host "RUN  $check"
        $ErrorActionPreference = 'Continue'
        & $java --enable-native-access=ALL-UNNAMED "-Djava.awt.headless=$($Headless.IsPresent.ToString().ToLowerInvariant())" -cp "$classes;$runtimeClasspath" $check 2>&1 | Tee-Object -FilePath (Join-Path $output "$($source.BaseName).log")
        $ErrorActionPreference = 'Stop'
        if ($LASTEXITCODE -eq 0) { Write-Host "PASS $check"; $passed++ }
        else { Write-Host "FAIL $check"; $failed += $check }
    }
    Write-Host "Verification: $passed passed, $($failed.Count) failed, $skipped skipped. Logs: $output"
    if ($failed.Count) { throw "Failed checks: $($failed -join ', ')" }
} catch {
    Write-Host "Verification failed: $_" -ForegroundColor Red
    exit 1
} finally {
    Pop-Location
}
