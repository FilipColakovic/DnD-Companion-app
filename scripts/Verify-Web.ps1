[CmdletBinding()]
param([string]$JavaHome, [string]$Maven = 'mvn.cmd', [string]$BrowserPath)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
$originalBrowser = $env:BROWSER_PATH
try {
    . "$PSScriptRoot/BuildSupport.ps1"
    $jdk = Get-ProjectJava -JavaHome $JavaHome
    if ($BrowserPath) { $env:BROWSER_PATH = $BrowserPath }
    & "$PSScriptRoot/Build-Web.ps1" -JavaHome $jdk.Home -Maven $Maven
    $deps = @(Get-ProjectDependencies -ProjectRoot $PWD.Path) -join ';'
    $cp = "target/web-export;src/main/resources;$deps"
    & $jdk.Javac -encoding UTF-8 -cp $cp -d target/web-export src/main/java/dndcompanion/persistence/CharacterJson.java
    if ($LASTEXITCODE) { throw 'Character JSON compilation failed' }
    & $jdk.Java --enable-native-access=ALL-UNNAMED -cp $cp web/CheckTransfer.java write
    if ($LASTEXITCODE) { throw 'Test character export failed' }
    & node web/test-rules.mjs
    if ($LASTEXITCODE) { throw 'Browser rules checks failed' }
    & $jdk.Java --enable-native-access=ALL-UNNAMED -cp $cp web/CheckTransfer.java read
    if ($LASTEXITCODE) { throw 'Desktop round trip failed' }
    if (!(Test-Path 'target/web-test/node_modules/playwright-core')) {
        & npm.cmd install --prefix target/web-test playwright-core@1.58.2 --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'Playwright setup failed' }
    }
    & node web/test-browser.cjs
    if ($LASTEXITCODE) { throw 'Browser checks failed' }
} finally {
    $env:BROWSER_PATH = $originalBrowser
    Pop-Location
}
