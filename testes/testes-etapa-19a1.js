// @ts-check
// testes-etapa-19a1.js - Testes da árvore de variações e do SGF completo
// (js/arvore.js, js/sgf.js). O testes.js importa no fim.

import { acrescentarLance, caminhoAte, criarArvore, criarNo, lancesDe, linhaDe, mesmoLance } from "../js/arvore.js";
import { criarSorteio } from "../js/heuristicas.js";
import { BRANCO, PRETO, VAZIO, criarJogo, fazerLance, jogar, outraCor, passar, tabuleiroEmTexto } from "../js/regras.js";
import { CHAVE_PARTIDA_SALVA } from "../js/salvar.js";
import { decodificarSgf, escreverSgf, gerarSgf, importarSgf } from "../js/sgf.js";

/** @typedef {import("../js/arvore.js").Arvore} Arvore */
/** @typedef {import("../js/arvore.js").No} No */

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void | Promise<void>} funcao
 */
async function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [19a1] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [19a1] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
        falhou++;
    }
    document.getElementById("lista")?.appendChild(item);
}

/**
 * @param {unknown} obtido
 * @param {unknown} esperado
 * @param {string} descricao
 */
function igual(obtido, esperado, descricao) {
    if (obtido !== esperado) {
        throw new Error(descricao + " (esperado " + esperado + ", veio " + obtido + ")");
    }
}

/** @param {() => unknown} funcao */
function erroDe(funcao) {
    try {
        funcao();
    } catch (erro) {
        return erro instanceof Error ? erro.message : String(erro);
    }
    return "";
}

/**
 * A árvore inteira em texto, para comparar duas. Não usa escreverSgf,
 * para um erro dele não se esconder.
 * @param {Arvore} arvore
 */
function retrato({ tamanho, raiz }) {
    const linhas = [`tamanho ${tamanho}`];
    /** @type {[No, string][]} */
    const pendentes = [[raiz, "0"]];
    for (let item = pendentes.pop(); item; item = pendentes.pop()) {
        const [no, lugar] = item;
        const propriedades = Object.entries(no.propriedades).sort(([a], [b]) => (a < b ? -1 : 1));
        linhas.push(JSON.stringify([lugar, no.lance, no.comentario, propriedades, no.filhos.length]));
        no.filhos.forEach((filho, i) => {
            igual(filho.pai, no, "o pai do filho");
            // O lugar é "profundidade do pai / índice" (o caminho inteiro
            // ficaria enorme numa partida longa).
            pendentes.push([filho, `${parseInt(lugar, 10) + 1}/${i}`]);
        });
    }
    return linhas.join("\n");
}

/**
 * Lê, grava e lê de novo: tem que dar a mesma árvore. Devolve a leitura.
 * @param {string} texto
 */
function idaEVolta(texto) {
    const lido = importarSgf(texto);
    const gravado = escreverSgf(lido.arvore);
    const relido = importarSgf(gravado);
    igual(retrato(relido.arvore), retrato(lido.arvore), "a mesma árvore depois de gravar");
    igual(escreverSgf(relido.arvore), gravado, "gravar de novo dá o mesmo texto");
    igual(tabuleiroEmTexto(relido.jogo.tabuleiro), tabuleiroEmTexto(lido.jogo.tabuleiro), "o mesmo tabuleiro no fim");
    return lido;
}

/** @param {No} no */
const pontos = no => lancesDe(linhaDe(no)).map(({ passe, linha, coluna }) => (passe ? "passe" : `${linha},${coluna}`)).join(" ");

// ---------------------------------------------------------------
// Árvore
// ---------------------------------------------------------------

await teste("Árvore: a linha principal é sempre o 1º filho, e o caminho volta até a raiz", () => {
    const { raiz } = criarArvore(9, [
        { cor: PRETO, linha: 4, coluna: 4 },
        { cor: BRANCO, linha: 2, coluna: 2 },
        { cor: PRETO, passe: true }
    ]);
    igual(pontos(raiz), "4,4 2,2 passe", "linha principal");
    const variacao = acrescentarLance(raiz.filhos[0], { cor: BRANCO, linha: 3, coluna: 3 });
    igual(pontos(raiz), "4,4 2,2 passe", "a variação não muda a linha principal");
    igual(raiz.filhos[0].filhos.indexOf(variacao), 1, "a variação é o 2º filho");
    igual(caminhoAte(variacao).length, 3, "raiz, preto e a variação");
    igual(caminhoAte(variacao)[0], raiz, "o caminho começa na raiz");
    igual(lancesDe(caminhoAte(variacao)).length, 2, "dois lances até a variação");
});

