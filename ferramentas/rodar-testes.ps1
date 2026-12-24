# Roda o testes.html no Chrome sem janela (headless), pelo WAMP, e mostra
# o resumo e as falhas. Usado pelo hook Stop global e pelo /fechar-etapa
# e à mão:  powershell -File ferramentas/rodar-testes.ps1
# Testes pesados (testes.html?pesado: milhares de partidas do motor e a
# medida de velocidade; leva alguns minutos), no fechamento da etapa:
#           powershell -File ferramentas/rodar-testes.ps1 -Pesado
# Só um arquivo de testes/ (com ou sem .js; "testes" é o testes.js), para
# conferir o que mudou sem a bateria inteira:
#           powershell -File ferramentas/rodar-testes.ps1 -So testes-etapa-18b
# Sem -So e sem -Pesado, a bateria se divide: cada arquivo de testes/ roda
# na própria página, até $JUNTOS ao mesmo tempo, e o script soma os
# resultados: termina antes, e um arquivo não atrapalha o outro.
# Teto de tempo (-Teto, em segundos; padrão 600 no pesado e 90 no normal):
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
if ($Teto -le 0) { $Teto = if ($Pesado) { 600 } else { 90 } }

$utf8 = [Text.UTF8Encoding]::new($false)

# Lê um arquivo que outro processo ainda pode ter aberto.
function Read-Compartilhado([string] $caminho) {
    if (-not (Test-Path $caminho)) { return '' }
    $fluxo = [IO.File]::Open($caminho, 'Open', 'Read', 'ReadWrite')
    try { return [IO.StreamReader]::new($fluxo, $utf8).ReadToEnd() } finally { $fluxo.Dispose() }
}

