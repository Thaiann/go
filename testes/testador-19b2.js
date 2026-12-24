// @ts-check
// testador-19b2.js - Testes do subagente testador para "Jogar a partir
// daqui" num .sgf contra o computador (js/revisao.js, js/jogadores.js).
// Usa um banco só dos testes, apagado no fim. O testes.js importa no fim.

import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO } from "../js/regras.js";
import { CHAVE_PARTIDA_SALVA } from "../js/salvar.js";

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void | Promise<void>} funcao
 */
async function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    // Segura o relógio virtual do Chrome sem janela (veja testes-etapa-19b1.js).
    let rodando = true;
    const segurarRelogio = (async () => {
        while (rodando) {
            await (await fetch(import.meta.url, { cache: "no-store" })).text();
        }
    })();
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [testador 19b2] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 19b2] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
        falhou++;
    } finally {
        rodando = false;
        await segurarRelogio;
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
 * Espera pela rede, e não por setTimeout: no Chrome sem janela o relógio
 * da página corre mais que os Workers.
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

const BANCO = "jogoDeGo.teste.testador19b2";
const ANA_E_BIA = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana", personagem: "monge" }, [BRANCO]: { nome: "Bia", personagem: "princesa" } }));

/** @param {string} nome @returns {Promise<void>} */
const apagarBanco = nome => new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.deleteDatabase(nome);
    pedido.onsuccess = () => resolver();
    pedido.onerror = () => rejeitar(pedido.error);
});

/**
 * @typedef {object} Pagina
 * @property {any} app
 * @property {any} modulos Os módulos da página, pelo nome.
 * @property {(id: string) => any} pegar
 * @property {(id: string) => string} texto
 * @property {(id: string) => void} clicar
 * @property {(seletor: string) => void} opcao Clica num botão da tela "Quem vai jogar?".
 * @property {(tecla: string, id?: string) => boolean} tecla Devolve true se o jogo usou a tecla.
 * @property {(texto: string, lances: number) => void} abrir Abre o .sgf e avança até o lance.
 * @property {(linha: number, coluna: number) => void} lance Um lance direto pelas regras.
 * @property {() => Promise<string[]>} lista Os textos de "Minhas partidas".
 */

/**
 * Abre o index.html com o localStorage como está.
 * @param {(pagina: Pagina) => void | Promise<void>} funcao
 * @param {string | null} [banco] null = sem biblioteca.
 */
