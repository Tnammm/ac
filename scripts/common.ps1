$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$runtime=Join-Path $env:LOCALAPPDATA YoungDaSickPlayer
$env:CARGO_TARGET_DIR=Join-Path $env:LOCALAPPDATA youngdasic-overlay-cargo-target
$env:Path="$env:USERPROFILE\.cargo\bin;$env:Path"
$exe=Join-Path $env:CARGO_TARGET_DIR 'release\youngdasic-evrima-overlay.exe'
$node=Join-Path $env:ProgramFiles 'nodejs\node.exe'
$service=Join-Path $root 'backend\server.mjs'
$db=Join-Path $runtime player.sqlite
New-Item -ItemType Directory -Force $runtime | Out-Null
Set-Location $root
function Get-OverlayHealth {
 $result=Invoke-RestMethod -Uri 'http://127.0.0.1:17863/health' -TimeoutSec 3
 if($result.service -ne 'YoungDaSick' -or $result.db -ne 1 -or $result.version -ne '1.6.0'){throw 'Port conflict or incompatible backend'}
 return $result
}
function Assert-OverlayNode {
 if(!(Test-Path $node) -or [int](& $node -p 'process.versions.node.split(".")[0]') -lt 26){throw 'Install Node.js 26 x64 in Program Files'}
}
function Write-OverlayLog($message){
 "$(Get-Date -Format o) $message" | Tee-Object -FilePath "$runtime\operations.log" -Append
}