# A bateria inteira: este mesmo script, com -So, para cada arquivo da lista
# ARQUIVOS do testes.js (e o próprio testes.js). O teto vale para a soma.
$JUNTOS = 4
if (-not $So -and -not $Pesado) {
    $fonte = [IO.File]::ReadAllText((Join-Path $PSScriptRoot '..\testes\testes.js'))
    $lista = [regex]::Match($fonte, '(?s)const ARQUIVOS = \[(.*?)\n\];').Groups[1].Value
    $nomes = @([regex]::Matches($lista, '(?m)^\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value })
    if ($nomes.Count -eq 0) {
        Write-Output 'Testes sem lista: ARQUIVOS não foi achada em testes/testes.js.'
        exit 1
    }
    # Arquivo de testes esquecido fora da lista nunca rodaria: conta como falha.
    $fora = @(Get-ChildItem (Join-Path $PSScriptRoot '..\testes') -Filter *.js |
        Where-Object { $_.BaseName -ne 'testes' -and $nomes -notcontains $_.BaseName } | ForEach-Object { $_.Name })
    if ($fora.Count -gt 0) {
        Write-Output "Fora da lista ARQUIVOS de testes/testes.js: $($fora -join ', ')"
        exit 1
    }
    # Os do fim da lista abrem o jogo inteiro e demoram mais: começam antes.
    [array]::Reverse($nomes)
    $fila = [Collections.Generic.Queue[string]]::new([string[]]($nomes + 'testes'))
    $rodando = @()
    $perfis = @()
    $passaram = 0
    $falharam = 0
    $codigo = 0
    $inicio = Get-Date
    while ($fila.Count -gt 0 -or $rodando.Count -gt 0) {
        $resta = [int]($Teto - ((Get-Date) - $inicio).TotalSeconds)
        if ($resta -le 0 -and $fila.Count -gt 0) {
            Write-Output "Passou do teto de $Teto s; não rodaram: $($fila -join ', ')"
            $fila.Clear()
            $codigo = 1
        }
        while ($fila.Count -gt 0 -and $rodando.Count -lt $JUNTOS) {
            $nome = $fila.Dequeue()
            $arquivo = Join-Path $env:TEMP "go-testes-parte-$PID-$nome.txt"
            $filho = Start-Process powershell -PassThru -WindowStyle Hidden -RedirectStandardOutput $arquivo `
                -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -So $nome -Teto $resta"
            $null = $filho.Handle # sem isto, o ExitCode vem vazio
            $perfis += Join-Path $env:TEMP "go-testes-chrome-$($filho.Id)"
            $rodando += [pscustomobject]@{ Nome = $nome; Processo = $filho; Arquivo = $arquivo }
        }
        Start-Sleep -Milliseconds 200
        foreach ($parte in @($rodando | Where-Object { $_.Processo.HasExited })) {
            # A parte já terminou, então a saída está completa; mas uma parte que
            # começou depois pode ter herdado o arquivo aberto (por isso, a
            # leitura compartilhada, e a limpeza de novo no fim).
            $texto = Read-Compartilhado $parte.Arquivo
            Remove-Item $parte.Arquivo -Force -ErrorAction SilentlyContinue
            $conta = [regex]::Match($texto, '(\d+) passaram, (\d+) falharam')
            $passaram += [int]("0" + $conta.Groups[1].Value)
            $falharam += [int]("0" + $conta.Groups[2].Value)
            # Sem a conta, com zero testes ou com código de erro: não está verde.
            if ($parte.Processo.ExitCode -ne 0 -or -not $conta.Success -or $conta.Groups[1].Value -eq '0') {
                Write-Output "[$($parte.Nome)] $($texto.Trim())"
                if ($parte.Processo.ExitCode -ne 2) { $codigo = 1 } elseif ($codigo -eq 0) { $codigo = 2 }
            }
            $rodando = @($rodando | Where-Object { $_ -ne $parte })
        }
    }
    # O navegador também pode ter demorado a soltar o perfil de uma parte.
    $perfis | Where-Object { Test-Path -LiteralPath $_ } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
    Get-ChildItem $env:TEMP -Filter "go-testes-parte-$PID-*.txt" | Remove-Item -Force -ErrorAction SilentlyContinue
    Write-Output "Testes: $passaram passaram, $falharam falharam ($($nomes.Count + 1) arquivos)"
    exit $codigo
}

# Perfil temporário próprio: não mexe no Chrome do usuário, mesmo se estiver aberto.
$perfil = Join-Path $env:TEMP "go-testes-chrome-$PID"
# Log do Chrome, com o console da página: cada teste escreve "[teste] nome"
# antes de rodar, e o testes.js escreve as falhas, as medidas e o "[resumo]"
# no fim. Com o $PID no nome (duas rodadas ao mesmo tempo não se atrapalham);
# apagado no fim, menos o de uma rodada que não chegou ao resumo.
$log = Join-Path $env:TEMP "go-testes-progresso-$PID.log"

# O que a página escreveu no console com esta marca ("teste", "falhou"...), na ordem.
function Get-DoConsole([string] $marca) {
    @([regex]::Matches((Read-Compartilhado $log), "(?s)CONSOLE:\d+\] `"\[$marca\] (.*?)`", source:") |
        ForEach-Object { $_.Groups[1].Value })
}

# Relógio de verdade, sem --virtual-time-budget: com o virtual, a página às
# vezes congelava no meio de um teste com Workers ou IndexedDB.
# --remote-debugging-port=0 mantém o Chrome aberto até este script encerrá-lo.
$url = "${endereco}?t=$(Get-Date -Format yyyyMMddHHmmss)$(if ($Pesado) { '&pesado' })$(if ($So) { "&so=$So" })"
$argumentos = "--headless=new --disable-gpu --no-first-run --user-data-dir=`"$perfil`" " +
    "--enable-logging=stderr --v=0 --remote-debugging-port=0 `"$url`""
$inicio = Get-Date
$processo = Start-Process $chrome -ArgumentList $argumentos -PassThru -WindowStyle Hidden -RedirectStandardError $log
$ultimoAviso = $inicio
$motivo = ''
while ((Get-DoConsole 'resumo').Count -eq 0) {
    Start-Sleep -Milliseconds 500
    $passou = ((Get-Date) - $inicio).TotalSeconds
    if ($passou -ge $Teto) { $motivo = "passou do teto de $Teto s"; break }
    if ($processo.HasExited) { $motivo = 'o Chrome fechou antes do fim'; break }
    # Erro de sintaxe ou de import: nenhum teste chega a começar.
    if ((Get-DoConsole 'teste').Count -eq 0 -and (Read-Compartilhado $log) -match '"(Uncaught [^\r\n]*)", source:') {
        $motivo = "um .js deu erro ao carregar: $($Matches[1])"
        break
    }
    # Progresso a cada 15 s (aparece só em rodada longa).
    if (((Get-Date) - $ultimoAviso).TotalSeconds -ge 15) {
        $iniciados = Get-DoConsole 'teste'
        Write-Output ("[{0:mm\:ss}] {1} testes começados; agora: {2}" -f [timespan]::FromSeconds($passou), $iniciados.Count, ($iniciados | Select-Object -Last 1))
        $ultimoAviso = Get-Date
    }
}

# Encerra o Chrome desta rodada (só os processos com o perfil dela).
Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($perfil) } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
# O Chrome encerrado demora para soltar os arquivos do perfil, ainda mais
# com a máquina ocupada (até 9 s).
for ($i = 0; $i -lt 30 -and (Test-Path $perfil); $i++) {
    Start-Sleep -Milliseconds 300
    Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
}

if ($motivo) {
    $iniciados = Get-DoConsole 'teste'
    Write-Output "Testes encerrados: $motivo. $($iniciados.Count) testes começaram; a página parou em: $($iniciados | Select-Object -Last 1)"
    Write-Output "Log do Chrome (console da página): $log"
    exit 1
}
$resumo = Get-DoConsole 'resumo' | Select-Object -First 1
$falhas = Get-DoConsole 'falhou'
$medidas = Get-DoConsole 'medida'
Remove-Item $log -Force -ErrorAction SilentlyContinue

Write-Output "Testes$(if ($So) { " (só $So)" }): $resumo"
# As medidas de velocidade (motor e busca; só no modo pesado).
$medidas | Write-Output
if ($falhas.Count -gt 0 -or $resumo -notmatch '^\d+ passaram, 0 falharam$') {
    $falhas | Select-Object -First 15 | Write-Output
    exit 1
}
exit 0
