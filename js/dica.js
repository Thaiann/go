// @ts-check
// =====================================================================
// dica.js - O Mestre no canto da partida.
// 1. Botão "Dica": o 1º clique mostra a região (cantoneiras douradas no
//    tabuleiro) e o Mestre explica o que está acontecendo ali; o 2º
//    mostra o ponto exato e o porquê. A dica vale só para a posição em
//    que foi pedida: qualquer lance, passe ou desfazer apaga.
// 2. Comentários na revisão de lances: o Mestre comenta o lance mostrado
//    (captura, ko, atari, auto-atari, captura perdida...). Um botão liga
//    e desliga, e a escolha fica salva.
// A lógica (o que dá para provar) fica em js/analise.js; o desenho das
// marcas no tabuleiro fica em js/tela.js (desenharMarcasDoMestre).
// =====================================================================

import { app } from "./app.js";
import { comentarLance, dicaPara } from "./analise.js";
import { elemento } from "./dom.js";
import { jogadoresDaPartida } from "./jogadores.js";
import { PARTIDA_DO_MESTRE } from "./licoes.js";
import { BalaoDeFala, Mestre } from "./mestre.js";
import { nomeDoJogador } from "./personagens.js";
import { VAZIO, formatarPontos, nomeDaCor, outraCor, refazerLances, tabuleiroEmTexto } from "./regras.js";
import { desenhar, vezDoComputador } from "./tela.js";
import { marcasDaLicao } from "./telalicoes.js";

/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./analise.js").Dica} Dica */
/** @typedef {import("./licoes.js").Fala} Fala */
/** @typedef {import("./tela.js").MarcasDoMestre} MarcasDoMestre */
/** @typedef {"" | "dica" | "revisao" | "licao" | "partida" | "parabens"} AssuntoDoCanto */

/**
 * A dica pedida e até onde ela já foi mostrada.
 * @typedef {object} DicaPedida
 * @property {Dica} dica
 * @property {0 | 1 | 2} nivel 1 = região mostrada, 2 = ponto mostrado.
 * @property {string} chave A posição em que a dica foi pedida (chaveDaPosicao).
 */

// Gaveta do localStorage com a escolha dos comentários na revisão.
export const CHAVE_COMENTARIOS = "jogoDeGo.comentariosDoMestre";

// Dica pedida: null, ou { dica, nivel, chave }. "nivel" é 1 (região) ou
// 2 (ponto); "chave" identifica a posição em que a dica foi pedida.
/** @type {DicaPedida | null} */
export let dicaAtual = null;

// Comentários da revisão ligados? Começam ligados.
export let comentariosLigados = lerComentariosLigados();

// O Mestre e o balão do canto (criados quando a página carrega), e quem
// abriu o balão agora.
/** @type {Mestre | null} */
export let mestreDoCanto = null;
/** @type {BalaoDeFala | null} */
export let balaoDoCanto = null;
/** @type {AssuntoDoCanto} */
export let assuntoDoCanto = "";

export function lerComentariosLigados() {
    try {
        return localStorage.getItem(CHAVE_COMENTARIOS) !== "desligados";
    } catch {
        return true;
    }
}

export function salvarComentariosLigados() {
    try {
        localStorage.setItem(CHAVE_COMENTARIOS, comentariosLigados ? "ligados" : "desligados");
    } catch {
        // Sem localStorage: a escolha vale só até fechar a página.
    }
}

// Identifica uma posição: o tabuleiro, de quem é a vez e quantos lances
// já foram feitos (assim desfazer e refazer o mesmo lance também conta
// como mudança).
/** @type {(jogo: Jogo) => string} */
export const chaveDaPosicao = jogo => `${tabuleiroEmTexto(jogo.tabuleiro)}|${jogo.vez}|${jogo.lances.length}`;

// A dica pedida, se ela ainda vale para a posição de agora (senão, null).
/** @returns {DicaPedida | null} */
export const dicaDeAgora = () => dicaAtual !== null && app.revisao === null && dicaAtual.chave === chaveDaPosicao(app.jogo) ? dicaAtual : null;

