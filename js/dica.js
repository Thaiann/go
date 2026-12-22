// @ts-check
// =====================================================================
// dica.js - O Mestre no canto da partida.
// 1. Botão "Dica": o 1º clique contorna as pedras de que a dica fala (ou
//    a região, num canto vazio) e o Mestre explica o que acontece ali;
//    o 2º mostra o ponto exato e o porquê. A dica vale só para a posição em
//    que foi pedida: qualquer lance, passe ou desfazer apaga.
// 2. Comentários na revisão de lances: o Mestre comenta o lance mostrado
//    (captura, ko, atari, auto-atari, captura perdida...). Um botão liga
//    e desliga, e a escolha fica salva. O tabuleiro marca o ponto e
//    contorna as pedras da fala que está no balão.
// A lógica (o que dá para provar) fica em js/analise.js; o desenho das
// marcas no tabuleiro fica em js/tela.js (desenharMarcasDoMestre).
// =====================================================================

import { app } from "./app.js";
import { caminhoAte, lancesDe } from "./arvore.js";
import { comentarLance, dicaPara } from "./analise.js";
import { elemento } from "./dom.js";
import { jogadoresDaPartida } from "./jogadores.js";
import { DERROTA_PARA_O_COMPUTADOR, PARTIDA_DO_MESTRE } from "./licoes.js";
import { BalaoDeFala, Mestre } from "./mestre.js";
import { nomeDoJogador } from "./personagens.js";
import { VAZIO, formatarPontos, nomeDaCor, outraCor, refazerLances, tabuleiroEmTexto } from "./regras.js";
import { desenhar, vezDaMaquina } from "./tela.js";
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
 * @property {0 | 1 | 2} nivel 1 = mostrou onde olhar, 2 = ponto mostrado.
 * @property {string} chave A posição em que a dica foi pedida (chaveDaPosicao).
 */

// Gaveta do localStorage com a escolha dos comentários na revisão.
export const CHAVE_COMENTARIOS = "jogoDeGo.comentariosDoMestre";

// Dica pedida: null, ou { dica, nivel, chave }. "nivel" é 1 (onde olhar)
// ou 2 (ponto); "chave" identifica a posição em que a dica foi pedida.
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

// O que desenhar no tabuleiro: { pedras, regiao, ponto, cor }, cada um
// opcional. Usado por desenharMarcasDoMestre, em tela.js.
/** @returns {MarcasDoMestre} */
export function marcasDoMestre() {
    if (app.licao !== null) {
        return marcasDaLicao(app.licao); // js/telalicoes.js
    }
    if (app.revisao !== null) {
        const { pedras, ponto = null } = (comentariosLigados ? app.comentario : null) ?? {};
        return { pedras, regiao: null, ponto, cor: VAZIO };
    }
    const pedida = dicaDeAgora();
    if (pedida === null) {
        return { regiao: null, ponto: null, cor: VAZIO };
    }
    const { dica, nivel } = pedida;
    return { pedras: dica.pedras, regiao: dica.regiao, ponto: nivel === 2 ? dica.ponto : null, cor: app.jogo.vez };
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
    if (app.jogo.fim || app.revisao !== null || vezDaMaquina()) {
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
    const aviso = dica.aviso ? [dica.aviso] : [];
    // Sem nada urgente, a dica já vai direto para a fala final.
    if (pedida.nivel === 0 && dica.falaOndeOlhar !== null) {
        pedida.nivel = 1;
        abrirMestreDoCanto([dica.falaOndeOlhar, ...aviso], "dica");
    } else {
        // O aviso sai uma vez só: no 2º clique, a pessoa já o viu no 1º.
        const falas = pedida.nivel === 0 ? [dica.falaPonto, ...aviso] : [dica.falaPonto];
        pedida.nivel = 2;
        abrirMestreDoCanto(falas, "dica");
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
    botao.disabled = app.jogo.fim || vezDaMaquina();
    botao.textContent = dicaDeAgora()?.nivel === 1 ? "Mostrar o ponto" : "Dica";
    darParabens();
}

// Partida para a qual o Mestre já deu os parabéns (para não repetir a
// cada redesenho).
/** @type {Jogo | null} */
export let partidaComParabens = null;

// Quando a partida acaba de vez (contagem aceita ou desistência), o
// Mestre aparece para dar os parabéns a quem venceu (ou consolar quem
// perdeu do computador).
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
    if (corDoVencedor === VAZIO) {
        return;
    }
    // O computador venceu: o Mestre consola e mostra como aprender com a derrota.
    if (corDoVencedor === app.computador?.cor) {
        const { pontos, desistencia, revisar, nivelMenor } = DERROTA_PARA_O_COMPUTADOR;
        const diferenca = app.jogo.resultado?.diferenca ?? 0;
        const comoFoi = app.jogo.motivoFim === "desistencia"
            ? desistencia
            : `${pontos} Foi por ${diferenca === 0.5 ? "meio ponto" : `${formatarPontos(diferenca)} pontos`}.`;
        abrirMestreDoCanto([
            { texto: comoFoi, pose: "explicando" },
            { texto: app.computador.nivel > 1 ? `${revisar} ${nivelMenor}` : revisar, pose: "apontando" }
        ], "parabens");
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
    app.comentario = null;
    const { revisao } = app;
    // Só os lances até aqui: a revisão pode estar dentro de uma variação.
    const no = revisao?.linha[revisao.posicao];
    const comentarios = revisao !== null && comentariosLigados && no?.lance
        ? comentarLance(refazerLances(revisao.arvore.tamanho, lancesDe(caminhoAte(no)).slice(0, -1), Infinity).jogo, app.jogo, no.lance)
        : [];
    if (comentarios.length === 0) {
        // Nada a dizer: o Mestre se cala (e uma dica aberta antes de
        // entrar na revisão também some).
        esconderMestreDoCanto();
        return;
    }
    app.comentario = comentarios[0];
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
        // Dois comentários no mesmo lance: as marcas acompanham a fala.
        aoMudarFala: fala => {
            if (assuntoDoCanto === "revisao" && app.comentario !== fala) {
                app.comentario = fala;
                desenhar();
            }
        },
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
