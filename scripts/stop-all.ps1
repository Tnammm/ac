. "$PSScriptRoot/common.ps1"
foreach($name in 'overlay','backend'){
 $file="$runtime\$name.pid"
 if(!(Test-Path $file)){continue}
 $id=[int](Get-Content $file)
 $p=Get-CimInstance Win32_Process -Filter "ProcessId=$id"
 if(!$p){continue}
 if(($name -eq 'backend' -and $p.ExecutablePath -eq $node -and $p.CommandLine.Contains($service)) -or ($name -eq 'overlay' -and $p.ExecutablePath -eq $exe)){
 Stop-Process -Id $id -ErrorAction Stop
 Write-OverlayLog "Stopped $name PID $id"
 }else{throw 'Process identity mismatch'}
}