await teste("Árvore: repetir um lance que já existe não cria outra variação", () => {
    const { raiz } = criarArvore(9, [{ cor: PRETO, linha: 4, coluna: 4 }]);
    igual(acrescentarLance(raiz, { cor: PRETO, linha: 4, coluna: 4 }), raiz.filhos[0], "devolve o que existe");
    igual(raiz.filhos.length, 1, "continua um filho só");
    const passe = acrescentarLance(raiz, { cor: PRETO, passe: true });
    igual(acrescentarLance(raiz, { cor: PRETO, passe: true }), passe, "o passe também");
    igual(mesmoLance({ cor: PRETO, passe: true }, { cor: BRANCO, passe: true }), false, "passes de cores diferentes");
    igual(mesmoLance(null, null), false, "nós sem lance nunca são o mesmo lance");
});

await teste("Árvore: nó só de comentário não conta como lance", () => {
    const { raiz } = criarArvore(9);
    const comentario = criarNo(raiz);
    comentario.comentario = "Olá";
    acrescentarLance(comentario, { cor: PRETO, linha: 0, coluna: 0 });
    igual(linhaDe(raiz).length, 3, "três nós");
    igual(pontos(raiz), "0,0", "um lance");
});

// ---------------------------------------------------------------
// SGF: ler, gravar e ler de novo
// ---------------------------------------------------------------

await teste("SGF 1: variações, uma dentro da outra", () => {
    const { arvore, jogo, aviso } = idaEVolta("(;GM[1]FF[4]SZ[9]KM[7.5];B[ee](;W[cc](;B[gg];W[gc])(;B[cg]))(;W[dd];B[gg])(;W[]))");
    igual(aviso, "", "sem aviso");
    const [centro] = arvore.raiz.filhos;
    igual(centro.filhos.length, 3, "três respostas do branco");
    igual(pontos(arvore.raiz), "4,4 2,2 6,6 2,6", "linha principal");
    igual(jogo.lances.length, 4, "o jogo segue a linha principal");
    igual(pontos(centro.filhos[0].filhos[1]), "6,2", "variação dentro da continuação");
    igual(pontos(centro.filhos[1]), "3,3 6,6", "2ª variação");
    igual(pontos(centro.filhos[2]), "passe", "variação que é um passe");
});

await teste("SGF 2: comentários com colchete, barra, acento, ideograma e várias linhas", () => {
    const comentario = "Linha 1 [assim] \\ e C:\\go\nLinha 2: ação, 围棋 😀\n\nfim\\";
    const { arvore } = importarSgf("(;SZ[9];B[ee])");
    arvore.raiz.comentario = "Início";
    arvore.raiz.filhos[0].comentario = comentario;
    const { arvore: lida } = idaEVolta(escreverSgf(arvore));
    igual(lida.raiz.comentario, "Início", "comentário na raiz");
    igual(lida.raiz.filhos[0].comentario, comentario, "comentário no lance");
    // Barra no fim da linha junta as linhas; quebras do Windows viram \n.
    const { arvore: outra } = idaEVolta("(;SZ[9]C[jun\\\r\nto\r\nnova\tlinha])");
    igual(outra.raiz.comentario, "junto\nnova linha", "quebras de linha do SGF");
});

