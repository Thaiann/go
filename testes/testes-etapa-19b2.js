// @ts-check
// testes-etapa-19b2.js - Testes do personagem que vai junto ao trocar de
// modo (js/escolha.js) e de "Jogar a partir daqui" num .sgf, com dois
// jogadores ou contra o computador (js/revisao.js, js/jogadores.js). O
// testes.js importa no fim.

import { escolherPersonagem, lerEscolha, rascunhoAtual, trocarModo, trocarSuaCor } from "../js/escolha.js";
import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO, criarJogo, jogar } from "../js/regras.js";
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
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [19b2] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [19b2] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

// ---------------------------------------------------------------
// O personagem ao trocar de modo
// ---------------------------------------------------------------

/** @param {string} nomePreto @param {string} nomeBranco */
const dupla = (nomePreto, nomeBranco) => lerJogadores(JSON.stringify({
    [PRETO]: { nome: nomePreto, personagem: "espadachim" }, [BRANCO]: { nome: nomeBranco, personagem: "raposa" }
}));

/** Uma escolha com outros personagens já guardados contra o computador. */
const comGuardada = (nome = "Caio") => lerEscolha(JSON.stringify({
    jogadores: { [PRETO]: { nome, personagem: "monge" }, [BRANCO]: { nome: "", personagem: "princesa" } }
}), dupla("", ""));

/** @param {import("../js/escolha.js").Escolha} escolha */
const personagens = escolha => [PRETO, BRANCO].map(cor => rascunhoAtual(escolha)[/** @type {1 | 2} */ (cor)].personagem).join(" ");

await teste("Personagem: o clicado vai junto; sem clique, fica o guardado", () => {
    const escolha = comGuardada("");
    trocarModo(escolha, true);
    igual(personagens(escolha), "monge princesa", "sem clique");
    trocarModo(escolha, false);
    escolherPersonagem(escolha, PRETO, "princesa");
    trocarModo(escolha, true);
    igual(personagens(escolha), "princesa monge", "era o do computador: os dois trocam");
});

await teste("Personagem: levado uma vez só, não desfaz o que se escolheu depois contra o computador", () => {
    const escolha = comGuardada("");
    escolherPersonagem(escolha, PRETO, "princesa");
    trocarModo(escolha, true);
    escolherPersonagem(escolha, PRETO, "raposa");
    trocarModo(escolha, false);
    igual(personagens(escolha), "princesa raposa", "dois jogadores como estava");
    trocarModo(escolha, true);
    igual(personagens(escolha), "raposa monge", "o do computador também");
});

await teste("Personagem: vai para a cor da pessoa, junto com o nome dela", () => {
    const escolha = lerEscolha(null, dupla("Ana", ""));
    trocarSuaCor(escolha, BRANCO);
    escolha.rascunhos.computador[BRANCO].nome = "";
    escolherPersonagem(escolha, PRETO, "monge");
    escolherPersonagem(escolha, BRANCO, "princesa");
    trocarModo(escolha, true);
    igual(rascunhoAtual(escolha)[BRANCO].nome, "Ana", "o nome do Preto");
    igual(personagens(escolha), "princesa monge", "e o personagem dele; o do outro fica com o computador");
});

// ---------------------------------------------------------------
// A página de verdade, num iframe
// ---------------------------------------------------------------

/**
 * @typedef {object} Pagina
 * @property {any} app
 * @property {any} revisao O módulo js/revisao.js da página.
 * @property {(id: string) => any} pegar
 * @property {(id: string) => string} texto
 * @property {(id: string) => void} clicar
 * @property {(seletor: string) => void} opcao Clica num botão da tela "Quem vai jogar?".
 * @property {(tecla: string, id?: string) => boolean} tecla Devolve true se o jogo usou a tecla.
 */

/**
 * Abre o index.html com o localStorage como está.
 * @param {(pagina: Pagina) => void | Promise<void>} funcao
 */
