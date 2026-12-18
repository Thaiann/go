// @ts-check
// =====================================================================
// jogadores.js - A tela dos personagens (etapa 14).
// 1. Escolha "Quem vai jogar?": depois do tamanho do tabuleiro, cada
//    jogador digita o nome e escolhe um dos 4 personagens. A escolha
//    fica guardada no localStorage para as próximas partidas.
// 2. Na partida entre dois jogadores, os dois personagens ficam ao lado
//    do tabuleiro: o da vez fica em destaque. Eles comemoram capturas,
//    levam susto quando perdem pedras e reagem à vitória e à derrota.
// Desenhos e lógica pura em js/personagens.js. Para saber o modo da
// tela, olha app.revisao, app.licao e app.partidaDoMestre (js/app.js).
// =====================================================================

import { app } from "./app.js";
import { dentroDe, elemento } from "./dom.js";
import { IDS_DOS_PERSONAGENS, PERSONAGENS, Personagem, expressaoDoJogador, lerJogadores, limparNome, reacoesDoLance, resumoParaPersonagens } from "./personagens.js";
import { BRANCO, PRETO, outraCor } from "./regras.js";
import { comecarPartida, mostrarTelaNovoJogo } from "./tela.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./personagens.js").ResumoParaPersonagens} ResumoParaPersonagens */

// As duas cores, na ordem da tela.
/** @type {readonly Cor[]} */
const CORES = [PRETO, BRANCO];

// Gaveta do localStorage com a escolha dos jogadores.
export const CHAVE_JOGADORES = "jogoDeGo.jogadores";

// Escolha atual: { [PRETO]: { personagem, nome }, [BRANCO]: { ... } }.
app.jogadores = lerJogadores(lerTextoGuardado(CHAVE_JOGADORES));

// Tamanho escolhido na tela "Novo jogo", esperando a escolha dos jogadores.
export let tamanhoEscolhido = 9;

// Personagens animados: os 4 de cada cor na tela de escolha
// (cor → Map de id → Personagem) e os 2 da partida (cor → Personagem).
/** @type {Record<Cor, Map<string, Personagem>>} */
export const opcoesNaEscolha = { [PRETO]: new Map(), [BRANCO]: new Map() };
/** @type {Partial<Record<Cor, Personagem>>} */
export const personagensNaPartida = {};

// Escala dos desenhos (pixels da página por pixel de arte).
export const ESCALA_NA_ESCOLHA = 2;
export const ESCALA_NA_PARTIDA = 2;

/**
 * @param {string} chave
 * @returns {string | null}
 */
export function lerTextoGuardado(chave) {
    try {
        return localStorage.getItem(chave);
    } catch {
        return null;
    }
}

export function guardarJogadores() {
    try {
        localStorage.setItem(CHAVE_JOGADORES, JSON.stringify(app.jogadores));
    } catch {
        // Sem localStorage: a escolha vale só até fechar a página.
    }
}

// Jogadores que valem para os textos da partida atual. Contra o Mestre,
// ninguém tem nome nem personagem: os textos usam as cores.
/** @type {() => Jogadores | null} */
export const jogadoresDaPartida = () => app.partidaDoMestre === null ? app.jogadores : null;

// ---------------------------------------------------------------------
// 1. Tela de escolha
// ---------------------------------------------------------------------

// Mostra a tela de escolha depois do clique num tamanho de tabuleiro.
/** @param {number} tamanho */
export function escolherJogadores(tamanho) {
    tamanhoEscolhido = tamanho;
    elemento("telaNovoJogo").hidden = true;
    elemento("telaJogadores").hidden = false;
    elemento("textoTamanhoEscolhido").textContent = `Tabuleiro ${tamanho}x${tamanho}. Cada jogador digita o nome e escolhe um personagem.`;
    for (const cor of CORES) {
        campoDoNome(cor).value = app.jogadores[cor].nome;
    }
    atualizarEscolha();
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.continuar());
    }
    campoDoNome(PRETO).focus();
}

// Esconde a tela de escolha e para as animações dela.
export function fecharEscolha() {
    elemento("telaJogadores").hidden = true;
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.parar());
    }
}

/** @type {(cor: Cor) => HTMLInputElement} */
export const campoDoNome = cor => elemento(cor === PRETO ? "nomePreto" : "nomeBranco", HTMLInputElement);
/** @type {(cor: Cor) => HTMLElement} */
export const cartaoDaEscolha = cor => dentroDe(document, `#telaJogadores .cartaoEscolha[data-cor="${cor}"]`);