await teste("SGF 3: o que o jogo não usa (marcas, nomes, resultado) volta igual", () => {
    const { arvore, aviso } = idaEVolta("(;GM[1]SZ[9]AP[Outro:3]PB[Ana \\] B]PW[Bia]KM[6.5]RE[W+R];B[ee]LB[cc:A][dd:\\]\\:]TR[ee]BL[30.5];N[só um nome];W[cc]MN[2])");
    const { propriedades, filhos: [preto] } = arvore.raiz;
    igual(propriedades.PB[0], "Ana \\] B", "nome do preto, com a proteção");
    igual(propriedades.KM[0], "6.5", "o komi do arquivo");
    igual("AP" in propriedades || "SZ" in propriedades, false, "as do formato saem: o jogo põe as dele");
    igual(preto.propriedades.LB.join("|"), "cc:A|dd:\\]\\:", "letras no tabuleiro");
    igual("B" in preto.propriedades, false, "o lance não fica repetido nas propriedades");
    igual(preto.filhos[0].lance, null, "nó só com nome, sem lance");
    igual(aviso.includes("7,5"), true, "o aviso do komi continua");
});

await teste("SGF 4: partida longa com um parêntese por lance e uma variação em cada", () => {
    // 3.000 passes: o 3º já é proibido, mas o arquivo inteiro é lido antes.
    let texto = "(;SZ[19]";
    let fim = ")";
    for (let i = 0; i < 1500; i++) {
        texto += "(;B[tt](;W[tt]";
        fim = ")(;W[aa]))" + fim;
    }
    igual(erroDe(() => importarSgf(texto + fim)).includes("dois passes"), true, "lances depois do fim: recusa, sem estourar a pilha");

    // O mesmo formato, com nós só de comentário no lugar dos lances.
    texto = "(;SZ[9]" + "(;C[nó]".repeat(5000) + ")".repeat(5000) + ")";
    const { arvore } = idaEVolta(texto);
    igual(linhaDe(arvore.raiz).length, 5001, "5.000 nós em fila");
});

await teste("SGF 5: 19x19 cheio de variações abre rápido e volta igual", () => {
    // 150 lances na linha principal, cada um com 2 variações curtas.
    const letras = "abcdefghijklmnopqrs";
    /** @type {string[]} */
    const casas = [];
    for (let linha = 0; linha < 19; linha += 2) {
        for (let coluna = 0; coluna < 19; coluna++) {
            casas.push(letras[coluna] + letras[linha]);
        }
    }
    let texto = "(;SZ[19]";
    let fim = ")";
    for (let i = 0; i < 150; i++) {
        const cor = i % 2 === 0 ? "B" : "W";
        texto += `(;${cor}[${casas[i]}]`;
        fim = `)(;${cor}[${casas[i + 10]}];C[v])(;${cor}[${casas[i + 20]}])` + fim;
    }
    const { arvore, aviso } = idaEVolta(texto + fim);
    igual(aviso, "", "sem aviso");
    igual(lancesDe(linhaDe(arvore.raiz)).length, 150, "150 lances na linha principal");
    igual(linhaDe(arvore.raiz).slice(0, 150).every(no => no.filhos.length === 3), true, "2 variações em cada lance");
});

await teste("SGF de outro programa (BesoGo): variação, marca e comentário", () => {
    // Partida inventada, montada no editor BesoGo (yewang.github.io/besogo)
    // em 2026-12-22; o texto é o que ele gravou, sem mexer.
    const { arvore, jogo, aviso } = idaEVolta(String.raw`(;FF[4]GM[1]CA[UTF-8]AP[besogo:0.0.2-alpha]SZ[19]ST[0]

;B[dd]
;W[pd]
;B[pp]
;W[dp]
(;B[nc])
(;B[qf]
;W[nc]TR[qf]
C[Variação [ao vivo\]: o branco responde \\ e fica forte.]))`);
    igual(aviso, "", "sem aviso");
    igual(jogo.lances.length, 5, "cinco lances na linha principal");
    igual(jogo.tabuleiro[2][13], PRETO, "o 5º lance da linha principal é do preto");
    const variacao = linhaDe(arvore.raiz)[4].filhos[1];
    igual(pontos(variacao), "5,16 2,13", "a variação");
    igual(variacao.filhos[0].comentario, "Variação [ao vivo]: o branco responde \\ e fica forte.", "o comentário");
    igual(variacao.filhos[0].propriedades.TR[0], "qf", "a marca de triângulo");
});

await teste("SGF: exportar a partida continua igual, um lance por linha", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    const texto = gerarSgf(jogo);
    igual(/^\(;GM\[1\]FF\[4\]CA\[UTF-8\]AP\[Jogo de Go:1\]SZ\[9\]KM\[7\.5\]RU\[Chinese\]DT\[\d{4}-\d\d-\d\d\]\n;B\[ee\]\n;W\[\]\)\n$/.test(texto), true, texto);
});

