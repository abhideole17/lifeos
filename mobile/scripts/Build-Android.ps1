param(
    [string]$BuildDirectory = (Join-Path $env:LOCALAPPDATA 'LIFEOS\android-build'),
    [string]$OutputPath = '',
    [string]$Architectures = 'arm64-v8a,x86_64'
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$buildRoot = [IO.Path]::GetFullPath($BuildDirectory)
if ($buildRoot.Length -gt 80) { throw 'Use a shorter BuildDirectory to avoid Windows native compiler path limits.' }
if ($buildRoot.StartsWith($projectRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'BuildDirectory must be outside the source tree.' }
if ($Architectures -notmatch '^(arm64-v8a|armeabi-v7a|x86_64)(,(arm64-v8a|armeabi-v7a|x86_64))*$') { throw 'Invalid Android architectures.' }
if (-not $OutputPath) { $OutputPath = Join-Path $projectRoot '..\..\LIFEOS-android.apk' }
$OutputPath = [IO.Path]::GetFullPath($OutputPath)
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not $env:JAVA_HOME) {
    $studioJava = 'C:\Program Files\Android\Android Studio\jbr'
    if (Test-Path -LiteralPath (Join-Path $studioJava 'bin\java.exe')) { $env:JAVA_HOME = $studioJava }
    else { $env:JAVA_HOME = Split-Path (Split-Path (Get-Command java.exe).Source -Parent) -Parent }
}
$env:PATH = (Join-Path $env:JAVA_HOME 'bin') + ';' + $env:PATH
if ([int]((& node.exe --version).TrimStart('v').Split('.')[0]) -lt 24) { throw 'Node.js 24 or newer is required.' }
$marker = Join-Path $buildRoot '.lifeos-build-cache'
if ((Test-Path -LiteralPath $buildRoot) -and -not (Test-Path -LiteralPath $marker) -and (Get-ChildItem -LiteralPath $buildRoot -Force | Select-Object -First 1)) {
    throw 'BuildDirectory already contains unrelated files. Choose a new empty build directory.'
}
New-Item -ItemType Directory -Path $buildRoot -Force | Out-Null
Set-Content -LiteralPath $marker -Value 'LIFEOS generated build cache' -Encoding ascii
$exclusions = @('node_modules', 'android', 'ios', '.git', '.expo', 'dist', '.credentials') | ForEach-Object { Join-Path $projectRoot $_ }
& robocopy.exe $projectRoot $buildRoot /E /XO /NFL /NDL /NJH /NJS /XD $exclusions | Out-Null
if ($LASTEXITCODE -gt 7) { throw 'Could not copy the source to the short build directory.' }
$lockHash = (Get-FileHash -LiteralPath (Join-Path $buildRoot 'package-lock.json') -Algorithm SHA256).Hash
$lockMarker = Join-Path $buildRoot '.lifeos-lock-sha256'
Push-Location $buildRoot
try {
    if (-not (Test-Path node_modules) -or -not (Test-Path -LiteralPath $lockMarker) -or (Get-Content -LiteralPath $lockMarker -Raw).Trim() -ne $lockHash) {
        & npm.cmd ci --no-fund
        if ($LASTEXITCODE) { throw 'npm ci failed.' }
        Set-Content -LiteralPath $lockMarker -Value $lockHash -Encoding ascii
    }
    & npx.cmd expo prebuild --platform android --no-install --no-clean
    if ($LASTEXITCODE) { throw 'Android prebuild failed.' }
    # Regenerate this single derived cache: interrupted settings evaluation can update
    # lock hashes before replacing the old native-module list.
    $autolinkCache = Join-Path $buildRoot 'android\build\generated\autolinking\autolinking.json'
    if (Test-Path -LiteralPath $autolinkCache) { Remove-Item -LiteralPath $autolinkCache }
    Push-Location android
    try {
        & .\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=$Architectures" --max-workers=2 --no-daemon '-Dhttp.nonProxyHosts=*'
        if ($LASTEXITCODE) { throw 'Android compilation failed. See the first Gradle error above.' }
    } finally { Pop-Location }
    $unsigned = Join-Path $buildRoot 'android\app\build\outputs\apk\release\app-release.apk'
    if (-not (Test-Path -LiteralPath $unsigned)) { throw 'Gradle did not produce the APK.' }
    $credentials = Join-Path $projectRoot '.credentials'
    New-Item -ItemType Directory -Path $credentials -Force | Out-Null
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    & icacls.exe $credentials /inheritance:r /grant:r "${identity}:(OI)(CI)F" | Out-Null
    if ($LASTEXITCODE) { throw 'Could not protect the private signing-key directory.' }
    $passwordFile = Join-Path $credentials 'preview-password.txt'
    $keystore = Join-Path $credentials 'lifeos-preview.jks'
    if (-not (Test-Path -LiteralPath $passwordFile)) {
        $random = New-Object byte[] 36
        $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
        $generator.GetBytes($random)
        $generator.Dispose()
        Set-Content -LiteralPath $passwordFile -Value ([Convert]::ToBase64String($random)) -Encoding ascii
    }
    $env:LIFEOS_SIGNING_PASSWORD = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
    try {
        if (-not (Test-Path -LiteralPath $keystore)) {
            & (Join-Path $env:JAVA_HOME 'bin\keytool.exe') -genkeypair -noprompt -keystore $keystore -storepass:env LIFEOS_SIGNING_PASSWORD -keypass:env LIFEOS_SIGNING_PASSWORD -alias lifeos-preview -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=LIFEOS Android Preview, OU=Personal Applications, O=LIFEOS'
            if ($LASTEXITCODE) { throw 'Could not create the private preview signing key.' }
        }
        $buildTools = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'build-tools') -Directory | Sort-Object { [version]($_.Name -replace '-.*$', '') } -Descending | Select-Object -First 1
        $signer = Join-Path $buildTools.FullName 'apksigner.bat'
        New-Item -ItemType Directory -Path (Split-Path $OutputPath -Parent) -Force | Out-Null
        & $signer sign --ks $keystore --ks-key-alias lifeos-preview --ks-pass env:LIFEOS_SIGNING_PASSWORD --key-pass env:LIFEOS_SIGNING_PASSWORD --v4-signing-enabled false --out $OutputPath $unsigned
        if ($LASTEXITCODE) { throw 'APK signing failed.' }
        & $signer verify --verbose $OutputPath
        if ($LASTEXITCODE) { throw 'APK signature verification failed.' }
    } finally { Remove-Item Env:LIFEOS_SIGNING_PASSWORD -ErrorAction SilentlyContinue }
    $checksum = (Get-FileHash -LiteralPath $OutputPath -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -LiteralPath ($OutputPath + '.sha256') -Value ($checksum + '  ' + (Split-Path $OutputPath -Leaf)) -Encoding ascii
    Write-Output "Installable APK: $OutputPath"
    Write-Output "SHA-256: $checksum"
    Write-Output 'Keep mobile/.credentials private and backed up; it is needed to sign compatible updates.'
} finally { Pop-Location }
