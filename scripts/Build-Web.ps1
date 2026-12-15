[CmdletBinding()]
param([string]$JavaHome, [string]$Maven = 'mvn.cmd')
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
$originalJava = $env:JAVA_HOME
try {
    . "$PSScriptRoot/BuildSupport.ps1"
    $jdk = Get-ProjectJava -JavaHome $JavaHome
    $env:JAVA_HOME = $jdk.Home
    $tools = 'target/web-tools'
    $classes = 'target/web-classes'
    $out = 'web/dist'
    New-Item -ItemType Directory -Force $classes,$out | Out-Null
    if (!(Test-Path "$tools/teavm-cli-0.14.1.jar")) {
        if ($Maven -eq 'mvn.cmd' -and !(Get-Command $Maven -ErrorAction SilentlyContinue)) {
            $Maven = Get-ChildItem "$env:USERPROFILE/.m2/wrapper/dists" -Recurse -Filter mvn.cmd -ErrorAction SilentlyContinue |
                Select-Object -First 1 -ExpandProperty FullName
            if (!$Maven) { throw 'Install Maven or pass -Maven with the path to mvn.cmd.' }
        }
        & $Maven -B -ntp -f web/pom.xml org.apache.maven.plugins:maven-dependency-plugin:3.8.1:copy-dependencies '-DoutputDirectory=../target/web-tools'
        if ($LASTEXITCODE) { throw 'Cannot resolve TeaVM' }
    }
    $deps = @(Get-ProjectDependencies -ProjectRoot $PWD.Path) -join ';'
    $domain = @(Get-ChildItem src/main/java/dndcompanion/domain -Recurse -Filter *.java | ForEach-Object FullName)
    $export = @('src/main/java/dndcompanion/persistence/SQLiteSpellRepository.java','web/ExportCatalog.java')
    & $jdk.Javac -encoding UTF-8 -cp $deps -d target/web-export $domain $export src/main/java/dndcompanion/persistence/BundledSpells.java
    if ($LASTEXITCODE) { throw 'Catalog compilation failed' }
    & $jdk.Java --enable-native-access=ALL-UNNAMED -cp "target/web-export;$deps" ExportCatalog src/main/resources/spells/spells.db "$out/spells.json"
    if ($LASTEXITCODE) { throw 'Catalog export failed' }
    $bridge = @(Get-ChildItem web/java -Filter *.java | ForEach-Object FullName)
    & $jdk.Javac --release 21 -encoding UTF-8 -cp "$tools/*" -d $classes $domain $bridge
    if ($LASTEXITCODE) { throw 'Web compilation failed' }
    & $jdk.Java -cp "$classes;$tools/*" org.teavm.cli.TeaVMRunner --js-module-type es2015 -m -d $out -f rules.js dndcompanion.web.WebRules
    if ($LASTEXITCODE) { throw 'TeaVM failed' }
    Copy-Item src/main/resources/icons/app-icon.png,src/main/resources/icons/sidebar-icons.svg,src/main/resources/icons/metamagic-icons.svg,SPELL_DATA_LICENSE.md $out -Force
    Copy-Item web/public/* $out -Force
    $files = Get-Content web/assets.json -Raw | ConvertFrom-Json
    $assets = @($files | ForEach-Object { Join-Path $out $_ })
    Compress-Archive -LiteralPath $assets -DestinationPath target/DnD-Companion-web.zip -Force
    Write-Host "Web build ready in $out and target/DnD-Companion-web.zip"
} finally {
    $env:JAVA_HOME = $originalJava
    Pop-Location
}
