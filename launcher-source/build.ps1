param([string]$GoExecutable = 'go.exe')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$scriptPath = Join-Path $projectRoot 'Setup-AJOSH.ps1'
$scriptHash = (Get-FileHash -LiteralPath $scriptPath -Algorithm SHA256).Hash.ToLowerInvariant()
$launcherPath = Join-Path $projectRoot 'Setup-AJOSH.exe'
& $GoExecutable build -trimpath -ldflags "-H=windowsgui -s -w -X main.setupSHA256=$scriptHash" -o $launcherPath (Join-Path $PSScriptRoot 'launcher.go')
if ($LASTEXITCODE -ne 0) { throw 'The setup launcher build failed.' }
Write-Output "Built $launcherPath with setup script fingerprint $scriptHash"