// Marca o personagem escolhido de cada cor e desliga, em cada cor, o
// personagem que o outro jogador já pegou.
export function atualizarEscolha() {
    for (const cor of CORES) {
        const escolhido = app.jogadores[cor].personagem;
        const doOutro = app.jogadores[outraCor(cor)].personagem;
        for (const botao of cartaoDaEscolha(cor).querySelectorAll(".opcaoPersonagem")) {
            if (!(botao instanceof HTMLButtonElement)) {
                continue;
            }
            const personagem = botao.dataset.personagem ?? "";
            botao.setAttribute("aria-pressed", String(personagem === escolhido));
            botao.disabled = personagem === doOutro;
            botao.title = personagem === doOutro ? "Já escolhido pelo outro jogador" : PERSONAGENS[personagem]?.descricao ?? "";
        }
        const { nome, descricao } = PERSONAGENS[escolhido];
        dentroDe(cartaoDaEscolha(cor), ".personagemEscolhido").textContent = `${nome}: ${descricao.toLowerCase()}`;
    }
}

// Clique num personagem: ele fica com essa cor e dá um pulinho.
/**
 * @param {Cor} cor
 * @param {string} id
 */
export function aoEscolherPersonagem(cor, id) {
    app.jogadores[cor].personagem = id;
    guardarJogadores();
    atualizarEscolha();
    opcoesNaEscolha[cor].get(id)?.reagir("escolhido");
}

export function aoComecarPartida() {
    for (const cor of CORES) {
        app.jogadores[cor].nome = limparNome(campoDoNome(cor).value);
    }
    guardarJogadores();
    fecharEscolha();
    comecarPartida(tamanhoEscolhido); // js/tela.js
}

// Monta os botões dos personagens de cada cor e liga os eventos.
export function prepararEscolha() {
    for (const cor of CORES) {
        const lista = dentroDe(cartaoDaEscolha(cor), ".opcoesPersonagem");
        for (const id of IDS_DOS_PERSONAGENS) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "opcaoPersonagem";
            botao.dataset.personagem = id;
            const desenho = document.createElement("canvas");
            desenho.setAttribute("aria-hidden", "true");
            const nome = document.createElement("span");
            nome.textContent = PERSONAGENS[id].nome;
            botao.append(desenho, nome);
            botao.addEventListener("click", () => aoEscolherPersonagem(cor, id));
            lista.append(botao);
            const personagem = new Personagem(desenho, id, { escala: ESCALA_NA_ESCOLHA });
            personagem.parar(); // só anima com a tela aberta
            opcoesNaEscolha[cor].set(id, personagem);
        }
        // Enter no nome começa a partida.
        campoDoNome(cor).addEventListener("keydown", evento => {
            if (evento.key === "Enter") {
                aoComecarPartida();
            }
        });
    }
    elemento("botaoComecarPartida").addEventListener("click", aoComecarPartida);
    elemento("botaoVoltarJogadores").addEventListener("click", () => {
        fecharEscolha();
        mostrarTelaNovoJogo();
    });
}

// ---------------------------------------------------------------------
// 2. Personagens ao lado do tabuleiro
// ---------------------------------------------------------------------

/** @type {(cor: Cor) => HTMLElement} */
export const cartaoNaPartida = cor => dentroDe(document, `#jogadoresPartida .cartaoJogador[data-cor="${cor}"]`);

// Só aparecem na partida entre dois jogadores (nem na revisão, nem nas
// lições, nem contra o Mestre).
export const personagensVisiveis = () => app.jogo !== null && app.revisao === null && app.licao === null && app.partidaDoMestre === null;

// Atualiza os personagens da partida (chamado a cada mudança, por
// atualizarTextos em js/tela.js).
export function atualizarJogadoresNaPartida() {
    const painel = elemento("jogadoresPartida");
    const visivel = personagensVisiveis();
    painel.hidden = !visivel;
    if (!visivel) {
        Object.values(personagensNaPartida).forEach(personagem => personagem.parar());
        return;
    }
    const resumo = resumoParaPersonagens(app.jogo);
    for (const cor of CORES) {
        const cartao = cartaoNaPartida(cor);
        const { personagem: id, nome } = app.jogadores[cor];
        const expressao = expressaoDoJogador(resumo, cor);
        // O da vez fica pensando, com o balão de reticências em cima.
        const personagem = personagensNaPartida[cor] ??= new Personagem(dentroDe(cartao, ".desenhoJogador", HTMLCanvasElement), id, {
            escala: ESCALA_NA_PARTIDA,
            expressao,
            bolha: dentroDe(cartao, ".bolhaPensamento", HTMLCanvasElement)
        });
        personagem.mudar({ id, expressao });
        personagem.continuar();
        dentroDe(cartao, ".nomeNoCartao").textContent = nome || PERSONAGENS[id].nome;
        cartao.classList.toggle("daVez", !app.jogo.fim && app.jogo.vez === cor);
        cartao.classList.toggle("venceu", resumo.acabou && resumo.vencedor === cor);
    }
}

// Reações a uma ação da partida (chamado por comSom, em js/tela.js).
/**
 * @param {ResumoParaPersonagens} antes
 * @param {ResumoParaPersonagens} depois
 */
export function reagirPersonagens(antes, depois) {
    if (!personagensVisiveis()) {
        return;
    }
    const reacoes = reacoesDoLance(antes, depois);
    for (const cor of CORES) {
        const reacao = reacoes[cor];
        if (reacao) {
            personagensNaPartida[cor]?.reagir(reacao);
        }
    }
}
