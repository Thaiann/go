# Troca o "?v=AAAAMMDD+letras" de todos os <script> e <link> dos 4 HTML e refaz o import map.
# Sem isso o navegador continua usando os arquivos antigos do cache.
# Roda à mão, uma vez por etapa, no /fechar-etapa (antes da prova visual) ou quando o Thai
# quiser testar no meio da etapa. Até a etapa 17 era hook a cada edição: ~35 versões numa sessão.
# Uso (na raiz do projeto ou de qualquer pasta):
#   powershell -NoProfile -ExecutionPolicy Bypass -File .claude\hooks\trocar-versao.ps1 [-Projeto <pasta>]
#
# Formato da versão: data de hoje + letras que contam como um odômetro
# (a, b, ..., z, za, zb, ...). Num dia novo, volta para "a".

param([string] $Projeto = (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent))

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$projeto = $Projeto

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

if ($trocadas) { Write-Output "Versão trocada para ?v=$nova em $($trocadas -join ', ')." }
else { Write-Output 'Nada trocado (nenhuma página com ?v= encontrada).' }
exit 0
