. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
if(Get-NetTCPConnection -LocalPort 17863 -State Listen -ErrorAction SilentlyContinue){Get-OverlayHealth;return}
$child=Start-Process -FilePath $node -ArgumentList ('"'+$service+'"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$runtime\backend.log" -RedirectStandardError "$runtime\error.log"
$child.Id | Set-Content "$runtime\backend.pid"
foreach($i in 1..30){
 Start-Sleep -Milliseconds 500
 if($child.HasExited){throw 'Backend failed. See error.log'}
 try{Get-OverlayHealth;return}catch{}
}
throw 'Backend timeout'
