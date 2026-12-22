# Roda o testes.html no Chrome sem janela (headless), pelo WAMP, e mostra
# o resumo e as falhas. Usado pelo hook Stop global e pelo /fechar-etapa
# e à mão:  powershell -File ferramentas/rodar-testes.ps1
# Testes pesados (testes.html?pesado: milhares de partidas do motor e a
# medida de velocidade; leva alguns minutos), no fechamento da etapa:
#           powershell -File ferramentas/rodar-testes.ps1 -Pesado
# Só um arquivo de testes/ (com ou sem .js; "testes" é o testes.js), para
# conferir o que mudou sem a bateria inteira:
#           powershell -File ferramentas/rodar-testes.ps1 -So testes-etapa-18b
# Teto de tempo (-Teto, em segundos; padrão 300 no pesado e 90 no normal):
# passou dele, encerra o Chrome e diz em qual teste a página parou. No
# pesado, mostra o progresso a cada 15 s.
#
# Código de saída: 0 = tudo verde; 1 = teste falhou, a página quebrou ou
# passou do teto; 2 = não deu para rodar (sem Chrome, WAMP desligado, ou o
# arquivo do -So não existe).

param([switch]$Pesado, [int]$Teto = 0, [string]$So = '')

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

if ($So) {
    $So = [IO.Path]::GetFileNameWithoutExtension($So)
    if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot "..\testes\$So.js"))) {
        Write-Output "Testes não rodados: testes/$So.js não existe."
        exit 2
    }
}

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

# Teto de tempo: passou dele, o Chrome é encerrado e o script diz em qual
# teste a página parou (uma página presa num laço nunca terminaria sozinha).
if ($Teto -le 0) { $Teto = if ($Pesado) { 300 } else { 90 } }

# Perfil temporário próprio: não mexe no Chrome do usuário, mesmo se estiver aberto.
$perfil = Join-Path $env:TEMP "go-testes-chrome-$PID"
# Saída da página (o HTML final) e log do Chrome, com o console da página:
# cada teste escreve "[teste] nome" antes de rodar (testes.js), e é daí
# que sai o progresso. Com o $PID no nome (duas rodadas ao mesmo tempo não se
# atrapalham); apagados no fim, menos o log de uma rodada que passou do teto.
$saida = Join-Path $env:TEMP "go-testes-saida-$PID.html"
$log = Join-Path $env:TEMP "go-testes-progresso-$PID.log"
$utf8 = [Text.UTF8Encoding]::new($false)

# Lê um arquivo que o Chrome ainda pode estar escrevendo.
function Read-Compartilhado([string] $caminho) {
    if (-not (Test-Path $caminho)) { return '' }
    $fluxo = [IO.File]::Open($caminho, 'Open', 'Read', 'ReadWrite')
    try { return [IO.StreamReader]::new($fluxo, $utf8).ReadToEnd() } finally { $fluxo.Dispose() }
}

# Os nomes dos testes que já começaram, na ordem, tirados do log.
function Get-TestesIniciados {
    @([regex]::Matches((Read-Compartilhado $log), '"\[teste\] (.*?)", source:') |
        ForEach-Object { $_.Groups[1].Value })
}

$url = "${endereco}?t=$(Get-Date -Format yyyyMMddHHmmss)$(if ($Pesado) { '&pesado' })$(if ($So) { "&so=$So" })"
$argumentos = "--headless=new --disable-gpu --no-first-run --user-data-dir=`"$perfil`" " +
    "--enable-logging=stderr --v=0 --virtual-time-budget=10000 --dump-dom `"$url`""
$inicio = Get-Date
$processo = Start-Process $chrome -ArgumentList $argumentos -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput $saida -RedirectStandardError $log
$ultimoAviso = $inicio
$estourou = $false
while (-not $processo.HasExited) {
    Start-Sleep -Seconds 2
    $passou = ((Get-Date) - $inicio).TotalSeconds
    if ($passou -ge $Teto) { $estourou = $true; break }
    # Progresso a cada 15 s (aparece só em rodada longa: a normal leva poucos segundos).
    if (((Get-Date) - $ultimoAviso).TotalSeconds -ge 15) {
        $iniciados = Get-TestesIniciados
        Write-Output ("[{0:mm\:ss}] {1} testes começados; agora: {2}" -f [timespan]::FromSeconds($passou), $iniciados.Count, ($iniciados | Select-Object -Last 1))
        $ultimoAviso = Get-Date
    }
}

# Encerra o Chrome desta rodada (só os processos com o perfil dela).
function Stop-ChromeDaRodada {
    Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
        Where-Object { $_.CommandLine -and $_.CommandLine.Contains($perfil) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

if ($estourou) {
    Stop-ChromeDaRodada
    $iniciados = Get-TestesIniciados
    Start-Sleep -Seconds 1
    Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
    Write-Output "Testes encerrados: passou do teto de $Teto s. $($iniciados.Count) testes começaram; a página parou em: $($iniciados | Select-Object -Last 1)"
    Write-Output "Log do Chrome (console da página): $log"
    exit 1
}
Stop-ChromeDaRodada
Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
$html = Read-Compartilhado $saida
Remove-Item $saida, $log -Force -ErrorAction SilentlyContinue

$resumo = [regex]::Match($html, '<p id="resumo"[^>]*>([^<]*)</p>').Groups[1].Value
$falhas = @([regex]::Matches($html, '<li class="falhou">([^<]*)</li>') |
    ForEach-Object { [Net.WebUtility]::HtmlDecode($_.Groups[1].Value) })

# Sem resumo = a página quebrou antes do fim (erro de sintaxe num .js, por exemplo).
if (-not $resumo) {
    Write-Output "O testes.html não chegou ao fim (algum .js deu erro ao carregar). Abra $endereco e veja o console."
    exit 1
}
Write-Output "Testes$(if ($So) { " (só $So)" }): $resumo"
# As medidas de velocidade (motor e busca; só no modo pesado).
[regex]::Matches($html, '<li class="medida"[^>]*>([^<]*)</li>') |
    ForEach-Object { Write-Output ([Net.WebUtility]::HtmlDecode($_.Groups[1].Value)) }
if ($falhas.Count -gt 0) {
    $falhas | Select-Object -First 15 | Write-Output
    exit 1
}
exit 0
