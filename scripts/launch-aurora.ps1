$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$startScript = Join-Path $PSScriptRoot 'start-agent.ps1'

$host.UI.RawUI.WindowTitle = 'Aurora - Iniciar Atendimento'

Write-Host ''
Write-Host '====================================' -ForegroundColor Cyan
Write-Host '   Iniciando a Aurora (WhatsApp)' -ForegroundColor Cyan
Write-Host '====================================' -ForegroundColor Cyan
Write-Host ''

try {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $startScript

  if ($LASTEXITCODE -ne 0) {
    throw "start-agent.ps1 terminou com codigo $LASTEXITCODE"
  }

  Write-Host ''
  Write-Host 'Aurora no ar!' -ForegroundColor Green
  Write-Host 'Local:   http://localhost:3108/health'
  Write-Host 'Publico: https://whatsapp.aureondigital.com.br/health'
  Write-Host 'Painel:  https://whatsapp.aureondigital.com.br/admin'
}
catch {
  Write-Host ''
  Write-Host 'Falha ao iniciar a Aurora:' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host ''
  Write-Host 'Dica: verifique os logs em logs\agent.err.log'
}

Write-Host ''
Write-Host 'Pressione qualquer tecla para fechar...' -ForegroundColor DarkGray
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
