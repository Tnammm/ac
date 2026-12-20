param([string]$Destination)
. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
if(!$Destination){$Destination="$runtime\backup-$(Get-Date -Format yyyyMMdd-HHmmssfff).sqlite"}
if(!(Test-Path $db) -or (Test-Path $Destination)){throw 'Missing database or destination already exists'}
& $node backend/backup.mjs $db $Destination
if($LASTEXITCODE){throw 'Backup failed'}
Write-OverlayLog "Backup verified $Destination"
