# Shared JDK validation and pinned dependencies for verification and Windows packaging.
function Get-ProjectJava {
    param([string]$JavaHome)

    if (-not $JavaHome) { $JavaHome = $env:JAVA_HOME }
    if (-not $JavaHome) {
        $compiler = Get-Command javac -ErrorAction SilentlyContinue
        if (-not $compiler) {
            throw 'JDK 25 is missing from PATH. Pass -JavaHome or set JAVA_HOME to a complete JDK 25.'
        }
        $JavaHome = Split-Path (Split-Path $compiler.Source -Parent) -Parent
    }
    $JavaHome = [IO.Path]::GetFullPath($JavaHome)
    $java = Join-Path $JavaHome 'bin/java.exe'
    $javac = Join-Path $JavaHome 'bin/javac.exe'
    if (-not (Test-Path -LiteralPath $java) -or -not (Test-Path -LiteralPath $javac)) {
        throw 'A complete JDK 25 is required. Pass -JavaHome or set JAVA_HOME.'
    }
    $compilerVersion = & $javac -version 2>&1
    if ($LASTEXITCODE -ne 0 -or "$compilerVersion" -notmatch '^javac 25(?:\.|$)') {
        throw "JDK 25 is required; found $compilerVersion."
    }
    $previousErrors = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $runtimeVersion = (& $java -version 2>&1 | Out-String)
        if ($LASTEXITCODE -ne 0 -or $runtimeVersion -notmatch 'version "25(?:\.|\")') {
            throw 'The Java runtime must also be version 25.'
        }
    } finally {
        $ErrorActionPreference = $previousErrors
    }
    [pscustomobject]@{ Home = $JavaHome; Java = $java; Javac = $javac; Version = "$compilerVersion" }
}

function Get-ProjectDependencies {
    param([string]$ProjectRoot)

    [xml]$pom = Get-Content -LiteralPath (Join-Path $ProjectRoot 'pom.xml')
    foreach ($runtime in $pom.project.dependencies.dependency) {
        if ($runtime.scope -in @('test', 'provided')) { continue }
        $version = [string]$runtime.version
        $artifact = [string]$runtime.artifactId
        $groupPath = ([string]$runtime.groupId).Replace('.', '/')
        $dependency = Join-Path $ProjectRoot "target/dependency/$artifact-$version.jar"
        if (-not (Test-Path -LiteralPath $dependency)) {
            New-Item -ItemType Directory -Force (Split-Path $dependency -Parent) | Out-Null
            $cached = Join-Path $env:USERPROFILE ".m2/repository/$groupPath/$artifact/$version/$artifact-$version.jar"
            if (Test-Path -LiteralPath $cached) { Copy-Item -LiteralPath $cached -Destination $dependency }
            else {
                Write-Host "Downloading $artifact $version..."
                Invoke-WebRequest "https://repo.maven.apache.org/maven2/$groupPath/$artifact/$version/$artifact-$version.jar" -OutFile "$dependency.download"
                Move-Item -LiteralPath "$dependency.download" -Destination $dependency -Force
            }
        }
        $dependency
    }
}
