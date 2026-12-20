param([string]$ServerRoot=$env:YDS_SERVER_ROOT)
$ErrorActionPreference='Stop'
if(!$ServerRoot){
 $servers=@(Get-Process -Name TheIsleServer -ErrorAction SilentlyContinue | Where-Object Path)
 if($servers.Count -eq 1){$ServerRoot=Split-Path $servers[0].Path}
}
$client=Get-Process -Name TheIsle -ErrorAction SilentlyContinue | Where-Object Path | Select-Object -First 1
$steam=(Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
$active=$null
$installed=@()
if($steam -and (Test-Path "$steam\steamapps\libraryfolders.vdf")){
 foreach($line in Get-Content "$steam\steamapps\libraryfolders.vdf"){
 if($line -notmatch '"path"\s+"([^"]+)"'){continue}
 $folder=Join-Path ($Matches[1].Replace('\\','\')) steamapps
 $file=Join-Path $folder appmanifest_376210.acf
 if(!(Test-Path $file)){continue}
 $text=Get-Content $file -Raw
 $build=[regex]::Match($text,'"buildid"\s+"(\d+)"').Groups[1].Value
 $install=[regex]::Match($text,'"installdir"\s+"([^"]+)"').Groups[1].Value
 $installed+=$build
 if($client -and $client.Path -eq (Join-Path $folder "common\$install\TheIsle.exe")){$active=$build}
 }
}
$depot=@()
if($client){
 $folder=Join-Path (Split-Path $client.Path) '.DepotDownloader'
 if(Test-Path $folder){$depot=@(Get-ChildItem $folder -Filter '*.manifest' | Where-Object BaseName -Match '^\d+_\d+$' | Select-Object -ExpandProperty BaseName)}
}
$serverBuild=$null
$engine=$null
$gameVersion=$null
$executable=$null
$engineNetwork=$null
$checksum=$null
if($ServerRoot){
 $startup=Join-Path $ServerRoot 'TheIsle\Saved\Logs\TheIsle.log'
 if(Test-Path $startup){
 foreach($line in Get-Content $startup -TotalCount 3000){
 if($line -match 'LogNetVersion: Set ProjectVersion to (\d+\.\d+\.\d+)\.'){ $gameVersion=$Matches[1] }
 if($line -match 'LogNetVersion: TheIsle ([\d.]+), NetCL: \d+, EngineNetworkVersion: (\d+), GameNetworkVersion: \d+ \(Checksum: (\d+)\)'){
 $gameVersion=$Matches[1]; $engineNetwork=$Matches[2]; $checksum=$Matches[3]
 }
 if($line -match 'LogInit: Engine Version:\s*([\w.+-]+)'){$engine=$Matches[1]}
 if($line -match 'LogInit: Game Version:\s*([\w.+-]+)'){$gameVersion=$Matches[1]}
 }}
 $binary=Join-Path $ServerRoot 'TheIsle\Binaries\Win64\TheIsleServer-Win64-Shipping.exe'
 if(Test-Path $binary){$executable=(Get-Item $binary).VersionInfo.FileVersion}
}
if($env:YDS_SERVER_MANIFEST -and (Test-Path $env:YDS_SERVER_MANIFEST)){
 $serverBuild=[regex]::Match((Get-Content $env:YDS_SERVER_MANIFEST -Raw),'"buildid"\s+"(\d+)"').Groups[1].Value
}
[pscustomobject]@{installedSteamBuilds=$installed;activeSteamBuild=$active;localDepotManifests=$depot;serverBuild=$serverBuild;serverEngine=$engine;serverGameVersion=$gameVersion;serverExecutable=$executable;engineNetwork=$engineNetwork;networkChecksum=$checksum}