// A dica pedida ainda vale para a posição de agora?
export const dicaValida = () => dicaDeAgora() !== null;

// O que desenhar no tabuleiro: { regiao, ponto, cor } (cada um pode ser
// null). Usado por desenharMarcasDoMestre, em tela.js.
/** @returns {MarcasDoMestre} */
export function marcasDoMestre() {
    if (app.licao !== null) {
        return marcasDaLicao(app.licao); // js/telalicoes.js
    }
    if (app.revisao !== null) {
        return { regiao: null, ponto: comentariosLigados ? app.pontoDoComentario : null, cor: VAZIO };
    }
    const pedida = dicaDeAgora();
    if (pedida === null) {
        return { regiao: null, ponto: null, cor: VAZIO };
    }
    const { dica, nivel } = pedida;
    return { regiao: dica.regiao, ponto: nivel === 2 ? dica.ponto : null, cor: app.jogo.vez };
}

// Mostra o Mestre no canto falando as falas indicadas.
/**
 * @param {Fala[]} falas
 * @param {AssuntoDoCanto} assunto
 */
export function abrirMestreDoCanto(falas, assunto) {
    if (mestreDoCanto === null || balaoDoCanto === null) {
        return; // a página ainda não chamou iniciarDica()
    }
    assuntoDoCanto = assunto;
    elemento("mestreCanto").hidden = false;
    mestreDoCanto.continuar();
    balaoDoCanto.abrir(falas);
}

// Fecha o balão (se estiver aberto) e esconde o Mestre do canto.
export function esconderMestreDoCanto() {
    if (balaoDoCanto?.aberto) {
        balaoDoCanto.pular(); // aoTerminar esconde o Mestre
    }
}

// ---------------------------------------------------------------------
// Dica
// ---------------------------------------------------------------------

// Botão "Dica" / "Mostrar o ponto".
export function aoPedirDica() {
    if (app.jogo.fim || app.revisao !== null || vezDoComputador()) {
        return;
    }
    let pedida = dicaDeAgora();
    if (pedida === null) {
        const dica = dicaPara(app.jogo);
        if (dica === null) {
            return; // a partida acabou
        }
        pedida = { dica, nivel: 0, chave: chaveDaPosicao(app.jogo) };
    }
    dicaAtual = pedida;
    const { dica } = pedida;
    // Sem região (nada urgente), a dica já vai direto para a fala final.
    if (pedida.nivel === 0 && dica.falaRegiao !== null) {
        pedida.nivel = 1;
        abrirMestreDoCanto([dica.falaRegiao], "dica");
    } else {
        pedida.nivel = 2;
        abrirMestreDoCanto([dica.falaPonto], "dica");
    }
    desenhar();
    atualizarBotaoDica();
}

// Atualiza o botão da dica. Chamado por tela.js a cada mudança na
// partida: se a posição mudou, a dica antiga é apagada (e o Mestre, se
// estava falando dela, se cala).
export function atualizarBotaoDica() {
    const botao = elemento("botaoDica", HTMLButtonElement);
    if (dicaAtual !== null && !dicaValida()) {
        dicaAtual = null;
        if (assuntoDoCanto === "dica") {
            esconderMestreDoCanto();
        }
    }
    botao.disabled = app.jogo.fim || vezDoComputador();
    botao.textContent = dicaDeAgora()?.nivel === 1 ? "Mostrar o ponto" : "Dica";
    darParabens();
}

// Partida para a qual o Mestre já deu os parabéns (para não repetir a
// cada redesenho).
/** @type {Jogo | null} */
export let partidaComParabens = null;

