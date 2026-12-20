. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
if(!(Test-Path $exe)){throw 'Run build-production.ps1 first'}
$p=Start-Process -FilePath $exe -PassThru
$p.Id | Set-Content "$runtime\overlay.pid"
Write-OverlayLog "Started overlay PID $($p.Id)"
