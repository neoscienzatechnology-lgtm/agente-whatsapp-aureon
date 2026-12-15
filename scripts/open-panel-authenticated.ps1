$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $repo '.env'

if (-not (Test-Path $envPath)) {
  throw ".env not found at $envPath"
}

$token = $null
Get-Content -LiteralPath $envPath | ForEach-Object {
  if ($_ -match '^\s*ADMIN_API_TOKEN=(.*)$') {
    $token = $matches[1].Trim().Trim('"')
  }
}

if ([string]::IsNullOrWhiteSpace($token)) {
  throw 'ADMIN_API_TOKEN is missing from .env'
}

$url = 'https://whatsapp.aureondigital.com.br/admin?token=' + [uri]::EscapeDataString($token)
Start-Process $url
