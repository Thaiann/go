# Hook PostToolUse: depois de o Claude Code editar um .js ou .css do jogo,
# troca o "?v=AAAAMMDD+letras" de todos os <script> e <link> dos 4 HTML.
# Sem isso o navegador continua usando os arquivos antigos do cache.
#
# Formato da versão: data de hoje + letras que contam como um odômetro
# (a, b, ..., z, za, zb, ...). Num dia novo, volta para "a".

$ErrorActionPreference = 'Stop'
# Entrada e saída em UTF-8 (o PowerShell 5.1 usa a página de código antiga).
[Console]::InputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

# O Claude Code manda os dados da ferramenta em JSON pela entrada padrão.
$entrada = [Console]::In.ReadToEnd() | ConvertFrom-Json
$arquivo = $entrada.tool_input.file_path
if (-not $arquivo -or $arquivo -notmatch '\.(js|css)$') { exit 0 }

$projeto = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { $entrada.cwd }
$caminhoCompleto = [IO.Path]::GetFullPath($arquivo)
$pastaDoProjeto = [IO.Path]::GetFullPath($projeto).TrimEnd('\') + '\'
# Só os arquivos do próprio jogo (js/ e css/), nunca os de fora do projeto.
if (-not $caminhoCompleto.StartsWith($pastaDoProjeto, [StringComparison]::OrdinalIgnoreCase)) { exit 0 }
$relativo = $caminhoCompleto.Substring($pastaDoProjeto.Length)
if ($relativo -notmatch '^(js|css)\\') { exit 0 }

$paginas = 'index.html', 'regras.html', 'testes.html', 'mestre.html' |
    ForEach-Object { Join-Path $projeto $_ } | Where-Object { Test-Path $_ }
$padrao = '\?v=(\d{8})([a-z]+)'
# UTF-8 sem BOM: os HTML têm acentos e 围棋, e não podem ganhar BOM.
$utf8 = [Text.UTF8Encoding]::new($false)

# A maior versão que já existe nas páginas (pode haver uma esquecida para trás).
$versoes = foreach ($pagina in $paginas) {
    [regex]::Matches([IO.File]::ReadAllText($pagina, $utf8), $padrao) | ForEach-Object {
        [pscustomobject]@{ Data = $_.Groups[1].Value; Letras = $_.Groups[2].Value }
    }
}
$maior = $versoes | Sort-Object Data, { $_.Letras.Length }, Letras | Select-Object -Last 1

# Próximas letras no estilo odômetro: "x" -> "y", "z" -> "za", "zz" -> "zza".
function Get-ProximasLetras([string] $letras) {
    $ultima = $letras[-1]
    if ($ultima -eq 'z') { return $letras + 'a' }
    return $letras.Substring(0, $letras.Length - 1) + [char]([int]$ultima + 1)
}

$hoje = Get-Date -Format 'yyyyMMdd'
$nova = if ($maior -and $maior.Data -eq $hoje) { $hoje + (Get-ProximasLetras $maior.Letras) } else { $hoje + 'a' }

# Import map (módulos ES): uma entrada por arquivo de js/, já com a versão.
# Assim um "import ... from './regras.js'" dentro de outro módulo também
# busca a versão nova, e um módulo novo entra no mapa sozinho.
$modulos = Get-ChildItem (Join-Path $projeto 'js') -Filter *.js -File | Sort-Object Name
$entradas = ($modulos | ForEach-Object { "        `"./js/$($_.Name)`": `"./js/$($_.Name)?v=$nova`"" }) -join ",`n"
$mapa = "<script type=`"importmap`">`n    {`n      `"imports`": {`n$entradas`n      }`n    }`n    </script>"
$padraoDoMapa = '<script type="importmap">[\s\S]*?</script>'

$trocadas = foreach ($pagina in $paginas) {
    $texto = [IO.File]::ReadAllText($pagina, $utf8)
    $novoTexto = [regex]::Replace($texto, $padrao, "?v=$nova")
    $novoTexto = [regex]::Replace($novoTexto, $padraoDoMapa, $mapa.Replace('$', '$$'))
    if ($novoTexto -ne $texto) {
        [IO.File]::WriteAllText($pagina, $novoTexto, $utf8)
        Split-Path $pagina -Leaf
    }
}

# Avisa o Claude Code (contexto extra) do que foi trocado.
if ($trocadas) {
    @{
        hookSpecificOutput = @{
            hookEventName     = 'PostToolUse'
            additionalContext = "Hook: versão dos arquivos trocada para ?v=$nova em $($trocadas -join ', '). Não precisa trocar à mão."
        }
    } | ConvertTo-Json -Compress -Depth 3
}
exit 0
