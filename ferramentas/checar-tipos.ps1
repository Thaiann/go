# Roda a checagem de tipos (ferramentas/checar-tipos.mjs) com o TypeScript
# que vem dentro do VS Code, usando o próprio VS Code como Node.
# Nada é instalado. Sai com o mesmo código do checador (0 = sem erros).
#
# Uso:  powershell -File ferramentas/checar-tipos.ps1

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

# Pastas onde o VS Code costuma ficar (instalação do usuário ou do sistema).
$pastas = @(@(
    "$env:LOCALAPPDATA\Programs\Microsoft VS Code"
    "$env:ProgramFiles\Microsoft VS Code"
) | Where-Object { Test-Path "$_\Code.exe" })
if (-not $pastas) { Write-Error 'VS Code não encontrado: a checagem de tipos usa o TypeScript que vem com ele.' }
$pasta = $pastas[0]

# O TypeScript fica numa subpasta com o número da versão do VS Code.
$typescript = @(
    Get-Item "$pasta\*\resources\app\extensions\node_modules\typescript\lib\typescript.js" -ErrorAction SilentlyContinue
    Get-Item "$pasta\resources\app\extensions\node_modules\typescript\lib\typescript.js" -ErrorAction SilentlyContinue
) | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $typescript) { Write-Error 'TypeScript do VS Code não encontrado.' }

$env:ELECTRON_RUN_AS_NODE = '1'
# Code.exe é um programa de janela: o "| Write-Output" faz o PowerShell
# esperar o fim e mostrar a saída.
& "$pasta\Code.exe" (Join-Path $PSScriptRoot 'checar-tipos.mjs') $typescript.FullName | Write-Output
exit $LASTEXITCODE
