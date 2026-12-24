// @ts-check
// testes-etapa-19a2.js - Testes das variações na revisão de lances e dos
// avisos da 19a3 (js/arvore.js, js/revisao.js, js/sgf.js, js/dica.js). O testes.js importa no fim.

import { caminhoPor, criarArvore, criarNo, lancesDe, proximosDe, todosOsNos } from "../js/arvore.js";
import { LETRAS } from "../js/pixelart.js";
import { BRANCO, PRETO, criarJogo, jogar } from "../js/regras.js";
import { CHAVE_PARTIDA_SALVA } from "../js/salvar.js";
import { importarSgf } from "../js/sgf.js";
import { resumoParaSom, somDaAcao } from "../js/sons.js";

/** @typedef {import("../js/regras.js").Jogo} Jogo */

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
        item.textContent = "OK - [19a2] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [19a2] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

/**
 * Espera a condição valer. Cada volta pede um arquivo ao servidor, o que dá
 * tempo aos Workers e ao banco; depois de 3.000 voltas, desiste.
 * @param {() => boolean} condicao
 * @param {string} oQue
 */
async function esperarAte(condicao, oQue) {
    for (let i = 0; i < 3000; i++) {
        if (condicao()) {
            return;
        }
        await (await fetch(import.meta.url, { cache: "no-store" })).text();
    }
    throw new Error("não aconteceu a tempo: " + oQue);
}