// Quando a partida acaba de vez (contagem aceita ou desistência), o
// Mestre aparece para dar os parabéns a quem venceu.
export function darParabens() {
    const acabou = app.jogo.contagemConfirmada || app.jogo.motivoFim === "desistencia";
    if (!acabou || partidaComParabens === app.jogo || !mestreDoCanto) {
        return;
    }
    partidaComParabens = app.jogo;
    // Contra o Mestre, ele fala da vitória ou da derrota do jogador.
    if (app.partidaDoMestre !== null) {
        const { vitoria, derrota } = PARTIDA_DO_MESTRE;
        abrirMestreDoCanto(app.jogo.vencedor === app.partidaDoMestre.cor ? derrota : vitoria, "parabens");
        return;
    }
    // Com os nomes digitados na escolha dos jogadores (js/jogadores.js).
    const corDoVencedor = app.jogo.vencedor;
    // Se o computador venceu, não há parabéns: o resultado já diz.
    if (corDoVencedor === VAZIO || corDoVencedor === app.computador?.cor) {
        return;
    }
    const nomes = jogadoresDaPartida();
    const vencedor = nomeDoJogador(nomes, corDoVencedor);
    const perdedor = nomes?.[outraCor(corDoVencedor)].nome || `O ${nomeDaCor(outraCor(corDoVencedor))}`;
    const comoFoi = app.jogo.motivoFim === "desistencia"
        ? `${perdedor} desistiu. Saber a hora de desistir também faz parte do Go.`
        : `Venceu por ${formatarPontos(app.jogo.resultado?.diferenca ?? 0)} pontos.`;
    abrirMestreDoCanto([
        { texto: `Gōngxǐ huòshèng, ${vencedor}! Parabéns pela vitória! ${comoFoi}`, pose: "explicando", expressao: "feliz" },
        { texto: "Quer entender a partida? Clique em Revisar lances e eu comento cada jogada.", pose: "apontando" }
    ], "parabens");
}

// ---------------------------------------------------------------------
// Comentários na revisão
// ---------------------------------------------------------------------

// Comenta o lance mostrado agora na revisão (chamado por revisao.js a
// cada mudança de lance, antes de redesenhar).
export function comentarNaRevisao() {
    app.pontoDoComentario = null;
    const { revisao } = app;
    const n = revisao?.posicao ?? 0;
    const comentarios = revisao !== null && comentariosLigados && n > 0
        ? comentarLance(refazerLances(revisao.tamanho, revisao.lances, n - 1).jogo, app.jogo, revisao.lances[n - 1])
        : [];
    if (comentarios.length === 0) {
        // Nada a dizer: o Mestre se cala (e uma dica aberta antes de
        // entrar na revisão também some).
        esconderMestreDoCanto();
        return;
    }
    app.pontoDoComentario = comentarios.find(comentario => comentario.ponto)?.ponto ?? null;
    abrirMestreDoCanto(comentarios, "revisao");
}

// Mostra no botão se os comentários estão ligados.
export function atualizarBotaoComentarios() {
    elemento("botaoComentarios").textContent = `Comentários do Mestre: ${comentariosLigados ? "ligados" : "desligados"}`;
}

// Botão que liga e desliga os comentários.
export function aoTrocarComentarios() {
    comentariosLigados = !comentariosLigados;
    salvarComentariosLigados();
    atualizarBotaoComentarios();
    if (app.revisao !== null) {
        comentarNaRevisao();
        desenhar();
    }
}

export function iniciarDica() {
    const cena = elemento("mestreCanto");
    const mestre = new Mestre(elemento("mestreCantoDesenho", HTMLCanvasElement), { escala: 2 });
    mestre.parar(); // só se mexe quando aparece
    mestreDoCanto = mestre;
    balaoDoCanto = new BalaoDeFala(elemento("balaoCanto"), {
        mestre,
        aoTerminar: () => {
            cena.hidden = true;
            assuntoDoCanto = "";
            mestre.parar();
        }
    });

    elemento("botaoDica").addEventListener("click", aoPedirDica);
    elemento("botaoComentarios").addEventListener("click", aoTrocarComentarios);
    atualizarBotaoComentarios();

    // Saindo da partida (tela "Novo jogo"), a dica e o Mestre do canto somem.
    new MutationObserver(() => {
        if (elemento("areaJogo").hidden) {
            dicaAtual = null;
            esconderMestreDoCanto();
        }
    }).observe(elemento("areaJogo"), { attributes: true, attributeFilter: ["hidden"] });
}