async function naPagina(funcao) {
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
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const [{ app }, revisao] = await Promise.all(["app", "revisao"].map(nome => import(`./js/${nome}.js`))); window.doTeste = { app, revisao };';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        /** @type {Pagina["tecla"]} */
        const tecla = (key, id) => !(id ? pegar(id) : janela.document).dispatchEvent(new janela.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        tecla("Enter"); // a 1ª só fecha a abertura
        await funcao({
            ...janela.doTeste, pegar, tecla,
            texto: id => pegar(id).textContent,
            clicar: id => pegar(id).click(),
            opcao: seletor => pegar("telaJogadores").querySelector(seletor).click()
        });
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        quadro.remove();
    }
}

/** Um teste com o localStorage vazio, devolvido no fim. @param {string} nome @param {() => Promise<void>} funcao */
const testeLimpo = (nome, funcao) => teste(nome, async () => {
    const antes = Object.entries(localStorage);
    localStorage.clear();
    try {
        await funcao();
    } finally {
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
});

const ARQUIVO = "(;SZ[9]KM[7.5];B[ee](;W[cc];B[gg])(;W[cg];B[gc];W[aa]))";

await testeLimpo("Página: Voltar da escolha retorna ao mesmo lance da mesma variação", () =>
    naPagina(({ app, clicar, pegar, revisao, tecla, texto }) => {
        revisao.abrirRevisaoDeTexto(ARQUIVO);
        clicar("botaoRevisaoAvancar");
        tecla("ArrowDown");
        tecla("ArrowRight");
        const antes = texto("textoRevisao");
        clicar("botaoJogarDaqui");
        igual(pegar("telaJogadores").hidden, false, "abre a escolha");
        igual(pegar("areaJogo").hidden, true, "no lugar do tabuleiro");
        igual(texto("textoTamanhoEscolhido").startsWith("Tabuleiro 9x9, continuando do lance 3 do arquivo."), true, "diz de onde");
        igual(tecla("ArrowLeft", "nomePreto"), false, "a seta é do campo do nome");
        clicar("botaoVoltarJogadores");
        igual(pegar("telaJogadores").hidden, true, "fecha a escolha");
        igual(pegar("areaJogo").hidden, false, "volta o tabuleiro");
        igual(texto("textoRevisao"), antes, "no mesmo lance");
        igual(antes.startsWith("Variação, lance 3 de 4"), true, "da variação");
        igual(app.jogo.lances.length, 3, "com a posição dele");
        igual(tecla("ArrowRight"), true, "e as setas voltam a andar");
        clicar("botaoSairRevisao");
        // A tela volta a ser a de uma partida nova.
        pegar("telaNovoJogo").querySelector("[data-tamanho='13']").click();
        igual(texto("textoTamanhoEscolhido").startsWith("Tabuleiro 13x13. "), true, "sem falar do arquivo");
        clicar("botaoComecarPartida");
        igual(app.jogo.lances.length, 0, "do tabuleiro vazio");
    }));

for (const [suaCor, nome] of /** @type {const} */ ([[PRETO, "Preto"], [BRANCO, "Branco"]])) {
    await testeLimpo(`Página: do .sgf contra o computador, a pessoa de ${nome}: ele joga na vez dele, desfaz e recarrega`, async () => {
        const doComputador = suaCor === PRETO ? BRANCO : PRETO;
        await naPagina(async ({ app, clicar, opcao, revisao }) => {
            revisao.abrirRevisaoDeTexto(ARQUIVO);
            // Para na vez do computador: depois de 1 lance é a do Branco; de 2, a do Preto.
            const lances = suaCor === PRETO ? 1 : 2;
            for (let i = 0; i < lances; i++) {
                clicar("botaoRevisaoAvancar");
            }
            clicar("botaoJogarDaqui");
            opcao("[data-modo='computador']");
            opcao(`[data-sua-cor='${suaCor}']`);
            opcao("[data-nivel='2']");
            clicar("botaoComecarPartida");
            igual(`${app.computador?.cor} ${app.computador?.nivel}`, `${doComputador} 2`, "contra ele, no nível escolhido");
            igual(app.jogo.lances.length, lances, "da posição do arquivo");
            await esperarAte(() => app.jogo.lances.length > lances, "o lance do computador");
            igual(app.jogo.lances[lances].cor, doComputador, "é dele");
            igual(app.jogo.vez, suaCor, "e passa a vez");
            clicar("botaoDesfazer");
            igual(app.jogo.vez, suaCor, "desfazer para na vez da pessoa");
            igual(app.jogo.lances.length, lances - 1, "antes do último lance dela, que é do arquivo");
        });
        await naPagina(({ app, clicar }) => {
            clicar("botaoContinuarSalva");
            igual(app.computador?.cor, doComputador, "recarregada, ainda contra ele");
            igual(app.jogo.vez, suaCor, "na vez certa");
            igual(app.jogo.lances.length, suaCor === PRETO ? 0 : 1, "na mesma posição");
        });
    });
}

await testeLimpo("Página: na vez da pessoa, o computador espera", () =>
    naPagina(async ({ app, clicar, opcao, revisao }) => {
        revisao.abrirRevisaoDeTexto(ARQUIVO);
        clicar("botaoRevisaoAvancar");
        clicar("botaoRevisaoAvancar");
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        opcao(`[data-sua-cor='${PRETO}']`);
        opcao("[data-nivel='1']");
        clicar("botaoComecarPartida");
        // Mais que a pausa de 0,6 s antes do lance dele, com folga para pensar.
        await new Promise(resolver => setTimeout(resolver, 1500));
        igual(app.jogo.lances.length, 2, "nada jogado");
        igual(app.jogo.vez, PRETO, "a vez é da pessoa");
    }));

await testeLimpo("Página: um .sgf que acabou em dois passes vira contagem contra o computador, com as mortas dele", () =>
    naPagina(async ({ app, clicar, opcao, revisao, texto }) => {
        revisao.abrirRevisaoDeTexto("(;SZ[9];B[ee];W[cc];B[gg];W[];B[])");
        clicar("botaoRevisaoFim");
        clicar("botaoJogarDaqui");
        opcao("[data-modo='computador']");
        clicar("botaoComecarPartida");
        igual(app.jogo.passesSeguidos, 2, "dois passes");
        await esperarAte(() => app.computador.marcou !== undefined || app.jogo.acordo[BRANCO], "a contagem dele");
        igual(app.jogo.lances.length, 5, "ele não joga na contagem");
        igual(texto("mensagem").includes("undefined"), false, "mensagem inteira");
    }));

await testeLimpo("Página: Enter no nome pergunta antes de perder a partida salva, e só o Sim a troca", async () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo, computador: null }));
    const antes = localStorage.getItem(CHAVE_PARTIDA_SALVA);
    await naPagina(({ app, clicar, pegar, revisao, tecla }) => {
        revisao.abrirRevisaoDeTexto(ARQUIVO);
        clicar("botaoRevisaoFim");
        clicar("botaoJogarDaqui");
        pegar("nomePreto").value = "Ana";
        igual(tecla("Enter", "nomePreto"), true, "o Enter não passa para o Cancelar");
        igual(pegar("painelConfirmar").open, true, "pergunta");
        clicar("botaoConfirmarNao");
        igual(app.revisao !== null, true, "Cancelar não começa");
        igual(localStorage.getItem(CHAVE_PARTIDA_SALVA), antes, "nem troca a salva");
        clicar("botaoComecarPartida");
        clicar("botaoConfirmarSim");
        igual(app.revisao, null, "Sim começa");
        igual(app.jogo.lances.length, 3, "da posição do arquivo");
        igual(app.computador, null, "com dois jogadores");
        igual(app.jogadores[PRETO].nome, "Ana", "e o nome digitado");
    });
});

export const resultado = { passou, falhou };
