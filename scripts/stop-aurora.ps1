$ErrorActionPreference = 'Continue'

$repo = Split-Path -Parent $PSScriptRoot
$cloudflaredConfig = 'C:\Users\Public\cloudflared\whatsapp-atendimento-ia.yml'
$port = 3108

$host.UI.RawUI.WindowTitle = 'Aurora - Parar Atendimento'

Write-Host ''
Write-Host '====================================' -ForegroundColor Yellow
Write-Host '   Parando a Aurora (WhatsApp)' -ForegroundColor Yellow
Write-Host '====================================' -ForegroundColor Yellow
Write-Host ''

# 1) Para o agente (processo dono da porta 3108)
try {
  $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) {
    $procId = $conn.OwningProcess
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    Write-Host ("Agente parado (PID $procId / " + $proc.ProcessName + ").") -ForegroundColor Green
  } else {
    Write-Host "Nenhum agente escutando na porta $port." -ForegroundColor DarkGray
  }
}
catch {
  Write-Host ("Erro ao parar o agente: " + $_.Exception.Message) -ForegroundColor Red
}

# 2) Para o tunel Cloudflare desta configuracao
try {
  $tunnels = Get-CimInstance Win32_Process -Filter "name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*$cloudflaredConfig*" }

  if ($tunnels) {
    foreach ($t in $tunnels) {
      Stop-Process -Id $t.ProcessId -Force -ErrorAction SilentlyContinue
      Write-Host ("Tunel Cloudflare parado (PID " + $t.ProcessId + ").") -ForegroundColor Green
    }
  } else {
    Write-Host "Nenhum tunel Cloudflare desta config em execucao." -ForegroundColor DarkGray
  }
}
catch {
  Write-Host ("Erro ao parar o tunel: " + $_.Exception.Message) -ForegroundColor Red
}

Write-Host ''
Write-Host 'Aurora parada.' -ForegroundColor Yellow
Write-Host ''
Write-Host 'Pressione qualquer tecla para fechar...' -ForegroundColor DarkGray
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
