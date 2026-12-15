$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$logsDir = Join-Path $repo 'logs'
$appOut = Join-Path $logsDir 'agent.out.log'
$appErr = Join-Path $logsDir 'agent.err.log'
$tunnelLog = 'C:\Users\Public\cloudflared\whatsapp-atendimento-ia.log'
$cloudflaredConfig = 'C:\Users\Public\cloudflared\whatsapp-atendimento-ia.yml'
$cloudflaredExe = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\cloudflared.exe'

New-Item -ItemType Directory -Path $logsDir -Force | Out-Null

function Read-DotEnv {
  param([string]$Path)

  $values = @{}
  Get-Content -LiteralPath $Path | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
      $key = $matches[1].Trim()
      $value = $matches[2].Trim().Trim('"')
      $values[$key] = $value
    }
  }

  return $values
}

function Test-Port {
  param([int]$Port)
  return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-HttpOk {
  param(
    [string]$Url,
    [int]$TimeoutSeconds = 60
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  do {
    try {
      $response = Invoke-RestMethod -Uri $Url -TimeoutSec 10
      if ($response.ok) {
        return
      }
    } catch {
      Start-Sleep -Seconds 2
    }
  } while ((Get-Date) -lt $deadline)

  throw "Health check failed: $Url"
}

function Start-Agent {
  param([int]$Port)

  if (Test-Port -Port $Port) {
    return
  }

  Push-Location $repo
  try {
    if (-not (Test-Path (Join-Path $repo 'dist\server.js'))) {
      & npm.cmd run build
    }

    Start-Process `
      -FilePath 'node.exe' `
      -ArgumentList 'dist/server.js' `
      -WorkingDirectory $repo `
      -WindowStyle Hidden `
      -RedirectStandardOutput $appOut `
      -RedirectStandardError $appErr | Out-Null
  } finally {
    Pop-Location
  }
}

function Start-Tunnel {
  if (-not (Test-Path $cloudflaredConfig)) {
    throw "Cloudflare tunnel config not found: $cloudflaredConfig"
  }

  if (-not (Test-Path $cloudflaredExe)) {
    throw "cloudflared not found: $cloudflaredExe"
  }

  $existing = Get-CimInstance Win32_Process -Filter "name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*$cloudflaredConfig*" } |
    Select-Object -First 1

  if ($existing) {
    return
  }

  Start-Process `
    -FilePath $cloudflaredExe `
    -ArgumentList 'tunnel', '--config', $cloudflaredConfig, '--loglevel', 'info', '--logfile', $tunnelLog, 'run' `
    -WorkingDirectory $repo `
    -WindowStyle Hidden | Out-Null
}

$envPath = Join-Path $repo '.env'
if (-not (Test-Path $envPath)) {
  throw ".env not found: $envPath"
}

$envValues = Read-DotEnv -Path $envPath
$port = 3108
if ($envValues.ContainsKey('PORT') -and $envValues.PORT) {
  $port = [int]$envValues.PORT
}

Start-Agent -Port $port
Start-Sleep -Seconds 3
Wait-HttpOk -Url "http://127.0.0.1:$port/health" -TimeoutSeconds 60

Start-Tunnel
Start-Sleep -Seconds 8
Wait-HttpOk -Url 'https://whatsapp.aureondigital.com.br/health' -TimeoutSeconds 90

