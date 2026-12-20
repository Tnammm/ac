. "$PSScriptRoot/common.ps1"
$health=Get-OverlayHealth
$client=Get-Process 'TheIsleClient-Win64-Shipping' -ErrorAction SilentlyContinue
$server=Get-Process 'TheIsleServer*' -ErrorAction SilentlyContinue
$overlay=Get-Process 'youngdasic-evrima-overlay' -ErrorAction SilentlyContinue | Where-Object Path -eq $exe
$steamDNS=[bool](Resolve-DnsName -Name steamcommunity.com -Type A -ErrorAction SilentlyContinue)
$versions=& "$PSScriptRoot/detect-version.ps1"
$report=[ordered]@{test='Preflight';time=(Get-Date -Format o);commit=(git rev-parse HEAD);versions=$versions;windows=[Environment]::OSVersion.VersionString;gameProcess=[bool]$client;localServer=[bool]$server;overlay=[bool]$overlay;steamDNS=$steamDNS;backend=$health;expected='Game, overlay, Steam DNS and verified bridge available';result='BLOCKED';limitations='No gameplay assertions';operation=$null}
$report.installerSHA256=(Get-FileHash Evrima-Setup-x64.exe).Hash
$report.dirty=[bool](git status --porcelain)
$report.sessionPresent=(& $node --input-type=module -e "import {DatabaseSync} from 'node:sqlite';const db=new DatabaseSync(process.argv[1],{readOnly:true});console.log(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires>?').get(Date.now()).n>0)" $db) -eq 'true'
if($client -and $overlay -and $steamDNS -and $health.bridge -and $report.sessionPresent){$report.result='READY'}
Write-OverlayLog ($report|ConvertTo-Json -Compress)
if($report.result -ne 'READY'){exit 2}