// ---------------------------------------------------------------
// Variações com problema: a partida abre sem elas
// ---------------------------------------------------------------

await teste("Variação com lance proibido ou pedras montadas é cortada, com aviso; a partida abre", () => {
    const { arvore, jogo, aviso } = idaEVolta("(;SZ[9];B[ee](;W[cc])(;W[dd];B[dd];W[aa])(;AB[aa][bb];W[cc]))");
    igual(jogo.lances.length, 2, "linha principal inteira");
    igual(aviso.includes(" 2 variações "), true, aviso);
    const [, segunda, terceira] = arvore.raiz.filhos[0].filhos;
    igual(pontos(segunda), "3,3", "a 1ª fica até o lance proibido");
    igual(terceira, undefined, "a das pedras montadas sai inteira");
});

await teste("Variação com erro de escrita não impede a partida de abrir", () => {
    for (const ruim of ["(W[dd])", "(;W)", "(;W[zz])", "(;W[dd] 123 ;B[aa])", "(;W[dd](;B[aa]);B[bb])"]) {
        const { jogo, aviso } = idaEVolta(`(;SZ[9];B[ee](;W[cc])${ruim})`);
        igual(jogo.lances.length, 2, "linha principal com " + ruim);
        igual(ruim === "(W[dd])" || aviso.includes(" Uma variação "), true, `aviso com ${ruim}: ${aviso}`);
    }
    igual(idaEVolta("(;SZ[9];B[ee](;W[cc])())").aviso, "", "parênteses vazios não são nada");
});

await teste("Na linha principal, erros continuam recusando o arquivo", () => {
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee];W)")).includes("propriedade W"), true, "propriedade sem valor");
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee]")) !== "", true, "falta o parêntese final");
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee](;W[cc])(;W[dd]")).includes("parêntese"), true, "variação sem fim");
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee]C[sem fim)")).includes("colchete"), true, "colchete sem fim");
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee]C[barra no fim\\")).includes("colchete"), true, "barra no fim do arquivo");
    igual(erroDe(() => importarSgf("()")).includes("nenhuma partida"), true, "sem nós");
    igual(erroDe(() => importarSgf("(;SZ[9];B[ee];AB[aa])")).includes("handicap"), true, "pedras montadas no meio");
});

await teste("As regras valem dentro das variações: captura, ko e continuar depois de dois passes", () => {
    // Preto captura em (1,2); na variação, o branco não pode retomar o ko.
    const ko = "(;SZ[9];B[ba];W[ca];B[ab];W[bb];B[bc];W[cc];B[ii];W[db];B[cb](;W[hh])(;W[bb]))";
    const { arvore, aviso } = idaEVolta(ko);
    igual(aviso.includes(" Uma variação "), true, "a recaptura do ko é cortada");
    igual(linhaDe(arvore.raiz).at(-2)?.filhos.length, 1, "só a linha principal fica");
    igual(idaEVolta("(;SZ[9];B[ee](;W[cc])(;W[];B[];W[dd];B[ee]))").aviso !== "", true, "pedra em cima de outra depois dos passes");
    igual(idaEVolta("(;SZ[9];B[ee](;W[cc])(;W[];B[];W[dd]))").aviso, "", "uma pedra depois dos passes continua a partida");
});

