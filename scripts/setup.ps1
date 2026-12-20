. "$PSScriptRoot/common.ps1"
Assert-OverlayNode
npm ci
if($LASTEXITCODE){throw 'npm ci'}
Write-OverlayLog 'Dependencies installed'
