$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not $env:JAVA_HOME) {
    $studioJbr = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
    if (Test-Path (Join-Path $studioJbr 'bin\java.exe')) { $env:JAVA_HOME = $studioJbr }
}
if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
    $defaultSdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
    if (Test-Path $defaultSdk) { $env:ANDROID_HOME = $defaultSdk }
}

& .\node_modules\.bin\expo.cmd prebuild --platform android --no-install
if ($LASTEXITCODE -ne 0) { throw 'Expo Android prebuild failed.' }

$wrapperPath = Join-Path $PSScriptRoot 'android\gradle\wrapper\gradle-wrapper.properties'
$wrapper = Get-Content -LiteralPath $wrapperPath -Raw
$wrapper = $wrapper -replace '(?m)^networkTimeout=\d+', 'networkTimeout=120000'

# Expo regenerates this file during prebuild. Use Gradle's direct endpoint for 9.4.1.
$distribution = 'distributionUrl=https\://services.gradle.org/distributions/gradle-9.4.1-bin.zip'
$checksum = '2ab2958f2a1e51120c326cad6f385153bb11ee93b3c216c5fccebfdfbb7ec6cb'
if ($env:LOCAL_TUNES_GRADLE_ZIP -and -not $wrapper.Contains($distribution)) {
    throw 'The local ZIP option expects the generated Gradle 9.4.1 binary distribution.'
}
if ($wrapper.Contains($distribution)) {
    $download = $distribution.Replace('services.gradle.org', 'downloads.gradle.org')
    if ($env:LOCAL_TUNES_GRADLE_ZIP) {
        $zip = Get-Item -LiteralPath $env:LOCAL_TUNES_GRADLE_ZIP
        if ($zip.PSIsContainer -or $zip.Name -ne 'gradle-9.4.1-bin.zip') {
            throw 'LOCAL_TUNES_GRADLE_ZIP must point to gradle-9.4.1-bin.zip.'
        }
        $sha256 = [Security.Cryptography.SHA256]::Create()
        $stream = $zip.OpenRead()
        try {
            $actualChecksum = [BitConverter]::ToString($sha256.ComputeHash($stream)).Replace('-', '')
        } finally {
            $stream.Dispose()
            $sha256.Dispose()
        }
        if ($actualChecksum -ne $checksum) {
            throw 'The local Gradle ZIP does not match the official SHA-256 checksum.'
        }
        $download = 'distributionUrl=' + ([uri]::new($zip.FullName).AbsoluteUri -replace ':', '\:')
    }
    $wrapper = $wrapper.Replace($distribution, $download)
    if ($wrapper -notmatch '(?m)^distributionSha256Sum=') {
        $wrapper = $wrapper.TrimEnd() + "`r`ndistributionSha256Sum=$checksum`r`n"
    }
}
[IO.File]::WriteAllText($wrapperPath, $wrapper)

Push-Location android
try {
    & .\gradlew.bat :app:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Gradle could not assemble the APK.' }
} finally {
    Pop-Location
}

New-Item -ItemType Directory -Path dist -Force | Out-Null
Copy-Item android\app\build\outputs\apk\release\app-release.apk dist\LocalTunes.apk
Write-Output (Resolve-Path dist\LocalTunes.apk).Path