await teste("A conferência das variações aceita e recusa o mesmo que fazerLance (400 partidas sorteadas)", () => {
    const sortear = criarSorteio(20261222);
    const letras = "abcdefghi";
    let recusados = 0;
    for (let partida = 0; partida < 400; partida++) {
        // Num canto 4x4, para ter muita captura, ko, suicídio e ponto ocupado.
        const jogo = criarJogo(9);
        let texto = "";
        let feitos = 0;
        let recusou = false;
        for (let i = 0; i < 60 && !recusou; i++) {
            /** @type {import("../js/regras.js").Cor} */
            const cor = sortear() < 0.9 ? jogo.vez : outraCor(jogo.vez);
            const [linha, coluna] = [Math.floor(sortear() * 4), Math.floor(sortear() * 4)];
            /** @type {import("../js/regras.js").Lance} */
            const lance = sortear() < 0.15 ? { cor, passe: true } : { cor, linha, coluna };
            // Quase sempre foge do ponto ocupado, para a partida durar.
            if (!lance.passe && jogo.tabuleiro[linha][coluna] !== VAZIO && sortear() < 0.98) {
                continue;
            }
            texto += `;${cor === PRETO ? "B" : "W"}[${lance.passe ? "" : letras[coluna] + letras[linha]}]`;
            recusou = fazerLance(jogo, lance) !== "";
            feitos += recusou ? 0 : 1;
        }
        recusados += recusou ? 1 : 0;
        const { arvore, aviso } = importarSgf(`(;SZ[9](;C[principal])(;C[variação]${texto}))`);
        igual(lancesDe(linhaDe(arvore.raiz.filhos[1])).length, feitos, "lances aceitos em " + texto);
        igual(aviso !== "", recusou, "aviso em " + texto);
        // A mesma partida como linha principal: recusada, ou igual lance a lance.
        const erro = erroDe(() => igual(tabuleiroEmTexto(importarSgf(`(;SZ[9]${texto})`).jogo.tabuleiro), tabuleiroEmTexto(jogo.tabuleiro), "tabuleiro"));
        igual(erro !== "", recusou, "linha principal: " + erro);
    }
    igual(recusados > 50 && recusados < 400, true, "o sorteio tem dos dois casos: " + recusados);
});

// ---------------------------------------------------------------
// Codificação do arquivo
// ---------------------------------------------------------------

/** @param {...(string | number[])} partes Texto simples, ou bytes. */
const bytes = (...partes) =>
    new Uint8Array(partes.flatMap(parte => (typeof parte === "string" ? [...parte].map(letra => letra.charCodeAt(0)) : parte))).buffer;

await teste("Arquivos em UTF-8, com ou sem marca no começo, e em codificações antigas", () => {
    /** @param {ArrayBuffer} arquivo */
    const comentario = arquivo => importarSgf(decodificarSgf(arquivo)).arvore.raiz.comentario;
    const utf8 = [...new TextEncoder().encode("ação 围棋")];
    igual(comentario(bytes("(;SZ[9]C[", utf8, "])")), "ação 围棋", "UTF-8");
    igual(comentario(bytes([0xEF, 0xBB, 0xBF], "(;SZ[9]C[", utf8, "])")), "ação 围棋", "UTF-8 com marca");
    igual(comentario(bytes("(;CA[ISO-8859-1]SZ[9]C[", utf8, "])")), "ação 围棋", "UTF-8 que diz ser outra coisa");
    igual(comentario(bytes("(;CA[gb2312]SZ[9]C[", [0xCE, 0xA7, 0xC6, 0xE5], "])")), "围棋", "chinesa");
    // Em Shift_JIS, o 2º byte de 表 é o mesmo da barra "\".
    igual(comentario(bytes("(;CA[Shift_JIS]SZ[9]C[", [0x95, 0x5C], "])")), "表", "japonesa, com byte igual à barra");
    igual(comentario(bytes("(;SZ[9]C[a", [0xE7, 0xE3], "o])")), "ação", "ocidental, sem dizer");
    igual(comentario(bytes("(;CA[UTF-8]SZ[9]C[a", [0xE7, 0xE3], "o])")), "ação", "ocidental que diz ser UTF-8");
    igual(comentario(bytes("(;CA[nao-existe]SZ[9]C[a", [0xE7, 0xE3], "o])")), "ação", "codificação que não existe");
    igual(decodificarSgf(new ArrayBuffer(0)), "", "arquivo vazio");
});

// ---------------------------------------------------------------
// A página de verdade: escolher um arquivo na tela inicial
// ---------------------------------------------------------------

