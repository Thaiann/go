# Hook Stop: quando o Claude Code vai encerrar a resposta, roda a checagem de
# tipos e o testes.html (no Chrome sem janela, pelo WAMP). Se algo falhar,
# devolve os erros para ele corrigir antes de entregar.
#
# Só roda se há mudanças ainda não commitadas em js/, testes/, ferramentas/
# ou no testes.html (respostas que não mexem no código terminam na hora).
# O trabalho pesado fica nos scripts de ferramentas/, que também rodam à mão.

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

$entrada = [Console]::In.ReadToEnd() | ConvertFrom-Json
# Se a resposta já está continuando por causa deste hook, não bloqueia de novo
# (evita ficar preso num laço caso a falha não tenha conserto rápido).
if ($entrada.stop_hook_active) { exit 0 }

$projeto = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { $entrada.cwd }
$mudancas = git -C $projeto status --porcelain -- js testes ferramentas testes.html
if (-not $mudancas) { exit 0 }

$ferramentas = Join-Path $projeto 'ferramentas'
# Os scripts escrevem avisos no stderr às vezes; com 'Stop' isso viraria erro.
$ErrorActionPreference = 'Continue'

# 1) Checagem de tipos (TypeScript do VS Code). Sem VS Code, só avisa.
$tipos = & powershell -NoProfile -ExecutionPolicy Bypass -File "$ferramentas\checar-tipos.ps1" 2>&1 | Out-String
$codigoTipos = $LASTEXITCODE
$avisos = @()
if ($tipos -match 'VS Code não encontrado') {
    $avisos += 'Checagem de tipos não rodada: VS Code não encontrado.'
} elseif ($codigoTipos -ne 0) {
    $linhas = ($tipos.Trim() -split "`r?`n" | Select-Object -First 20) -join "`n"
    @{ decision = 'block'; reason = "Checagem de tipos com erros:`n$linhas`nCorrija antes de encerrar." } | ConvertTo-Json -Compress
    exit 0
}

# 2) Testes no navegador. Código 2 = não deu para rodar (sem Chrome ou WAMP desligado).
$testes = & powershell -NoProfile -ExecutionPolicy Bypass -File "$ferramentas\rodar-testes.ps1" 2>&1 | Out-String
switch ($LASTEXITCODE) {
    0 { }
    2 { $avisos += $testes.Trim() }
    default {
        @{ decision = 'block'; reason = "$($testes.Trim())`nCorrija antes de encerrar." } | ConvertTo-Json -Compress
        exit 0
    }
}

# Tudo verde, ou só avisos (mensagem curta para o usuário, sem bloquear).
if ($avisos) { @{ systemMessage = $avisos -join ' ' } | ConvertTo-Json -Compress }
exit 0
