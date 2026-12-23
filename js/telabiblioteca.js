// @ts-check
// =====================================================================
// telabiblioteca.js - A tela "Minhas partidas": a lista do que está
// guardado na biblioteca (biblioteca.js), com os botões para continuar uma
// partida, rever uma terminada e apagar. As partidas entram sozinhas
// (salvar.js), então aqui não há botão de salvar.
// =====================================================================

import { app } from "./app.js";
import { criarArvore } from "./arvore.js";
import { NOME_DO_BANCO, biblioteca, partidaTerminada, quemJogou, situacaoDaPartida } from "./biblioteca.js";
import { elemento } from "./dom.js";
import { desenharPersonagem } from "./personagens.js";
import { BRANCO, PRETO } from "./regras.js";
import { entrarRevisao, pedirConfirmacao } from "./revisao.js";
import { conciliarBiblioteca, continuarPartida, esquecerPartida, lerPartidaEmTexto, mostrarAvisoPartidaSalva } from "./salvar.js";
import { mostrarMensagem, mostrarPartida, mostrarTelaNovoJogo } from "./tela.js";

/** @typedef {import("./biblioteca.js").Resumo} Resumo */
/** @typedef {import("./regras.js").Cor} Cor */

// "23/12/2026, 14:05", no horário do aparelho.
const formatoDaData = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** @type {readonly Cor[]} */
const CORES = [PRETO, BRANCO];

const telaAberta = () => !elemento("telaBiblioteca").hidden;

// Texto acima da lista: lista vazia ou um erro. Numa lista comprida, rola
// até ele.
/** @param {string} texto */
const mostrarAviso = texto => {
    const mensagem = elemento("mensagemBiblioteca");
    mensagem.textContent = texto;
    if (texto !== "") {
        mensagem.scrollIntoView({ block: "nearest" });
    }
};

/** Mostra a tela, com a lista lida na hora. */
export async function abrirTelaBiblioteca() {
    elemento("telaNovoJogo").hidden = true;
    elemento("areaJogo").hidden = true;
    elemento("telaBiblioteca").hidden = false;
    mostrarAviso("");
    await atualizarLista();
}

function voltarDaBiblioteca() {
    elemento("telaBiblioteca").hidden = true;
    mostrarTelaNovoJogo();
}

async function atualizarLista() {
    const resumos = await biblioteca.listar();
    elemento("listaPartidas").replaceChildren(...(resumos ?? []).map(criarItem));
    if (resumos === null) {
        mostrarAviso("Não deu para ler as partidas guardadas neste navegador. Recarregue a página e tente de novo.");
    } else if (resumos.length === 0) {
        mostrarAviso("Nenhuma partida ainda. Elas aparecem aqui sozinhas, a partir do primeiro lance.");
    }
}

/** @param {string} classe @param {string} texto */
function paragrafo(classe, texto) {
    const p = document.createElement("p");
    p.className = classe;
    p.textContent = texto;
    return p;
}

/**
 * Uma partida da lista: os personagens, os dados dela e os botões.
 * @param {Resumo} resumo
 */
function criarItem(resumo) {
    const { id, mudada, tamanho, lances, situacao, jogadores } = resumo;
    const item = document.createElement("li");
    item.className = "caixaPixel partidaGuardada";

    const desenhos = document.createElement("div");
    desenhos.className = "desenhosDaPartida";
    desenhos.append(...CORES.map(cor => {
        const desenho = document.createElement("canvas");
        desenho.setAttribute("aria-hidden", "true");
        desenharPersonagem(desenho, jogadores[cor].personagem, {}, 1);
        return desenho;
    }));

    const quem = quemJogou(resumo);
    const quando = formatoDaData.format(mudada);
    const dados = document.createElement("div");
    dados.className = "dadosDaPartida";
    dados.append(
        paragrafo("quemJogou", quem),
        paragrafo("situacaoDaPartida", situacaoDaPartida(resumo)),
        paragrafo("detalhesDaPartida", `${tamanho}x${tamanho}, ${lances} ${lances === 1 ? "lance" : "lances"}, ${quando}`)
    );

    // O leitor de tela diz de qual partida é cada botão.
    /** @type {(texto: string, classe: string, acao: () => void) => HTMLButtonElement} */
    const criarBotao = (texto, classe, acao) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = classe;
        botao.textContent = texto;
        botao.setAttribute("aria-label", `${texto}: ${quem}, ${quando}`);
        botao.addEventListener("click", acao);
        return botao;
    };
    const botoes = document.createElement("div");
    botoes.className = "botoesDaPartida";
    botoes.append(
        criarBotao(situacao === "terminada" ? "Rever" : "Continuar", "botaoDourado", () => abrirPartida(resumo)),
        criarBotao("Apagar", "botaoPerigo", () => pedirConfirmacao(
            `Apagar a partida ${quem}, de ${lances} ${lances === 1 ? "lance" : "lances"}? Não dá para desfazer.`,
            () => apagarPartida(id)
        ))
    );
    item.append(desenhos, dados, botoes);
    return item;
}

