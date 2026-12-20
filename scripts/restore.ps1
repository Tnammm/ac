param([Parameter(Mandatory)][string]$Source)
. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
if(Get-NetTCPConnection -LocalPort 17863 -State Listen -ErrorAction SilentlyContinue){throw 'Stop backend before restoring'}
if((Test-Path "$db-wal") -or (Test-Path "$db-shm")){throw 'SQLite recovery required before restore'}
$temp="$runtime\restore-$([guid]::NewGuid()).sqlite"
& $node backend/backup.mjs $Source $temp restore
if($LASTEXITCODE){throw 'Invalid backup'}
if(Test-Path $db){[IO.File]::Replace($temp,$db,"$runtime\previous-$([guid]::NewGuid()).sqlite")}else{Move-Item -LiteralPath $temp -Destination $db}
Write-OverlayLog 'Restored database. Sign in again.'
