# Hook Stop: quando o Claude Code vai encerrar a resposta, roda o testes.html
# no Chrome sem janela (headless) e, se algum teste falhar, devolve as falhas
# para ele corrigir antes de entregar.
#
# Só roda se há mudanças ainda não commitadas em js/ ou no testes.html
# (respostas que não mexem no código terminam na hora).

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

$entrada = [Console]::In.ReadToEnd() | ConvertFrom-Json
# Se a resposta já está continuando por causa deste hook, não bloqueia de novo
# (evita ficar preso num laço caso a falha não tenha conserto rápido).
if ($entrada.stop_hook_active) { exit 0 }

$projeto = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { $entrada.cwd }
$mudancas = git -C $projeto status --porcelain -- js testes.html
if (-not $mudancas) { exit 0 }

# Mensagem curta para o usuário, sem bloquear (WAMP desligado, sem Chrome...).
function Write-Aviso([string] $texto) {
    @{ systemMessage = $texto } | ConvertTo-Json -Compress
    exit 0
}

$chrome = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) { Write-Aviso 'Testes não rodados: Chrome não encontrado.' }

$endereco = 'http://localhost/go/testes.html'
try {
    Invoke-WebRequest $endereco -UseBasicParsing -TimeoutSec 3 -Method Head | Out-Null
} catch {
    Write-Aviso "Testes não rodados: $endereco não respondeu (o WAMP está ligado?)."
}

# Perfil temporário próprio: não mexe no Chrome do usuário, mesmo se estiver aberto.
$perfil = Join-Path $env:TEMP "go-testes-chrome-$PID"
# O Chrome escreve avisos no stderr; no PowerShell 5.1 isso vira erro com 'Stop'.
$ErrorActionPreference = 'Continue'
try {
    $html = & $chrome --headless=new --disable-gpu --no-first-run --user-data-dir="$perfil" `
        --virtual-time-budget=10000 --dump-dom "${endereco}?t=$(Get-Date -Format yyyyMMddHHmmss)" 2>$null |
        Out-String
} finally {
    Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
}

$resumo = [regex]::Match($html, '<p id="resumo"[^>]*>([^<]*)</p>').Groups[1].Value
$falhas = [regex]::Matches($html, '<li class="falhou">([^<]*)</li>') |
    ForEach-Object { [Net.WebUtility]::HtmlDecode($_.Groups[1].Value) }

if ($resumo -and -not $falhas) { exit 0 }   # tudo verde: pode encerrar

# Sem resumo = a página quebrou antes do fim (erro de sintaxe num .js, por exemplo).
$motivo = if ($resumo) {
    "Testes vermelhos ($resumo):`n" + (($falhas | Select-Object -First 15) -join "`n")
} else {
    'O testes.html não chegou ao fim (algum .js deu erro ao carregar). Abra http://localhost/go/testes.html e veja o console.'
}
@{ decision = 'block'; reason = "$motivo`nCorrija antes de encerrar." } | ConvertTo-Json -Compress
exit 0