/** @param {[number, number][]} pontos */
function partidaCom(...pontos) {
    const jogo = criarJogo(9);
    for (const [linha, coluna] of pontos) {
        igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`);
    }
    return jogo;
}

// ---------------------------------------------------------------
// Andar pela árvore
// ---------------------------------------------------------------

await teste("Os próximos pulam nós sem lance e sem comentário, em qualquer profundidade", () => {
    const { raiz } = criarArvore(9);
    const primeiro = criarNo(raiz, { cor: PRETO, linha: 0, coluna: 0 });
    let vazio = criarNo(raiz);
    for (let i = 0; i < 20000; i++) {
        vazio = criarNo(vazio);
    }
    const fundo = criarNo(vazio, { cor: PRETO, linha: 1, coluna: 1 });
    const comentado = criarNo(vazio);
    comentado.comentario = "oi";
    const ultimo = criarNo(raiz, { cor: PRETO, linha: 2, coluna: 2 });
    igual(proximosDe(raiz).map(no => [primeiro, fundo, comentado, ultimo].indexOf(no)).join(), "0,1,2,3", "na ordem do arquivo");
    igual(caminhoPor(fundo).length, 2, "o caminho também pula os vazios");
    igual([...todosOsNos(raiz)].length, 20006, "todos os nós, sem recursão");
});

await teste("O caminho passa pelo nó pedido e segue pelo primeiro dos próximos", () => {
    const { arvore } = importarSgf("(;SZ[9];B[aa](;W[bb];B[cc])(;W[dd](;B[ee];W[ff])(;B[gg])))");
    const variacao = arvore.raiz.filhos[0].filhos[1];
    const pontos = lancesDe(caminhoPor(variacao)).map(lance => lance.passe ? "-" : lance.linha).join();
    igual(pontos, "0,3,4,5", "raiz, variação e a continuação dela");
});

await teste("Partida que acaba num nó só com marcas: a variação ao lado não vira continuação", () => {
    const { arvore } = importarSgf("(;SZ[9];B[aa](;TR[aa])(;W[bb]))");
    igual(lancesDe(caminhoPor(arvore.raiz)).length, 1, "o caminho acaba com a partida");
    igual(proximosDe(arvore.raiz.filhos[0]).length, 1, "e a variação continua entre os próximos");
});

await teste("As 26 letras das variações têm 5 linhas de 3 pixels e são todas diferentes", () => {
    igual(LETRAS.length, 26, "de A a Z");
    igual(new Set(LETRAS).size, 26, "nenhuma repetida");
    igual(LETRAS.every(letra => /^[0-7]{5}$/.test(letra)), true, "formato");
});

// ---------------------------------------------------------------
// 19a3: aviso de posição repetida (superko)
// ---------------------------------------------------------------

/** @param {string} cor @param {string} pontos */
const pedras = (cor, pontos) => pontos.split(" ").map(ponto => `;${cor}[${ponto}]`).join("");

// Dois kos (o de cima com o branco, o de baixo com o preto), em 14 lances;
// o ciclo de 5 lances volta à posição do começo.
const DOIS_KOS = pedras("B", "ba ab bc bf ag bh cg") + pedras("W", "ca db cc bb cf dg ch");
const CICLO = ";B[cb];W[bg];B[];W[bb]";

await teste("Um .sgf que repete uma posição abre com o aviso e o número do lance", () => {
    const { aviso, jogo } = importarSgf(`(;SZ[9]${DOIS_KOS}${CICLO};B[cg];W[])`);
    igual(jogo.lances.length, 20, "abre inteiro");
    igual(aviso, "O arquivo repete uma posição (no lance 19), o que a regra do ko completa (superko) não permite aqui; os lances aparecem como foram jogados.", "aviso");
    igual(importarSgf(`(;SZ[9]${DOIS_KOS}${CICLO};B[ii])`).aviso, "", "sem repetir, sem aviso");
    igual(importarSgf("(;SZ[9];B[ee];W[];B[cc];W[])").aviso, "", "passar não é repetir");
});

await teste("A repetição dentro de uma variação é avisada, e cada caminho só conta as próprias posições", () => {
    const variacao = importarSgf(`(;SZ[9]${DOIS_KOS}${CICLO}(;B[ii])(;B[cg]))`).aviso;
    igual(variacao.includes("(numa variação, no lance 19)"), true, variacao);
    const ambas = importarSgf(`(;SZ[9]${DOIS_KOS}${CICLO}(;B[cg])(;C[outro];B[cg]))`).aviso;
    igual(ambas.includes("(no lance 19 e numa variação, no lance 19)"), true, ambas);
    igual(importarSgf("(;SZ[9];B[aa](;W[bb];B[cc])(;W[bb];B[cc]))").aviso, "", "variações iguais entre si não são repetição");
});

// ---------------------------------------------------------------
// A página de verdade, num iframe
// ---------------------------------------------------------------

/**
 * @typedef {object} Pagina
 * @property {any} app
 * @property {any} revisao O módulo js/revisao.js da página.
 * @property {() => any} marcas O que o Mestre marca no tabuleiro (marcasDoMestre).
 * @property {any} janela
 * @property {(id: string) => any} pegar
 * @property {(id: string) => string} texto
 * @property {(id: string) => void} clicar
 * @property {(linha: number, coluna: number) => void} jogarEm Clica de verdade no tabuleiro.
 * @property {() => string} opcoes Os botões das variações; o escolhido, entre [ ].
 * @property {(tecla: string) => boolean} tecla Devolve true se o jogo usou a tecla.
 * @property {() => string | null} salvo A partida salva, como está no localStorage.
 */

/**
 * Abre o index.html. Com "jogo", ele é a partida salva e já fica aberto;
 * com "sgf", o arquivo é escolhido na tela inicial.
 * @param {{ jogo?: Jogo, sgf?: string, computador?: object }} entrada
 * @param {(pagina: Pagina) => void | Promise<void>} funcao
 */
async function naPagina({ jogo, sgf, computador }, funcao) {
    const antes = Object.entries(localStorage);
    localStorage.clear();
    if (jogo) {
        localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo, computador: computador ?? null }));
    }
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    quadro.src = new URL("../index.html", import.meta.url).href;
    /** @type {string[]} */
    const erros = [];
    try {
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        // Um script de lá dentro: assim o import map é o da página.
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const [{ app }, revisao, tela, { marcasDoMestre }] = await Promise.all(["app", "revisao", "tela", "dica"].map(nome => import(`./js/${nome}.js`))); window.doTeste = { app, revisao, tela, marcasDoMestre };';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        const { app, revisao, tela, marcasDoMestre } = janela.doTeste;
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        // A 1ª tecla só fecha a tela de abertura.
        janela.document.dispatchEvent(new janela.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        if (sgf !== undefined) {
            igual(revisao.abrirRevisaoDeTexto(sgf), "", "o arquivo abre");
        }
        if (jogo && sgf === undefined) {
            pegar("botaoContinuarSalva").click();
        }
        await funcao({
            app, revisao, janela, pegar, marcas: marcasDoMestre,
            texto: id => pegar(id).textContent,
            clicar: id => pegar(id).click(),
            jogarEm: (linha, coluna) => {
                const { left, top, width } = pegar("tabuleiro").getBoundingClientRect();
                /** @param {number} indice */
                const px = indice => tela.posicaoEmPixels(indice) * width / tela.LADO_ARTE;
                pegar("tabuleiro").dispatchEvent(new janela.MouseEvent("click", { clientX: left + px(coluna), clientY: top + px(linha), bubbles: true }));
            },
            opcoes: () => [...pegar("opcoesVariacao").children]
                .map(botao => botao.getAttribute("aria-pressed") === "true" ? `[${botao.textContent}]` : botao.textContent).join(" "),
            tecla: tecla => !janela.document.dispatchEvent(new janela.KeyboardEvent("keydown", { key: tecla, bubbles: true, cancelable: true })),
            salvo: () => localStorage.getItem(CHAVE_PARTIDA_SALVA)
        });
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        quadro.remove();
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
}

const COM_VARIACOES = "(;SZ[9]KM[7.5]C[Antes de tudo];B[ee]C[No centro](;W[cc];B[gg])(;W[cg]C[Outro canto];B[gc];W[aa])(;W[]))";

await teste("Página: escolher, trocar pelas setas e voltar à partida num .sgf com variações", () =>
    naPagina({ sgf: COM_VARIACOES }, ({ app, clicar, opcoes, revisao, tecla, texto, pegar }) => {
        igual(texto("textoRevisao"), "Início da partida (tabuleiro vazio). 3 lances no total.", "começo");
        igual(texto("comentarioRevisao"), "Comentário do arquivo: Antes de tudo", "comentário da raiz");
        igual(opcoes(), "", "um caminho só no começo");
        igual(tecla("ArrowDown"), false, "com um caminho, a seta rola a página");
        clicar("botaoRevisaoAvancar");
        igual(opcoes(), "[A: partida] B: variação C: variação (passe)", "três caminhos");
        igual(texto("comentarioRevisao"), "Comentário do arquivo: No centro", "comentário do lance");
        igual(tecla("ArrowUp"), true, "a seta troca");
        igual(texto("textoRevisao"), "Variação, lance 2 de 2: Branco passou a vez.", "dá a volta e já vai para o lance");
        igual(opcoes(), "A: partida B: variação [C: variação (passe)]", "os caminhos continuam à vista");
        tecla("ArrowDown");
        igual(texto("textoRevisao").startsWith("Lance 2 de 3: Branco"), true, "de variação para a partida");
        igual(app.jogo.tabuleiro[2][2], BRANCO, "com a pedra dela");
        tecla("ArrowDown");
        igual(app.jogo.tabuleiro[2][2], 0, "a pedra da partida sai");
        igual(app.jogo.tabuleiro[6][2], BRANCO, "e entra a da variação");
        igual(opcoes(), "A: partida [B: variação] C: variação (passe)", "desce um");
        igual(revisao.marcasDasVariacoes().length, 0, "sem letras no lance escolhido");
        igual(texto("textoRevisao"), "Variação, lance 2 de 4: Branco jogou (marcado com o quadradinho amarelo).", "Avançar segue a escolhida");
        tecla("ArrowLeft");
        igual(opcoes(), "A: partida [B: variação] C: variação (passe)", "voltar guarda a escolha");
        igual(revisao.marcasDasVariacoes().length, 2, "com as letras");
        tecla("ArrowRight");
        igual(texto("comentarioRevisao"), "Comentário do arquivo: Outro canto", "comentário da variação");
        tecla("End");
        igual(texto("textoRevisao").startsWith("Variação, lance 4 de 4"), true, "fim da variação");
        igual(texto("comentarioRevisao"), "Sem comentário do arquivo neste lance.", "lance sem comentário");
        clicar("botaoVoltarAPartida");
        igual(texto("textoRevisao").startsWith("Lance 1 de 3: Preto"), true, "o último lance antes da variação");
        igual(opcoes().startsWith("[A: partida]"), true, "e Avançar segue a partida");
        igual(pegar("botaoVoltarAPartida").hidden, true, "o botão some na partida");
        pegar("opcoesVariacao").children[2].click();
        igual(texto("textoRevisao"), "Variação, lance 2 de 2: Branco passou a vez.", "o botão vai para o lance");
        tecla("ArrowLeft");
        igual(opcoes(), "A: partida B: variação [C: variação (passe)]", "voltar não esquece a escolha");
    }));

await teste("Página: na revisão o tabuleiro é só para olhar", () =>
    naPagina({ jogo: partidaCom([4, 4], [2, 2], [6, 6]) }, ({ app, clicar, jogarEm, pegar, salvo, tecla, texto }) => {
        const antes = salvo();
        clicar("botaoRevisar");
        igual(pegar("escolhaVariacao").hidden, true, "sem variações, a linha de botões não aparece");
        igual(pegar("comentarioRevisao").hidden, true, "nem o comentário");
        tecla("ArrowLeft");
        tecla("ArrowLeft");
        jogarEm(6, 2);
        jogarEm(2, 2);
        igual(texto("textoRevisao").startsWith("Lance 1 de 3"), true, "clicar num ponto vazio ou no do lance seguinte não faz nada");
        igual(texto("mensagem"), "", "nem mostra mensagem");
        igual([...todosOsNos(app.revisao.arvore.raiz)].length, 4, "nenhuma variação criada");
        clicar("botaoSairRevisao");
        igual(app.revisao, null, "sai sem perguntar");
        igual(app.jogo.lances.length, 3, "a partida volta como era");
        igual(salvo(), antes, "a salva também");
        jogarEm(6, 2);
        igual(app.jogo.lances.length, 4, "e de volta à partida o clique joga");
    }));

await teste("Página: jogar de um lance anterior, contra o computador, continua contra ele, na vez dele", () =>
    naPagina({ jogo: partidaCom([4, 4], [2, 2]), computador: { cor: BRANCO, nivel: 1, jogadores: {}, discordou: false } }, async ({ app, clicar, texto }) => {
        clicar("botaoRevisar");
        clicar("botaoRevisaoVoltar");
        // Mais que a pausa de 0,6 s antes do lance dele, com folga para pensar.
        await new Promise(resolver => setTimeout(resolver, 1500));
        igual(app.jogo.lances.length, 1, "na revisão, o computador não joga");
        clicar("botaoJogarDaqui");
        igual(texto("textoConfirmar"), "Continuar jogando a partir do lance 1? O último lance da partida será apagado.", "aviso");
        clicar("botaoConfirmarSim");
        igual(app.computador?.cor, BRANCO, "ainda contra ele");
        await esperarAte(() => app.jogo.lances.length > 1, "a resposta do computador");
        igual(app.jogo.lances[1]?.cor, BRANCO, "e ele responde");
    }));

await teste("Página: num arquivo, jogar da variação vira a partida, e sem partida salva não pergunta", () =>
    naPagina({ sgf: COM_VARIACOES }, ({ app, clicar, pegar, salvo, tecla }) => {
        clicar("botaoRevisaoAvancar");
        tecla("ArrowDown");
        tecla("ArrowRight");
        clicar("botaoJogarDaqui");
        clicar("botaoComecarPartida"); // "Quem vai jogar?", desde a 19b2
        igual(pegar("painelConfirmar").open, false, "não pergunta");
        igual(app.jogo.lances.length, 3, "a partida é a variação");
        igual(app.jogo.tabuleiro[6][2], BRANCO, "com o lance dela");
        igual(app.jogo.vez, BRANCO, "vez certa");
        igual(JSON.parse(salvo() ?? "").jogo.lances.length, 3, "e foi salva");
        clicar("botaoDesfazer");
        igual(app.jogo.lances.length, 2, "o Desfazer funciona");
    }));

// Sugeridos pelo juiz.
await teste("Página: com partida salva, a variação de um arquivo só a substitui depois do Sim", () =>
    naPagina({ jogo: partidaCom([4, 4], [2, 2]), sgf: COM_VARIACOES }, ({ app, clicar, pegar, salvo, tecla, texto }) => {
        const antes = salvo();
        clicar("botaoRevisaoAvancar");
        tecla("ArrowUp");
        igual(salvo(), antes, "trocar de variação não grava");
        clicar("botaoJogarDaqui");
        clicar("botaoComecarPartida");
        igual(texto("textoConfirmar").includes("será substituída"), true, "pergunta");
        clicar("botaoConfirmarNao");
        igual(pegar("telaJogadores").hidden, false, "Cancelar fica na escolha");
        clicar("botaoVoltarJogadores");
        clicar("botaoSairRevisao");
        igual(app.jogo, null, "sair não deixa o arquivo como partida aberta");
        igual(pegar("avisoPartidaSalva").hidden, false, "a partida salva continua oferecida");
        igual(salvo(), antes, "e igual");
    }));

await teste("Página: escolher a variação pelo teclado não perde o foco", () =>
    naPagina({ sgf: COM_VARIACOES }, ({ clicar, janela, pegar, tecla }) => {
        const foco = () => janela.document.activeElement?.textContent;
        clicar("botaoRevisaoAvancar");
        pegar("opcoesVariacao").children[0].focus();
        tecla("ArrowDown");
        igual(foco(), "B: variação", "a seta leva o foco junto");
        janela.document.activeElement.click();
        igual(foco(), "B: variação", "o botão do lance mostrado não faz nada");
        clicar("botaoRevisaoAvancar");
        pegar("botaoVoltarAPartida").focus();
        tecla("ArrowRight");
        igual(foco(), "< Voltar", "no fim e sem escolha, vai para Voltar");
        clicar("botaoRevisaoFim");
        pegar("botaoVoltarAPartida").focus();
        clicar("botaoVoltarAPartida");
        igual(foco(), "A: partida", "de volta à partida, fica na escolha");
        pegar("opcoesVariacao").children[2].focus();
        janela.document.activeElement.click();
        igual(foco(), "C: variação (passe)", "no lance escolhido, o foco segue nele");
    }));

await teste("Página: num caminho que também se divide, as setas ficam no mesmo grupo até andar para os lados", () =>
    naPagina({ sgf: "(;SZ[9];B[ba];W[aa](;B[ee])(;B[ab](;W[gg])(;W[cc]))(;B[gc])(;C[Só um comentário]))" }, ({ app, clicar, opcoes, revisao, tecla, texto }) => {
        const som = () => somDaAcao(revisao.resumoAntesDoLance(app.revisao), resumoParaSom(app.jogo), "");
        clicar("botaoRevisaoAvancar");
        clicar("botaoRevisaoAvancar");
        clicar("botaoRevisaoAvancar");
        igual(som(), "pedra", "lance comum");
        tecla("ArrowDown");
        igual(opcoes(), "A: partida [B: variação] C: variação D: variação (comentário)", "o mesmo grupo");
        igual(app.jogo.tabuleiro[0][0], 0, "a variação B captura");
        igual(som(), "captura", "e a troca toca o som da captura");
        igual(revisao.marcasDasVariacoes().length, 0, "sem as letras da divisão seguinte");
        tecla("ArrowUp");
        igual(opcoes().startsWith("[A: partida]"), true, "para cima desfaz a troca");
        tecla("ArrowDown");
        tecla("ArrowDown");
        igual(opcoes().includes("[C: variação]"), true, "para baixo chega à C");
        igual(texto("textoRevisao").startsWith("Variação, lance 3 de 3"), true, "sem sair do lance 3");
        tecla("ArrowDown");
        igual(som(), "marcar", "comentário sem lance não toca som de pedra");
        tecla("ArrowUp");
        tecla("ArrowUp");
        tecla("ArrowLeft");
        tecla("ArrowRight");
        igual(opcoes(), "[A: variação] B: variação", "andando para os lados, aparece a divisão seguinte");
        igual(revisao.marcasDasVariacoes().length, 2, "com as letras dela");
        tecla("ArrowDown");
        igual(app.jogo.tabuleiro[2][2], BRANCO, "e as setas passam a trocar nela");
    }));

await teste("Página: o aviso sobre o arquivo continua na tela ao andar pelos lances", () =>
    naPagina({ sgf: `(;SZ[9]KM[6.5]${DOIS_KOS}${CICLO}(;B[cg])(;B[ii]))` }, ({ janela, tecla, texto }) => {
        const aviso = texto("mensagem");
        igual(janela.document.documentElement.scrollHeight <= janela.innerHeight, true, "o tabuleiro cede espaço ao aviso: nada passa da janela");
        igual(aviso.includes("superko"), true, "avisa da posição repetida");
        igual(aviso.includes("6.5"), true, "avisa do komi diferente");
        tecla("ArrowRight");
        tecla("ArrowDown");
        igual(texto("mensagem"), aviso, "e o aviso fica");
    }));

await teste("Página: no fim da partida com uma variação ao lado, ela aparece como escolha", () =>
    naPagina({ sgf: "(;SZ[9];B[ee](;TR[ee])(;W[cc]))" }, ({ app, clicar, opcoes, pegar, revisao, tecla, texto }) => {
        clicar("botaoRevisaoFim");
        igual(texto("textoRevisao").startsWith("Lance 1 de 1: Preto"), true, "o fim é o da partida");
        igual(pegar("botaoRevisaoAvancar").disabled, true, "não há como avançar");
        igual(opcoes(), "A: variação", "a variação aparece, sem estar escolhida");
        igual(revisao.marcasDasVariacoes().length, 1, "com a letra no tabuleiro");
        igual(tecla("ArrowUp"), true, "a seta entra nela");
        igual(app.jogo.tabuleiro[2][2], BRANCO, "com o lance dela");
        igual(opcoes(), "[A: variação]", "o botão continua à vista");
        tecla("ArrowLeft");
        igual(opcoes(), "[A: variação]", "também ao voltar um lance");
        igual(revisao.marcasDasVariacoes().length, 1, "com a letra");
        tecla("ArrowRight");
        clicar("botaoVoltarAPartida");
        igual(texto("textoRevisao").startsWith("Lance 1 de 1"), true, "e dá para voltar");
        igual(opcoes(), "A: variação", "sem a variação virar a partida");
    }));

await teste("Página: ir para outra variação e voltar segue a escolha feita mais adiante", () =>
    naPagina({ sgf: "(;SZ[9];B[ee](;W[cc](;B[gg])(;B[cg]))(;W[gc]))" }, ({ app, clicar, tecla, texto }) => {
        ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown"].forEach(tecla);
        igual(app.jogo.tabuleiro[6][2], PRETO, "escolheu a 2ª resposta dentro de A");
        ["ArrowLeft", "ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"].forEach(tecla);
        igual(app.jogo.tabuleiro[6][2], PRETO, "de A para B e de volta, ela continua escolhida");
        clicar("botaoVoltarAPartida");
        clicar("botaoRevisaoFim");
        igual(texto("textoRevisao").startsWith("Lance 3 de 3"), true, "Voltar à partida segue a partida");
        igual(app.jogo.tabuleiro[6][6], PRETO, "com o lance dela");
    }));

await teste("Página: Voltar à partida e entrar de novo na variação segue a última escolha feita nela", () =>
    naPagina({ sgf: "(;SZ[9];B[ee](;W[cc])(;W[gc](;B[aa])(;B[bb])(;B[ch])))" }, ({ app, clicar, tecla }) => {
        ["ArrowRight", "ArrowDown", "ArrowRight", "ArrowDown", "ArrowDown"].forEach(tecla);
        igual(app.jogo.tabuleiro[7][2], PRETO, "a 3ª resposta dentro de B");
        clicar("botaoVoltarAPartida");
        ["ArrowDown", "ArrowRight"].forEach(tecla);
        igual(app.jogo.tabuleiro[7][2], PRETO, "é a que Avançar segue depois");
    }));

await teste("Página: o tabuleiro cabe na largura da página, mesmo com innerWidth maior (celular girado)", () =>
    naPagina({ jogo: partidaCom([4, 4]) }, ({ janela, pegar }) => {
        janela.frameElement.style.width = "375px";
        Object.defineProperty(janela, "innerWidth", { value: 445, configurable: true });
        janela.dispatchEvent(new janela.Event("resize"));
        const { width } = pegar("tabuleiro").getBoundingClientRect();
        igual(width <= 375 - 16 && width > 280, true, "largura " + width);
    }));

await teste("Página: na revisão, o contorno e o ponto acompanham a fala do Mestre e somem no lance seguinte", () =>
    naPagina({ sgf: "(;SZ[9];B[ba];W[aa];B[ii];W[bb];B[ih])" }, ({ clicar, marcas, pegar, tecla }) => {
        const agora = () => JSON.stringify([marcas().pedras ?? [], marcas().ponto]);
        /** @param {string} classe */
        const noBalao = classe => pegar("balaoCanto").querySelector(classe);
        igual(agora(), "[[],null]", "nada no começo");
        tecla("ArrowRight");
        tecla("ArrowRight");
        igual(agora(), "[[[0,0]],[1,0]]", "auto-atari: a pedra e o ponto da captura");
        tecla("ArrowRight");
        igual(agora(), "[[[0,0]],[1,0]]", "captura perdida: a pedra que dava para capturar");
        clicar("botaoComentarios");
        igual(agora(), "[[],null]", "comentários desligados: sem marcas");
        clicar("botaoComentarios");
        igual(agora(), "[[[0,0]],[1,0]]", "ligados de novo");
        noBalao(".botaoPular").click();
        igual(agora(), "[[[0,0]],[1,0]]", "fechar o balão não apaga as marcas do lance");
        tecla("Home");
        igual(agora(), "[[],null]", "outro lance apaga");
    }));

await teste("Página: com dois comentários no lance, cada fala tem as próprias marcas", () =>
    naPagina({ sgf: "(;SZ[9];B[aa];W[ba];B[ii];W[cb];B[ca];W[ih];B[hi])" }, ({ app, marcas, pegar, revisao }) => {
        // Procura um lance com duas falas, para não depender da ordem delas.
        const balao = pegar("balaoCanto");
        let achou = false;
        for (let lance = 1; lance <= 7 && !achou; lance++) {
            revisao.irParaLance(lance);
            const primeira = app.comentario;
            if (primeira === null) {
                continue;
            }
            balao.querySelector(".botaoContinuar").click(); // completa a fala
            if (balao.querySelector(".botaoContinuar").textContent === "Continuar") {
                igual(JSON.stringify(marcas().pedras ?? []), JSON.stringify(primeira.pedras ?? []), "a 1ª fala");
                balao.querySelector(".botaoContinuar").click();
                igual(app.comentario !== primeira, true, "passou para a 2ª fala");
                igual(balao.querySelector(".textoBalao").textContent, app.comentario.texto, "a do balão");
                igual(JSON.stringify(marcas().pedras ?? []), JSON.stringify(app.comentario.pedras ?? []), "com as marcas dela");
                igual(JSON.stringify(marcas().pedras) !== JSON.stringify(primeira.pedras), true, "que são outras");
                achou = true;
            }
        }
        igual(achou, true, "há um lance com duas falas");
    }));

export const resultado = { passou, falhou };
