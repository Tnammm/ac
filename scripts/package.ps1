. "$PSScriptRoot/common.ps1"
$version=(Get-Content package.json -Raw|ConvertFrom-Json).version
$source=Join-Path $env:CARGO_TARGET_DIR "release\bundle\nsis\YoungDaSick Evrima Player Overlay_$($version)_x64-setup.exe"
Copy-Item -LiteralPath $source -Destination Evrima-Setup-x64.exe -Force
$hash=(Get-FileHash Evrima-Setup-x64.exe).Hash.ToLowerInvariant()
if($hash -ne (Get-FileHash $source).Hash){throw 'Hash mismatch'}
"$hash  Evrima-Setup-x64.exe" | Set-Content Evrima-Setup-x64.exe.sha256 -Encoding ascii
Write-OverlayLog "Installer $version SHA256 $hash"