async function naPagina(funcao, banco = null) {
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    if (banco !== null) {
        quadro.dataset.banco = banco;
    }
    quadro.src = new URL("../index.html", import.meta.url).href;
    /** @type {string[]} */
    const erros = [];
    /** @type {any} */
    let modulos;
    try {
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        janela.addEventListener("unhandledrejection", (/** @type {PromiseRejectionEvent} */ evento) => erros.push(String(evento.reason)));
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const nomes = ["app", "tela", "biblioteca", "revisao", "regras", "telalicoes"]; const m = await Promise.all(nomes.map(nome => import(`./js/${nome}.js`))); window.doTeste = Object.fromEntries(nomes.map((nome, i) => [nome, m[i]]));';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        modulos = janela.doTeste;
        const { app } = modulos.app;
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        /** @param {string} id */
        const clicar = id => pegar(id).click();
        /** @type {Pagina["tecla"]} */
        const tecla = (key, id) => !(id ? pegar(id) : janela.document).dispatchEvent(new janela.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        tecla("Enter"); // a 1ª só fecha a abertura
        if (banco !== null) {
            await esperarAte(() => modulos.biblioteca.biblioteca.disponivel, "o banco abrir");
        }
        await funcao({
            app, modulos, pegar, clicar, tecla,
            texto: id => pegar(id).textContent,
            opcao: seletor => pegar("telaJogadores").querySelector(seletor).click(),
            abrir: (texto, lances) => {
                igual(modulos.revisao.abrirRevisaoDeTexto(texto), "", "o arquivo abre");
                for (let i = 0; i < lances; i++) {
                    clicar("botaoRevisaoAvancar");
                }
            },
            lance: (linha, coluna) => {
                igual(modulos.regras.jogar(app.jogo, linha, coluna), "", `lance ${linha},${coluna}`);
                modulos.tela.atualizarTudo();
            },
            lista: async () => {
                modulos.tela.mostrarTelaNovoJogo();
                pegar("listaPartidas").replaceChildren();
                clicar("botaoMinhasPartidas");
                await esperarAte(() => pegar("listaPartidas").children.length > 0 || texto(pegar("mensagemBiblioteca")) !== "", "a lista");
                return [...pegar("listaPartidas").children].map(item => [...item.querySelectorAll("p")].slice(0, 2).map(texto).join(" | "));
            }
        });
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        await modulos?.biblioteca.biblioteca.fechar();
        quadro.remove();
    }
}

/** @param {Element} elemento */
const texto = elemento => elemento.textContent ?? "";

/** Um teste com o localStorage e o banco vazios, devolvidos no fim. @param {string} nome @param {() => Promise<void>} funcao */
const testeLimpo = (nome, funcao) => teste(nome, async () => {
    const antes = Object.entries(localStorage);
    localStorage.clear();
    await apagarBanco(BANCO);
    try {
        await funcao();
    } finally {
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
        await apagarBanco(BANCO);
    }
});

/** @param {string} cor @param {string} pontos */
const pedras = (cor, pontos) => pontos.split(" ").map(ponto => `;${cor}[${ponto}]`).join("");

const ARQUIVO = "(;SZ[9]KM[7.5];B[ee](;W[cc];B[gg];W[gc];B[cg])(;W[cg];B[gc];W[aa]))";

// ---------------------------------------------------------------
// De onde a partida começa
// ---------------------------------------------------------------

for (const tamanho of [9, 13, 19]) {
    await testeLimpo(`Do lance 0 no ${tamanho}x${tamanho}, com o computador de Preto: ele abre a partida, e recarregar a mantém`, async () => {
        await naPagina(async ({ abrir, app, clicar, opcao, pegar }) => {
            abrir(`(;SZ[${tamanho}];B[cc];W[gg])`, 0);
            clicar("botaoJogarDaqui");
            opcao("[data-modo='computador']");
            opcao(`[data-sua-cor='${BRANCO}']`);
            opcao("[data-nivel='1']");
            clicar("botaoComecarPartida");
            igual(app.jogo.tamanho, tamanho, "o tamanho do arquivo");
            await esperarAte(() => app.jogo.lances.length > 0, "a abertura dele");
            igual(app.jogo.lances[0].cor, PRETO, "de Preto");
            igual(pegar("botaoDesfazer").disabled, true, "sem lance da pessoa, não há o que desfazer");
        });
        await naPagina(({ app, clicar }) => {
            clicar("botaoContinuarSalva");
            igual(`${app.computador?.cor} ${app.jogo.lances.length} ${app.jogo.vez} ${app.jogo.tamanho}`, `${PRETO} 1 ${BRANCO} ${tamanho}`, "como estava");
        });
    });
}

await testeLimpo("Um .sgf que repete posição (superko): o computador joga dali", () =>
    naPagina(async ({ abrir, app, clicar, opcao }) => {
        const doisKos = pedras("B", "ba ab bc bf ag bh cg") + pedras("W", "ca db cc bb cf dg ch");
        abrir(`(;SZ[9]${doisKos};B[cb];W[bg];B[];W[bb];B[cg])`, 19);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${PRETO}']`);
        clicar("botaoComecarPartida");
        igual(app.jogo.lances.length, 19, "todos os lances");
        await esperarAte(() => app.jogo.lances.length > 19, "o lance dele");
        igual(app.jogo.lances[19].cor, BRANCO, "é dele");
    }));

await testeLimpo("Um .sgf que acabou em desistência continua contra o computador, da variação escolhida", () =>
    naPagina(async ({ abrir, app, clicar, opcao, tecla }) => {
        abrir("(;SZ[9]RE[B+R];B[ee](;W[cc];B[gg])(;W[cg];B[gc];W[aa]))", 1);
        tecla("ArrowDown");
        clicar("botaoRevisaoFim");
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${BRANCO}']`);
        clicar("botaoComecarPartida");
        igual(app.jogo.fim, false, "não acabou");
        igual(app.jogo.tabuleiro[0][0], BRANCO, "da variação");
        await esperarAte(() => app.jogo.lances.length > 4, "o lance dele");
        igual(app.jogo.lances[4].cor, PRETO, "de Preto");
    }));

// ---------------------------------------------------------------
// Desfazer
// ---------------------------------------------------------------

await testeLimpo("Desfazer até o começo do arquivo para sempre na vez da pessoa", () =>
    naPagina(({ abrir, app, clicar, opcao, pegar }) => {
        abrir(ARQUIVO, 4);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${PRETO}']`);
        clicar("botaoComecarPartida");
        for (const lances of [2, 0]) {
            clicar("botaoDesfazer");
            igual(`${app.jogo.lances.length} ${app.jogo.vez}`, `${lances} ${PRETO}`, "lances e vez");
        }
        igual(pegar("botaoDesfazer").disabled, true, "acabou");
    }));

await testeLimpo("Desfazer com dois lances seguidos da cor do computador no arquivo também para na vez da pessoa", () =>
    naPagina(async ({ abrir, app, clicar, opcao }) => {
        // O Preto joga duas vezes seguidas (o Branco passou sem o arquivo dizer).
        abrir("(;SZ[9];B[ee];W[cc];B[gg];B[cg])", 4);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${BRANCO}']`);
        opcao("[data-nivel='1']");
        clicar("botaoComecarPartida");
        igual(app.jogo.vez, BRANCO, "começa na vez da pessoa");
        clicar("botaoDesfazer");
        const { vez, lances: { length } } = app.jogo;
        // Sem deixar um Worker começando quando a página some.
        await esperarAte(() => app.jogo.vez === BRANCO, "a vez da pessoa");
        igual(`vez ${vez}, ${length} lances`, `vez ${BRANCO}, 1 lances`, "logo depois de um Desfazer");
    }));

await testeLimpo("Desfazer na contagem de um .sgf com dois passes volta para a vez da pessoa", () =>
    naPagina(async ({ abrir, app, clicar, opcao }) => {
        abrir("(;SZ[9];B[ee];W[cc];B[gg];W[];B[])", 5);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${BRANCO}']`);
        clicar("botaoComecarPartida");
        await esperarAte(() => app.computador.marcou === true, "as marcas dele");
        clicar("botaoDesfazer");
        igual(`${app.jogo.fim} ${app.jogo.vez} ${app.jogo.lances.length}`, `false ${BRANCO} 3`, "fim, vez e lances");
        igual(app.computador.marcou, undefined, "na próxima contagem ele marca de novo");
    }));

// ---------------------------------------------------------------
// A tela "Quem vai jogar?"
// ---------------------------------------------------------------

await testeLimpo("Voltar e abrir de novo, trocando cor e modo várias vezes: vale a última escolha, do último lance", () =>
    naPagina(({ abrir, app, clicar, opcao, pegar, tecla, texto }) => {
        abrir(ARQUIVO, 1);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        pegar("nomePreto").value = "Zé";
        for (const cor of [BRANCO, PRETO, BRANCO]) {
            opcao(`[data-sua-cor='${cor}']`);
        }
        opcao("[data-modo='dois']");
        opcao("[data-modo='computador']");
        // As setas, Home e End não andam na revisão escondida, nem num botão.
        for (const nome of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]) {
            igual(tecla(nome, "botaoComecarPartida"), false, nome);
        }
        clicar("botaoVoltarJogadores");
        igual(texto("textoRevisao").startsWith("Lance 1 de "), true, "no mesmo lance");
        clicar("botaoRevisaoAvancar");
        clicar("botaoRevisaoAvancar");
        clicar("botaoJogarDaqui");
        igual(texto("textoTamanhoEscolhido").includes("do lance 3 do arquivo"), true, "o lance novo");
        clicar("botaoComecarPartida");
        igual(`${app.computador?.cor} ${app.computador?.jogadores[BRANCO].nome} ${app.jogo.lances.length} ${app.jogo.vez}`, `${PRETO} Zé 3 ${BRANCO}`, "cor, nome, lances e vez");
    }));