/**
 * Continua a partida ou, se ela terminou, abre a revisão desde o começo.
 * @param {Resumo} resumo
 */
async function abrirPartida(resumo) {
    // A que já está aberta: a do tabuleiro é a mais atual.
    if (resumo.situacao !== "terminada" && app.jogo !== null && app.registro?.id === resumo.id) {
        elemento("telaBiblioteca").hidden = true;
        mostrarPartida();
        return;
    }
    const texto = await biblioteca.ler(resumo.id);
    if (!telaAberta()) {
        return; // saiu da tela enquanto a partida era lida
    }
    const partida = texto === null ? null : lerPartidaEmTexto(texto);
    if (partida === null) {
        mostrarAviso("Não deu para abrir esta partida. Recarregue a página e tente de novo.");
        return;
    }
    if (resumo.situacao === "terminada") {
        elemento("telaBiblioteca").hidden = true;
        entrarRevisao("biblioteca", criarArvore(partida.jogo.tamanho, partida.jogo.lances), 0, partida);
        mostrarMensagem(`${quemJogou(resumo)}. ${situacaoDaPartida(resumo)}.`, "info");
        return;
    }
    const continuar = () => {
        elemento("telaBiblioteca").hidden = true;
        continuarPartida(partida);
    };
    if (mestreEmAndamento()) {
        pedirConfirmacao("Continuar esta partida? A partida contra o Mestre, que está aberta, será perdida.", continuar);
    } else {
        continuar();
    }
}

/** Há uma partida contra o Mestre no meio? Ela não fica guardada: abrir outra a perde. */
const mestreEmAndamento = () => app.partidaDoMestre !== null && app.jogo.lances.length > 0 && !partidaTerminada(app.jogo);

/** Enquanto o banco apaga, nenhum botão da tela responde. @param {boolean} travada */
const travarTela = travada => elemento("telaBiblioteca").querySelectorAll("button").forEach(botao => { botao.disabled = travada; });

/** @param {string} id */
async function apagarPartida(id) {
    travarTela(true);
    const apagou = await biblioteca.apagar(id);
    travarTela(false);
    if (!apagou) {
        mostrarAviso("Não deu para apagar esta partida. Recarregue a página e tente de novo.");
        return;
    }
    esquecerPartida(id);
    mostrarAviso("");
    await atualizarLista();
    // O botão clicado sumiu: o foco do teclado vai para um que existe.
    const proximo = elemento("listaPartidas").querySelector("button") ?? elemento("botaoVoltarBiblioteca");
    if (telaAberta() && proximo instanceof HTMLElement) {
        proximo.focus();
    }
}

/**
 * Que banco usar. Dentro de um iframe (só os testes fazem isso), o que o
 * iframe disser em data-banco, para não misturar com as partidas de
 * verdade; sem ele, nenhum.
 * @returns {string | null}
 */
const nomeDoBanco = () => {
    try {
        return window.frameElement === null ? NOME_DO_BANCO : window.frameElement.getAttribute("data-banco");
    } catch {
        return NOME_DO_BANCO;
    }
};

/** Liga os botões e abre o banco, levando para ele o que estava no localStorage. */
export async function iniciarBiblioteca() {
    const botao = elemento("botaoMinhasPartidas");
    botao.addEventListener("click", abrirTelaBiblioteca);
    elemento("botaoVoltarBiblioteca").addEventListener("click", voltarDaBiblioteca);

    const nome = nomeDoBanco();
    if (nome === null) {
        botao.hidden = true;
        return;
    }
    const abrindo = biblioteca.abrir(nome);
    // Já agora, antes de qualquer clique: a partida salva ganha a identidade
    // dela, e as gravações esperam o banco abrir.
    const conciliando = conciliarBiblioteca();
    botao.hidden = !await abrindo;
    await conciliando;
    // O aviso da partida salva muda se ela está na biblioteca.
    if (!elemento("telaNovoJogo").hidden) {
        mostrarAvisoPartidaSalva();
    }
}
