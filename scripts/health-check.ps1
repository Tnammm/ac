. "$PSScriptRoot/common.ps1"
$status=Get-OverlayHealth
Write-OverlayLog ($status|ConvertTo-Json -Compress)
if(!$status.site -or !$status.bridge){exit 2}
