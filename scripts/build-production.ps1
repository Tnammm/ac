. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
foreach($cmd in 'cargo','npm'){Get-Command $cmd -ErrorAction Stop | Out-Null}
foreach($file in 'check-versions','check-forbidden-apis'){
 & "$PSScriptRoot\$file.ps1"
 if($LASTEXITCODE){throw $file}
}
npm run check
if($LASTEXITCODE){throw 'Svelte'}
npm test
if($LASTEXITCODE){throw 'Tests'}
npm run tauri build
if($LASTEXITCODE){throw 'Tauri'}
& "$PSScriptRoot\package.ps1"
