$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $PSScriptRoot 'start-agent.ps1'
$panelUrl = 'https://whatsapp.aureondigital.com.br/admin'

& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $launcher

Start-Process $panelUrl
