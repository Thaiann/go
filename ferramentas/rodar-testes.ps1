# Roda o testes.html no Chrome sem janela (headless), pelo WAMP, e mostra
# o resumo e as falhas. Usado pelo hook Stop global e pelo /fechar-etapa
# e à mão:  powershell -File ferramentas/rodar-testes.ps1
# Testes pesados (testes.html?pesado: milhares de partidas do motor e a
# medida de velocidade; leva alguns minutos), no fechamento da etapa:
#           powershell -File ferramentas/rodar-testes.ps1 -Pesado
#
# Código de saída: 0 = tudo verde; 1 = teste falhou ou a página quebrou;
# 2 = não deu para rodar (sem Chrome, ou o WAMP desligado).

param([switch]$Pesado)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

$chrome = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) {
    Write-Output 'Testes não rodados: Chrome não encontrado.'
    exit 2
}

$endereco = 'http://localhost/go/testes.html'
try {
    Invoke-WebRequest $endereco -UseBasicParsing -TimeoutSec 3 -Method Head | Out-Null
} catch {
    Write-Output "Testes não rodados: $endereco não respondeu (o WAMP está ligado?)."
    exit 2
}

# Perfil temporário próprio: não mexe no Chrome do usuário, mesmo se estiver aberto.
$perfil = Join-Path $env:TEMP "go-testes-chrome-$PID"
# O Chrome escreve avisos no stderr; no PowerShell 5.1 isso vira erro com 'Stop'.
$ErrorActionPreference = 'Continue'
try {
    $html = & $chrome --headless=new --disable-gpu --no-first-run --user-data-dir="$perfil" `
        --virtual-time-budget=10000 --dump-dom "${endereco}?t=$(Get-Date -Format yyyyMMddHHmmss)$(if ($Pesado) { '&pesado' })" 2>$null |
        Out-String
} finally {
    Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
}

$resumo = [regex]::Match($html, '<p id="resumo"[^>]*>([^<]*)</p>').Groups[1].Value
$falhas = @([regex]::Matches($html, '<li class="falhou">([^<]*)</li>') |
    ForEach-Object { [Net.WebUtility]::HtmlDecode($_.Groups[1].Value) })

# Sem resumo = a página quebrou antes do fim (erro de sintaxe num .js, por exemplo).
if (-not $resumo) {
    Write-Output "O testes.html não chegou ao fim (algum .js deu erro ao carregar). Abra $endereco e veja o console."
    exit 1
}
Write-Output "Testes: $resumo"
# A medida de velocidade do motor (só no modo pesado).
$velocidade = [regex]::Match($html, '<li class="medida" id="velocidade">([^<]*)</li>').Groups[1].Value
if ($velocidade) { Write-Output ([Net.WebUtility]::HtmlDecode($velocidade)) }
if ($falhas.Count -gt 0) {
    $falhas | Select-Object -First 15 | Write-Output
    exit 1
}
exit 0