await testeLimpo("Clique duplo em Começar: uma partida só, e a outra continua em Minhas partidas", () =>
    naPagina(async ({ abrir, app, clicar, lance, lista, modulos, opcao }) => {
        app.jogadores = ANA_E_BIA;
        modulos.tela.comecarPartida(9);
        lance(4, 4);
        modulos.tela.mostrarTelaNovoJogo();
        abrir(ARQUIVO, 2);
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${PRETO}']`);
        clicar("botaoComecarPartida");
        const { jogo, registro } = app;
        clicar("botaoComecarPartida");
        igual(app.jogo === jogo && app.registro.id === registro.id, true, "a mesma partida");
        const textos = await lista();
        igual(textos.length, 2, textos.join(";"));
        igual(textos.some(item => item.startsWith("Ana (Preto) x Bia (Branco) | Em andamento, vez do Branco")), true, "a de antes como estava");
        igual(JSON.parse(localStorage.getItem("jogoDeGo.jogadores") ?? "{}")[PRETO].nome, "Ana", "os nomes de dois jogadores ficam");
    }, BANCO));

// ---------------------------------------------------------------
// A partida que já estava aberta ou salva
// ---------------------------------------------------------------

for (const banco of [null, BANCO]) {
    const onde = banco === null ? "sem biblioteca" : "com biblioteca";

    await testeLimpo(`Contra o computador aberta (${onde}): ${banco === null ? "escolher, voltar e sair a devolve intacta" : "a outra começa sem perguntar"}`, () =>
        naPagina(({ abrir, app, clicar, lance, modulos, opcao, pegar }) => {
            modulos.tela.comecarPartida(13, { cor: BRANCO, nivel: 3, jogadores: ANA_E_BIA });
            // Os dois lances de uma vez: sem acordar os Workers.
            igual(modulos.regras.jogar(app.jogo, 3, 3), "", "lance da pessoa");
            lance(9, 9);
            const antes = JSON.stringify([app.jogo, app.computador, app.registro, app.jogadores]);
            const salva = localStorage.getItem(CHAVE_PARTIDA_SALVA);
            modulos.tela.mostrarTelaNovoJogo();
            abrir(ARQUIVO, 3);
            clicar("botaoJogarDaqui");
            opcao("[data-modo='computador']");
            opcao(`[data-sua-cor='${BRANCO}']`);
            opcao("[data-nivel='5']");
            clicar("botaoComecarPartida");
            igual(pegar("painelConfirmar").open, banco === null, "só pergunta se ela se perde");
            if (banco !== null) {
                igual(app.computador.nivel, 5, "com biblioteca, começa direto");
                return;
            }
            clicar("botaoConfirmarNao");
            clicar("botaoVoltarJogadores");
            clicar("botaoSairRevisao");
            clicar("botaoCancelarNovoJogo");
            igual(JSON.stringify([app.jogo, app.computador, app.registro, app.jogadores]), antes, "a partida");
            igual(localStorage.getItem(CHAVE_PARTIDA_SALVA), salva, "e a salva");
        }, banco));

    await testeLimpo(`Contra o Mestre aberta (${onde}): pergunta, Cancelar a mantém e Sim começa a outra`, () =>
        naPagina(({ abrir, app, clicar, modulos, opcao, pegar }) => {
            modulos.telalicoes.comecarPartidaDoMestre("aprendiz");
            igual(modulos.regras.jogar(app.jogo, 2, 2) + modulos.regras.jogar(app.jogo, 6, 6), "", "lances");
            const antes = JSON.stringify([app.jogo, app.partidaDoMestre]);
            abrir(ARQUIVO, 2);
            clicar("botaoJogarDaqui");
            opcao("[data-modo='computador']");
            opcao(`[data-sua-cor='${PRETO}']`);
            clicar("botaoComecarPartida");
            igual(pegar("painelConfirmar").open, true, "pergunta");
            clicar("botaoConfirmarNao");
            clicar("botaoVoltarJogadores");
            clicar("botaoSairRevisao");
            igual(JSON.stringify([app.jogo, app.partidaDoMestre]), antes, "intacta");
            abrir(ARQUIVO, 2);
            clicar("botaoJogarDaqui");
            clicar("botaoComecarPartida");
            clicar("botaoConfirmarSim");
            igual(app.partidaDoMestre, null, "sem o Mestre");
            igual(`${app.computador?.cor} ${app.jogo.lances.length}`, `${BRANCO} 2`, "contra o computador");
        }, banco));
}

export const resultado = { passou, falhou };