await teste("Página recém-aberta, sem partida: um .sgf da versão 1 abre, avança e sai sem mexer na partida salva", async () => {
    // Defeito da etapa 16, achado pelo usuário: sem nenhuma partida aberta,
    // a revisão quebrava antes de mostrar o tabuleiro.
    const deAntes = "(;GM[1]FF[4]CA[UTF-8]AP[Jogo de Go:1]SZ[13]KM[7.5]RU[Chinese]DT[2026-12-17]\n;B[fd]\n;W[bc]\n;B[]\n;W[ge])\n";
    const guardado = Object.entries(localStorage);
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    quadro.src = new URL("../index.html", import.meta.url).href;
    try {
        for (const comSalva of [false, true]) {
            localStorage.clear();
            const salva = comSalva ? JSON.stringify({ versao: 1, jogo: criarJogo(9), computador: null }) : null;
            if (salva !== null) {
                localStorage.setItem(CHAVE_PARTIDA_SALVA, salva);
            }
            await new Promise(resolver => {
                quadro.onload = resolver;
                document.body.append(quadro);
            });
            const pagina = /** @type {any} */ (quadro.contentWindow).document;
            /** @param {string} id */
            const pegar = id => pagina.getElementById(id);
            const arquivos = new DataTransfer();
            arquivos.items.add(new File([deAntes], "partida.sgf"));
            pegar("arquivoSgf").files = arquivos.files;
            pegar("arquivoSgf").dispatchEvent(new Event("change"));
            for (let i = 0; i < 100 && pegar("textoRevisao").textContent === ""; i++) {
                await new Promise(resolver => setTimeout(resolver, 20));
            }
            const caso = comSalva ? "com partida salva: " : "sem partida salva: ";
            igual(pegar("textoRevisao").textContent, "Início da partida (tabuleiro vazio). 4 lances no total.", caso + "abriu");
            igual(pegar("mensagemNovoJogo").textContent, "", caso + "sem erro");
            pegar("botaoRevisaoAvancar").click();
            igual(pegar("textoRevisao").textContent.startsWith("Lance 1 de 4: Preto"), true, caso + "avança");
            pegar("botaoSairRevisao").click();
            igual(pegar("telaNovoJogo").hidden, false, caso + "volta à tela inicial");
            // O tabuleiro do arquivo não pode ficar como partida aberta: o
            // "Voltar para a partida" o gravaria por cima da partida salva.
            igual(pegar("botaoCancelarNovoJogo").hidden, true, caso + "não há partida para onde voltar");
            igual(pegar("avisoPartidaSalva").hidden, !comSalva, caso + "o aviso da partida salva");
            igual(localStorage.getItem(CHAVE_PARTIDA_SALVA), salva, caso + "a partida salva fica como estava");
            if (comSalva) {
                pegar("botaoContinuarSalva").click();
                igual(pegar("areaJogo").hidden, false, caso + "continuar abre a partida");
                igual(JSON.parse(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "").jogo.tamanho, 9, caso + "é a partida salva, não a do arquivo");
            }
            quadro.remove();
        }
    } finally {
        quadro.remove();
        localStorage.clear();
        guardado.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
});

await teste("Página recém-aberta, sem partida: sair de uma lição não deixa o tabuleiro dela no lugar da partida salva", async () => {
    // O mesmo defeito da revisão, achado pelo juiz: o "Voltar para a
    // partida" gravava o tabuleiro da lição por cima da partida salva.
    const guardado = Object.entries(localStorage);
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    quadro.src = new URL("../index.html", import.meta.url).href;
    try {
        localStorage.clear();
        localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo: criarJogo(13), computador: null }));
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        /** @type {string[]} */
        const erros = [];
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        pegar("botaoLicoes").click();
        pegar("listaLicoes").querySelector("button").click();
        igual(pegar("barraLicao").hidden, false, "a lição abriu");
        pegar("botaoLicaoSair").click();
        pegar("botaoVoltarLicoes").click();
        igual(pegar("telaNovoJogo").hidden, false, "volta à tela inicial");
        igual(pegar("botaoCancelarNovoJogo").hidden, true, "não há partida para onde voltar");
        igual(pegar("avisoPartidaSalva").hidden, false, "o aviso da partida salva aparece");
        pegar("botaoContinuarSalva").click();
        igual(JSON.parse(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "").jogo.tamanho, 13, "é a partida salva, não a lição");
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        quadro.remove();
        localStorage.clear();
        guardado.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
});

export const resultado = { passou, falhou };
