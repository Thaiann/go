// Ferramenta de desenvolvimento (roda no Node do VS Code, não no navegador).
// Fica fora do jsconfig.json: o projeto não tem os tipos do Node (sem npm).
// Checagem de tipos do projeto com o TypeScript, sem instalar nada:
// o compilador vem dentro do VS Code e o próprio Code.exe roda este
// arquivo como Node (ELECTRON_RUN_AS_NODE=1). Quem chama é o
// ferramentas/checar-tipos.ps1, que acha o VS Code no computador.
//
// Lê as opções do jsconfig.json (o mesmo que o VS Code usa no editor),
// checa todos os arquivos e sai com código 1 se houver algum erro.
//
// Uso: Code.exe ferramentas/checar-tipos.mjs <caminho do typescript.js>

import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const caminhoDoTypescript = process.argv[2];
if (!caminhoDoTypescript) {
    console.error("Faltou o caminho do typescript.js (use ferramentas/checar-tipos.ps1).");
    process.exit(2);
}

/** @type {typeof import("typescript")} */
const ts = createRequire(import.meta.url)(caminhoDoTypescript);
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const arquivoDeConfig = join(raiz, "jsconfig.json");

const lido = ts.readConfigFile(arquivoDeConfig, ts.sys.readFile);
if (lido.error) {
    console.error(ts.flattenDiagnosticMessageText(lido.error.messageText, "\n"));
    process.exit(2);
}
const config = ts.parseJsonConfigFileContent(lido.config, ts.sys, raiz, undefined, arquivoDeConfig);
const programa = ts.createProgram({ rootNames: config.fileNames, options: config.options });
const erros = ts.getPreEmitDiagnostics(programa);

// Uma linha por erro: arquivo:linha:coluna - mensagem (fácil de ler no hook).
for (const erro of erros) {
    const texto = ts.flattenDiagnosticMessageText(erro.messageText, "\n  ");
    if (erro.file && erro.start !== undefined) {
        const { line, character } = erro.file.getLineAndCharacterOfPosition(erro.start);
        console.log(`${relative(raiz, erro.file.fileName).replaceAll("\\", "/")}:${line + 1}:${character + 1} - ${texto}`);
    } else {
        console.log(texto);
    }
}
const quantos = config.fileNames.length;
console.log(erros.length === 0
    ? `Tipos OK (${quantos} arquivos, TypeScript ${ts.version}).`
    : `${erros.length} erro(s) de tipo em ${quantos} arquivos (TypeScript ${ts.version}).`);
process.exit(erros.length === 0 ? 0 : 1);
