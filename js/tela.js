// @ts-check
// =====================================================================
// tela.js - Desenho do tabuleiro, cliques do mouse e toques na tela.
// O estado compartilhado (a partida atual, a revisão, a lição...) fica
// em js/app.js.
//
// Visual pixel art: o tabuleiro é desenhado pequeno, num canvas
// escondido ("arte"), onde cada pixel é um "pixel de arte". Depois esse
// desenho é ampliado no canvas da página por um número inteiro (2x, 3x...),
// sem suavizar, para os pixels ficarem quadrados e nítidos.
// =====================================================================

import { Adversario } from "./adversario.js";
import { app, corDaMaquina } from "./app.js";
import { TurnoDoComputador, comReserva, podeDesfazerContraOComputador } from "./computador.js";
import { SugestaoDeMortas, anotarDiscordancia, esquecerDiscordancia, fecharContagem, mortasDe, pedrasEmDesacordo } from "./contagem.js";
import { atualizarBotaoDica, marcasDoMestre } from "./dica.js";
import { elemento } from "./dom.js";
import { atualizarJogadoresNaPartida, escolherJogadores, jogadoresDaPartida, reagirPersonagens } from "./jogadores.js";
import { nomeDoJogador, quemJoga, resumoParaPersonagens, textoDaVezDe } from "./personagens.js";
import { COR, contexto2d, desenharLetra, desenharMadeiraPixel, pincel, spriteDaPedra } from "./pixelart.js";
import { BRANCO, KOMI, PRETO, VAZIO, calcularPontos, chaveDe, concordar, continuarJogando, criarJogo, dentroDoTabuleiro, desfazer, desistir, emContagem, formatarPontos, jogar, marcarGrupoMorto, outraCor, passar, podeDesfazer, pontosDeEstrela, temJogadaPermitida } from "./regras.js";
import { marcasDasVariacoes, mostrarBarraRevisao } from "./revisao.js";
import { mostrarAvisoPartidaSalva, salvarPartida } from "./salvar.js";
import { resumoParaSom, somDaAcao, tocarSom } from "./sons.js";
import { abrirTelaLicoes, aoClicarNaLicao, jogarContraOMestre, jogarPeloMestre, lanceDeReservaDoMestre, mostrarBarraLicao, nivelNoMotor } from "./telalicoes.js";

// `elemento` continua saindo daqui para quem já importava de tela.js.
export { elemento };

/** @typedef {import("./computador.js").LanceEscolhido} LanceEscolhido */
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */
/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Casa} Casa */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Pontos} Pontos */
/** @typedef {import("./regras.js").PontoDoTabuleiro} PontoDoTabuleiro */
/** @typedef {import("./analise.js").Ponto} Ponto */
/** @typedef {import("./analise.js").Regiao} Regiao */

/**
 * O que o Mestre marca no tabuleiro (dica, comentário da revisão, lição).
 * @typedef {object} MarcasDoMestre
 * @property {Ponto[]} [pedras] Pedras com um contorno dourado em volta do grupo.
 * @property {Regiao | null} [regiao] Região com cantoneiras douradas.
 * @property {Ponto | null} [ponto] Ponto com quadrado dourado.
 * @property {Casa} [cor] Cor da pedra fantasma no ponto (VAZIO = sem pedra).
 * @property {Ponto[]} [liberdades] Pontinhos verdes (lições).
 */

// Largura da moldura de madeira em volta do tabuleiro, em pixels de arte.
export const MOLDURA = 6;

// Canvas escondido onde o desenho é feito em pixels de arte.
export const arte = document.createElement("canvas");
export const contextoArte = contexto2d(arte);

// Pinta um retângulo no desenho em pixels de arte
// (pintar(x, y, largura, altura, cor); "pincel" fica em pixelart.js).
export const pintar = pincel(contextoArte);

// Distância entre duas linhas em pixels de arte, lado do desenho em
// pixels de arte e quantas vezes ele é ampliado na tela. Os três são
// calculados em ajustarTamanho, junto com o tamanho de tabuleiro para o
// qual foram calculados.
export let CASA = 16;
export let LADO_ARTE = 0;
export let AMPLIACAO = 1;
export let TAMANHO_DESENHADO = 0;

// Limites do lado do tabuleiro na página, em pixels.
export const LADO_MINIMO = 280;
export const LADO_MAXIMO = 900;

// Folga embaixo da página, em pixels, para nada encostar na borda.
export const FOLGA = 12;

// Casas possíveis (menor e maior), em pixels de arte, para cada tamanho
// de tabuleiro. ajustarTamanho escolhe a que melhor preenche a janela.
/**
 * @param {number} tamanho
 * @returns {[menor: number, maior: number]}
 */
export function casasPossiveis(tamanho) {
    if (tamanho <= 9) {
        return [12, 20];
    }
    return tamanho <= 13 ? [10, 16] : [8, 12];
}

// Ponto do tabuleiro sob o mouse ({ linha, coluna }), ou null.
// No toque, é o ponto tocado que espera confirmação (pedra fantasma).
/** @type {PontoDoTabuleiro | null} */
export let pontoMouse = null;

// Toque (celular e tablet). Quando a casa fica pequena para o dedo na
// tela (menos de CASA_MINIMA_PARA_O_DEDO pixels da página entre dois
// cruzamentos), o 1º toque só mostra a pedra fantasma e o 2º toque no
// MESMO ponto joga. Com casa grande o toque joga direto. Assim vale o
// tamanho real na tela, não o do tabuleiro: no celular em pé o 9x9 joga
// direto e o 13x13/19x19 pedem confirmação; num tablet, nem o 19x19 pede.
// tipoDoUltimoToque guarda o pointerType do último pointerdown ("mouse",
// "touch" ou "pen"), porque nem todo navegador o põe no evento click.
export let tipoDoUltimoToque = "mouse";
/** @type {PontoDoTabuleiro | null} */
export let pontoTocado = null;

// A ponta do dedo cobre uns 40-50 px; abaixo de 30 px entre cruzamentos,
// um toque um pouco torto já cai no ponto vizinho.
export const CASA_MINIMA_PARA_O_DEDO = 30;

// Pergunta "quer mesmo desistir?" aberta na página ({ jogo, cor, lances }),
// ou null. Veja aoDesistir.
/** @type {{ jogo: Jogo, cor: Cor, lances: number } | null} */
export let pedidoDeDesistencia = null;

// Entre dois jogadores, a contagem em que pediram "Sugerir pedras mortas"
// (só até a resposta chegar), ou null.
/** @type {Jogo | null} */
export let sugestaoPedida = null;

// Elementos da página que vamos usar (preenchidos em iniciar(), que roda
// antes de qualquer outra função deste arquivo).
/** @type {HTMLCanvasElement} */
export let canvas;
/** @type {CanvasRenderingContext2D} */
export let contexto;
/** @type {HTMLElement} */
export let textoVez;
/** @type {HTMLElement} */
export let textoPlacar;
/** @type {HTMLElement} */
export let textoMensagem;
/** @type {HTMLElement} */
export let textoResultado;
/** @type {HTMLButtonElement} */
export let botaoPassar;
/** @type {HTMLButtonElement} */
export let botaoDesistir;
/** @type {HTMLButtonElement} */
export let botaoDesfazer;
/** @type {HTMLButtonElement} */
export let botaoPretoConcorda;
/** @type {HTMLButtonElement} */
export let botaoBrancoConcorda;
/** @type {HTMLButtonElement} */
export let botaoContinuar;
/** @type {HTMLButtonElement} */
export let botaoSugerirMortas;
/** @type {HTMLButtonElement} */
export let botaoUsarMarcas;
/** @type {HTMLElement} */
export let telaNovoJogo;
/** @type {HTMLElement} */
export let areaJogo;
/** @type {HTMLButtonElement} */
export let botaoCancelarNovoJogo;

// Converte linha ou coluna do tabuleiro para a posição em pixels de arte.
// A primeira linha fica a uma casa de distância da borda da madeira.
/** @param {number} indice */
export function posicaoEmPixels(indice) {
    return MOLDURA + CASA * (indice + 1);
}

// Raio das pedras em pixels de arte (as pedras vizinhas não se encostam).
export function raioDaPedra() {
    return Math.floor(CASA * 0.46);
}

// Desenha tudo: madeira, linhas, pontos de estrela, pedras e marcas.
// Primeiro no canvas escondido, depois ampliado na página.
export function desenhar() {
    // Se o tamanho do tabuleiro mudou (por exemplo, ao abrir um .sgf de
    // outro tamanho), recalcula o desenho antes.
    if (TAMANHO_DESENHADO !== app.jogo.tamanho) {
        ajustarTamanho();
    }
    // Madeira (a função fica em js/pixelart.js).
    desenharMadeiraPixel(contextoArte, LADO_ARTE, MOLDURA);
    desenharLinhas();

    // Pedras. As marcadas como mortas na contagem ficam quadriculadas
    // (meio apagadas) e com um X vermelho.
    app.jogo.tabuleiro.forEach((linhaDoTabuleiro, linha) => {
        linhaDoTabuleiro.forEach((cor, coluna) => {
            if (cor === VAZIO) {
                return;
            }
            const morta = app.jogo.mortas[chaveDe(linha, coluna)] === true;
            desenharPedra(linha, coluna, cor, morta);
            if (morta) {
                desenharX(linha, coluna);
            }
        });
    });

    // Na contagem (e depois dela), mostra o território de cada um.
    if (app.jogo.fim && app.jogo.motivoFim === "passes") {
        desenharTerritorio(pontosParaMostrar().donos);
    }
    // As pedras em que o jogador e o computador (ou o Mestre) discordam.
    for (const chave of desacordo()) {
        const [linha, coluna] = chave.split(",").map(Number);
        desenharMarcasDoMestre({ ponto: [linha, coluna] });
    }

    // Marca a última jogada com um quadradinho amarelo no centro da pedra.
    if (app.jogo.ultimaJogada !== null) {
        const x = posicaoEmPixels(app.jogo.ultimaJogada.coluna);
        const y = posicaoEmPixels(app.jogo.ultimaJogada.linha);
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, COR.destaque);
    }

    // Região e ponto da dica, ou o ponto do comentário na revisão
    // (marcasDoMestre fica em js/dica.js).
    desenharMarcasDoMestre(marcasDoMestre());

    desenharPontoMouse();
    desenharVariacoes();

    // Amplia o desenho na página, sem suavizar (pixels nítidos).
    contexto.imageSmoothingEnabled = false;
    contexto.drawImage(arte, 0, 0, LADO_ARTE * AMPLIACAO, LADO_ARTE * AMPLIACAO);
}

// Linhas do tabuleiro (1 pixel de arte) e pontos de estrela (3x3).
export function desenharLinhas() {
    const inicio = posicaoEmPixels(0);
    const comprimento = CASA * (app.jogo.tamanho - 1) + 1;
    for (let i = 0; i < app.jogo.tamanho; i++) {
        const p = posicaoEmPixels(i);
        pintar(inicio, p, comprimento, 1, COR.linhas);
        pintar(p, inicio, 1, comprimento, COR.linhas);
    }
    for (const [linha, coluna] of pontosDeEstrela(app.jogo.tamanho)) {
        pintar(posicaoEmPixels(coluna) - 1, posicaoEmPixels(linha) - 1, 3, 3, COR.linhas);
    }
}

// Desenha uma pedra preta ou branca no cruzamento indicado.
/**
 * @param {number} linha
 * @param {number} coluna
 * @param {Cor} cor
 * @param {boolean} quadriculada
 */
export function desenharPedra(linha, coluna, cor, quadriculada) {
    const raio = raioDaPedra();
    contextoArte.drawImage(spriteDaPedra(cor === PRETO, raio, quadriculada), posicaoEmPixels(coluna) - raio, posicaoEmPixels(linha) - raio);
}

// Desenha um X vermelho (2 pixels de grossura) em cima de uma pedra
// marcada como morta.
/**
 * @param {number} linha
 * @param {number} coluna
 */
export function desenharX(linha, coluna) {
    const x = posicaoEmPixels(coluna);
    const y = posicaoEmPixels(linha);
    const meio = raioDaPedra() - 2;
    for (let i = -meio; i <= meio; i++) {
        pintar(x + i, y + i, 2, 1, COR.erro);
        pintar(x + i, y - i, 2, 1, COR.erro);
    }
}

// Desenha um quadradinho da cor do dono em cada ponto de território.
/** @param {Casa[][]} donos */
export function desenharTerritorio(donos) {
    const meio = Math.floor(CASA * 0.15);
    const lado = meio * 2 + 1;
    donos.forEach((linhaDonos, linha) => {
        linhaDonos.forEach((dono, coluna) => {
            if (dono === VAZIO) {
                return;
            }
            const x = posicaoEmPixels(coluna) - meio;
            const y = posicaoEmPixels(linha) - meio;
            pintar(x - 1, y - 1, lado + 2, lado + 2, COR.contorno);
            pintar(x, y, lado, lado, dono === PRETO ? COR.pedraPreta : COR.pedraBranca);
        });
    });
}

// Destaca o ponto sob o mouse:
// - durante a partida, numa casa vazia, mostra uma pedra "fantasma"
//   (quadriculada) da cor de quem joga;
// - na contagem, mostra cantoneiras amarelas em volta da pedra que
//   seria marcada ou desmarcada.
// Na revisão de lances o tabuleiro é só para olhar: nada é destacado.
export function desenharPontoMouse() {
    if (pontoMouse === null || app.revisao !== null || !dentroDoTabuleiro(app.jogo, pontoMouse.linha, pontoMouse.coluna)) {
        return;
    }
    const { linha, coluna } = pontoMouse;
    const cor = app.jogo.tabuleiro[linha][coluna];

    if (!app.jogo.fim && cor === VAZIO) {
        // Na vez do computador ou do Mestre, a pedra fantasma seria da cor dele.
        if (!vezDaMaquina()) {
            desenharPedra(linha, coluna, app.jogo.vez, true);
        }
        return;
    }
    if (emContagem(app.jogo) && cor !== VAZIO) {
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        const r = raioDaPedra() + 1;
        // Quatro cantoneiras em "L" nos cantos de um quadrado em volta da pedra.
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const cx = x + sx * r;
            const cy = y + sy * r;
            pintar(Math.min(cx, cx - sx * 2), cy, 3, 1, COR.destaque);
            pintar(cx, Math.min(cy, cy - sy * 2), 1, 3, COR.destaque);
        }
    }
}

// Na revisão, quando a partida pode seguir por mais de um caminho, uma
// letra marca o ponto de cada um (a mesma do botão, veja js/revisao.js).
// O caminho escolhido tem fundo escuro e letra amarela.
export function desenharVariacoes() {
    const escala = CASA >= 16 ? 2 : 1;
    for (const { linha, coluna, indice, escolhida } of marcasDasVariacoes()) {
        const largura = 5 * escala;
        const altura = 7 * escala;
        const x = posicaoEmPixels(coluna) - Math.floor(largura / 2);
        const y = posicaoEmPixels(linha) - Math.floor(altura / 2);
        pintar(x - 1, y - 1, largura + 2, altura + 2, COR.contorno);
        if (!escolhida) {
            pintar(x, y, largura, altura, COR.veioClaro);
        }
        desenharLetra(pintar, indice, x + escala, y + escala, escala, escolhida ? COR.destaque : COR.contorno);
    }
}

// Marcas do Mestre (dica, comentários da revisão e lições, veja
// js/dica.js e js/telalicoes.js): contorno dourado em volta das pedras
// de um grupo, cantoneiras douradas nos cantos da região e um quadrado
// dourado em volta do ponto. Na dica, o ponto vazio
// ganha também a pedra "fantasma" da cor de quem joga. Nas lições,
// "liberdades" são pontinhos verdes nos pontos indicados.
/** @param {MarcasDoMestre} marcas */
export function desenharMarcasDoMestre({ pedras = [], regiao, ponto, cor = VAZIO, liberdades = [] }) {
    for (const [linha, coluna] of liberdades) {
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, COR.liberdade);
    }

    // Barras douradas com contorno escuro: primeiro todos os contornos,
    // depois o dourado, para um contorno não cobrir o dourado do outro.
    /** @type {[x: number, y: number, largura: number, altura: number][]} */
    const barras = [];
    const meia = Math.floor(CASA / 2);

    // O contorno segue a forma do grupo: só entram os lados da casa que não
    // encostam em outra pedra dele, e o cantinho das curvas para dentro.
    const doGrupo = new Set(pedras.map(([l, c]) => chaveDe(l, c)));
    for (const [linha, coluna] of pedras) {
        /** @type {(dl: number, dc: number) => boolean} */
        const tem = (dl, dc) => doGrupo.has(chaveDe(linha + dl, coluna + dc));
        const x = posicaoEmPixels(coluna) - meia;
        const y = posicaoEmPixels(linha) - meia;
        const fim = CASA - 2;
        if (!tem(-1, 0)) barras.push([x, y, CASA, 2]);
        if (!tem(1, 0)) barras.push([x, y + fim, CASA, 2]);
        if (!tem(0, -1)) barras.push([x, y, 2, CASA]);
        if (!tem(0, 1)) barras.push([x + fim, y, 2, CASA]);
        for (const [dl, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            if (tem(dl, 0) && tem(0, dc) && !tem(dl, dc)) {
                barras.push([dc < 0 ? x : x + fim, dl < 0 ? y : y + fim, 2, 2]);
            }
        }
    }

    if (regiao) {
        const x1 = posicaoEmPixels(regiao.colunaMin) - meia;
        const x2 = posicaoEmPixels(regiao.colunaMax) + meia;
        const y1 = posicaoEmPixels(regiao.linhaMin) - meia;
        const y2 = posicaoEmPixels(regiao.linhaMax) + meia;
        const braco = Math.max(5, Math.floor(CASA * 0.7));
        barras.push(
            [x1, y1, braco, 2], [x1, y1, 2, braco],                                 // cima, esquerda
            [x2 - braco + 1, y1, braco, 2], [x2 - 1, y1, 2, braco],                 // cima, direita
            [x1, y2 - 1, braco, 2], [x1, y2 - braco + 1, 2, braco],                 // baixo, esquerda
            [x2 - braco + 1, y2 - 1, braco, 2], [x2 - 1, y2 - braco + 1, 2, braco]  // baixo, direita
        );
    }

    if (ponto) {
        const [linha, coluna] = ponto;
        if (cor !== VAZIO && app.jogo.tabuleiro[linha][coluna] === VAZIO) {
            desenharPedra(linha, coluna, cor, true);
        }
        const r = raioDaPedra() + 2;
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        const lado = 2 * r + 1;
        barras.push(
            [x - r, y - r, lado, 2], [x - r, y + r - 1, lado, 2],
            [x - r, y - r, 2, lado], [x + r - 1, y - r, 2, lado]
        );
    }

    for (const [x, y, largura, altura] of barras) {
        pintar(x - 1, y - 1, largura + 2, altura + 2, COR.contorno);
    }
    for (const [x, y, largura, altura] of barras) {
        pintar(x, y, largura, altura, COR.destaque);
    }
}

// Converte a posição do mouse (evento) no ponto do tabuleiro mais perto.
// Devolve { linha, coluna }, ou null se estiver fora do tabuleiro.
/**
 * @param {MouseEvent} evento
 * @returns {PontoDoTabuleiro | null}
 */
export function pontoDoEvento(evento) {
    // O canvas aparece na tela com outro tamanho que o desenho em pixels
    // de arte, então convertemos a posição para a escala do desenho.
    const retangulo = canvas.getBoundingClientRect();
    const escala = LADO_ARTE / retangulo.width;
    const x = (evento.clientX - retangulo.left) * escala;
    const y = (evento.clientY - retangulo.top) * escala;

    const coluna = Math.round((x - MOLDURA) / CASA) - 1;
    const linha = Math.round((y - MOLDURA) / CASA) - 1;
    return dentroDoTabuleiro(app.jogo, linha, coluna) ? { linha, coluna } : null;
}

// Mouse se mexendo sobre o tabuleiro: redesenha só se mudou de ponto.
/** @param {PointerEvent} evento */
export function aoMoverMouse(evento) {
    // Só o mouse de verdade mostra a pedra fantasma ao passar por cima;
    // no toque ela aparece pelo 1º toque (veja precisaConfirmarToque).
    if (evento.pointerType !== "mouse") {
        return;
    }
    const novo = pontoDoEvento(evento);
    const mudou = novo === null || pontoMouse === null
        ? novo !== pontoMouse
        : novo.linha !== pontoMouse.linha || novo.coluna !== pontoMouse.coluna;
    if (mudou) {
        pontoMouse = novo;
        desenhar();
    }
}

// Mouse saiu do tabuleiro: tira o destaque.
/** @param {PointerEvent} evento */
export function aoSairMouse(evento) {
    // O dedo saindo da tela não apaga a pedra fantasma que espera o 2º toque.
    if (evento.pointerType !== "mouse") {
        return;
    }
    if (pontoMouse !== null) {
        pontoMouse = null;
        // Ao sair de uma revisão ou lição pode não haver partida nenhuma.
        if (app.jogo !== null) {
            desenhar();
        }
    }
}

// Pontos a mostrar: o resultado final, se a contagem já foi confirmada,
// ou a conta de agora, enquanto os grupos mortos ainda estão sendo marcados.
/** @returns {Pontos} */
export function pontosParaMostrar() {
    return (app.jogo.contagemConfirmada ? app.jogo.resultado : null) ?? calcularPontos(app.jogo);
}

// Texto do placar de pontos, por exemplo "Preto 45 x 36,5 Branco".
/** @param {Pontos} pontos */
export function textoDosPontos(pontos) {
    return `Preto ${formatarPontos(pontos.total[PRETO])} x ${formatarPontos(pontos.total[BRANCO])} Branco`;
}

// Mostra uma mensagem embaixo do tabuleiro. "classe" é "info" para
// avisos (azul) e "" para erros e motivos de jogada proibida.
/**
 * @param {string} texto
 * @param {"" | "info"} [classe]
 */
export function mostrarMensagem(texto, classe = "") {
    textoMensagem.textContent = texto;
    textoMensagem.className = classe;
}

// Mostra o resultado de uma ação: o motivo (erro), se ela não pôde ser
// feita, ou o aviso "seDeuCerto" (azul).
/**
 * @param {string} motivo
 * @param {string} seDeuCerto
 */
export function mostrarResultadoDaAcao(motivo, seDeuCerto) {
    if (motivo !== "") {
        mostrarMensagem(motivo);
    } else {
        mostrarMensagem(seDeuCerto, "info");
    }
}

// Redesenha o tabuleiro e atualiza os textos depois de uma ação.
export function atualizarTudo() {
    desenhar();
    mostrarVez();
}

// Atualiza os textos e os botões e, se os textos mudaram de altura,
// encaixa o tabuleiro de novo no espaço que sobrou.
export function mostrarVez() {
    // Qualquer mudança na partida cancela o toque que esperava confirmação.
    if (pontoTocado !== null) {
        pontoTocado = pontoMouse = null;
    }
    atualizarTextos();
    reencaixarTabuleiro();
}

// Atualiza o texto que diz de quem é a vez (ou a contagem e o resultado,
// no fim), o placar de capturas e os botões.
export function atualizarTextos() {
    // O computador começa a pensar, continua ou para, conforme a posição.
    acompanharMaquina();
    // Na revisão de lances, os textos e botões são outros (revisao.js),
    // e a posição revisada não é salva por cima da partida.
    mostrarPlacar();
    // Personagens dos jogadores ao lado do tabuleiro (js/jogadores.js).
    atualizarJogadoresNaPartida();
    if (app.revisao !== null) {
        mostrarBarraRevisao();
        return;
    }
    // Nas lições, os textos e botões são os da barra da lição
    // (js/telalicoes.js), e a lição não é salva por cima da partida.
    if (app.licao !== null) {
        mostrarBarraLicao();
        return;
    }

    // Toda mudança na partida passa por aqui, então é a hora de salvar
    // (salvarPartida fica em js/salvar.js). Só a partida contra o Mestre não
    // é salva (a partida salva de antes continua guardada).
    if (app.partidaDoMestre === null) {
        salvarPartida();
    }

    // Os botões da contagem só aparecem durante a contagem.
    const contando = emContagem(app.jogo);
    // O Mestre e o computador concordam junto com o jogador, e ele não
    // joga nem passa enquanto eles pensam.
    const maquina = corDaMaquina();
    botaoPretoConcorda.hidden = !contando || maquina === PRETO;
    botaoBrancoConcorda.hidden = !contando || maquina === BRANCO;
    botaoContinuar.hidden = !contando;
    botaoSugerirMortas.hidden = !contando || maquina !== null;
    botaoSugerirMortas.disabled = sugestaoDeMortas.calculando;
    botaoUsarMarcas.hidden = desacordo().length === 0;
    botaoUsarMarcas.textContent = `Usar as marcas do ${app.partidaDoMestre !== null ? "Mestre" : "computador"}`;
    botaoDesfazer.disabled = app.computador === null
        ? !podeDesfazer(app.jogo)
        : !podeDesfazerContraOComputador(app.jogo, app.computador.cor);
    botaoPassar.disabled = app.jogo.fim || app.jogo.vez === maquina;
    botaoDesistir.disabled = app.jogo.fim;
    // Botão "Dica" (js/dica.js): apaga a dica se a posição mudou.
    atualizarBotaoDica();

    // Pergunta de desistir aberta: os botões da jogada dão lugar ao "Sim"
    // e ao "Não". Um pedido que não vale mais (a partida mudou) é apagado.
    const desistindo = desistenciaPendente();
    if (!desistindo) {
        pedidoDeDesistencia = null;
    }
    for (const id of ["botaoDesfazer", "botaoDica", "botaoPassar", "botaoDesistir"]) {
        elemento(id).hidden = desistindo;
    }
    elemento("botaoConfirmarDesistir").hidden = !desistindo;
    elemento("botaoCancelarDesistir").hidden = !desistindo;
    // O computador não conseguiu jogar: o jogador pode pedir de novo.
    elemento("botaoTentarDeNovo").hidden = !turnoDoComputador.falhou;

    // Contra o Mestre, o botão "Novo jogo" vira "Voltar às lições" (lá dá
    // para jogar contra ele de novo, em qualquer nível).
    const nomeDoBotao = app.partidaDoMestre !== null ? "Voltar às lições" : "Novo jogo";
    elemento("botaoNovoJogo").textContent = nomeDoBotao;
    const jogarDeNovo = `Clique em ${nomeDoBotao} para jogar de novo.`;
    // Nomes dos jogadores (js/jogadores.js); contra o Mestre, as cores.
    const nomes = jogadoresDaPartida();

    const { vencedor } = app.jogo;
    if (app.jogo.motivoFim === "desistencia" && vencedor !== VAZIO) {
        textoVez.textContent = "Fim de jogo";
        textoResultado.textContent = `${quemJoga(nomes, outraCor(vencedor))} desistiu. ${quemJoga(nomes, vencedor)} venceu! ${jogarDeNovo}`;
        return;
    }

    if (app.jogo.fim) {
        const pontos = pontosParaMostrar();
        if (app.jogo.contagemConfirmada) {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = `${textoDosPontos(pontos)}. ${quemJoga(nomes, pontos.vencedor)} venceu por ${formatarPontos(pontos.diferenca)} pontos! ${jogarDeNovo}`;
        } else {
            textoVez.textContent = "Contagem de pontos";
            const pontosAgora = `Pontos agora: ${textoDosPontos(pontos)} (o branco tem ${formatarPontos(KOMI)} de komi).`;
            textoResultado.textContent = maquina !== null
                ? `${textoDaContagemComMaquina(maquina)} ${pontosAgora}`
                : `Marquem só as pedras presas na área do outro, sem saída (clique de novo desmarca). Os dois precisam concordar; se não, cliquem em Continuar jogando. ${pontosAgora} ${textoDoAcordo()}`;
            // Quem já concordou fica com o botão desligado.
            // Enquanto as pedras mortas são calculadas, ninguém fecha a contagem.
            botaoPretoConcorda.disabled = app.jogo.acordo[PRETO] || sugestaoDeMortas.calculando;
            botaoBrancoConcorda.disabled = app.jogo.acordo[BRANCO] || sugestaoDeMortas.calculando;
        }
        return;
    }

    textoVez.textContent = vezDaMaquina() && !desistindo && !turnoDoComputador.falhou
        ? `${nomeDaMaquina()} está pensando...`
        : textoDaVezDe(nomes, app.jogo.vez);
    if (desistindo) {
        const quemDesiste = corDeQuemDesiste();
        textoResultado.textContent = `${nomeDoJogador(nomes, quemDesiste)}, quer mesmo desistir? A partida acaba e ${quemJoga(nomes, outraCor(quemDesiste))} vence.`;
        return;
    }
    if (turnoDoComputador.falhou) {
        textoResultado.textContent = `${nomeDaMaquina()} não conseguiu pensar. Clique em Tentar de novo.`;
        return;
    }
    // Se todas as jogadas seriam suicídio (ou ko/superko), avisa que o jeito é passar.
    textoResultado.textContent = temJogadaPermitida(app.jogo)
        ? ""
        : `${quemJoga(nomes, app.jogo.vez)} não tem nenhuma jogada permitida (todas seriam suicídio ou repetiriam uma posição, pela regra do ko). Clique em Passar a vez.`;
}

// ---------------------------------------------------------------------
// Partida contra o computador ou o Mestre (a lógica fica em
// js/computador.js): os dois pensam com o mesmo motor
// ---------------------------------------------------------------------

export const nomeDaMaquina = () => app.partidaDoMestre !== null ? "O Mestre" : "O computador";

// É a vez do computador (ou do Mestre) numa partida aberta na tela?
export const vezDaMaquina = () => app.revisao === null && app.licao === null
    && !app.jogo.fim && app.jogo.vez === corDaMaquina();

// O Mestre não deixa o aluno na mão: se o motor falhar, vale a lógica
// antiga dele (js/tutorial.js).
export const adversario = new Adversario();
export const mestreQuePensa = comReserva(adversario, lanceDeReservaDoMestre);

export const turnoDoComputador = new TurnoDoComputador({
    quemPensa: {
        pensar: (...pedido) => (app.partidaDoMestre !== null ? mestreQuePensa : adversario).pensar(...pedido),
        cancelar: () => adversario.cancelar()
    },
    jogar: lance => app.partidaDoMestre !== null ? jogarPeloMestre(lance) : jogarPeloComputador(lance),
    aoMudar: atualizarTudo
});

// ---------------------------------------------------------------------
// Pedras mortas calculadas na contagem (a lógica fica em js/contagem.js)
// ---------------------------------------------------------------------

const CALCULANDO_MORTAS = "Calculando as pedras mortas...";

// Um Worker só dele: assim uma conta cancelada não mexe no lance que o
// computador começou a pensar logo depois.
export const sugestaoDeMortas = new SugestaoDeMortas({
    quemSugere: new Adversario({ maximo: 1 }),
    aoReceber: receberMarcas,
    aoMudar: () => {
        // Entre dois jogadores não há com quem comparar: a resposta (ou a falha) encerra o pedido.
        if (corDaMaquina() === null) {
            mostrarMensagem(sugestaoDeMortas.falhou
                ? "Não deu para calcular as pedras mortas. Marquem clicando nelas."
                : Object.keys(app.jogo.mortas).length > 0
                    ? "Sugestão marcada com um X. É um palpite: confiram e mudem o que quiserem."
                    : "Nenhuma pedra parece morta. Se discordarem, marquem clicando numa pedra.", "info");
            sugestaoPedida = null;
        }
        atualizarTudo();
    }
});

// As marcas chegaram: vão para o tabuleiro. Contra o computador, as do
// jogador (partida salva retomada na contagem) continuam como estavam.
/**
 * @param {Jogo} jogo
 * @param {readonly string[]} marcas
 */
export function receberMarcas(jogo, marcas) {
    const { computador } = app;
    if (corDaMaquina() === null || (Object.keys(jogo.mortas).length === 0 && !computador?.marcou)) {
        usarMarcas(jogo, marcas);
    }
    if (computador !== null) {
        computador.marcou = true;
    }
}

/**
 * @param {Jogo} jogo
 * @param {readonly string[]} marcas
 */
export function usarMarcas(jogo, marcas) {
    jogo.mortas = mortasDe(marcas);
    jogo.acordo = { [PRETO]: false, [BRANCO]: false };
}

// As pedras em que o jogador e o computador (ou o Mestre) discordam agora.
/** @returns {string[]} */
export function desacordo() {
    const { marcas } = sugestaoDeMortas;
    return marcas !== null && corDaMaquina() !== null && app.revisao === null && app.licao === null && emContagem(app.jogo)
        ? pedrasEmDesacordo(app.jogo.mortas, marcas)
        : [];
}

// O que fazer agora na contagem contra o computador ou o Mestre.
/** @param {Cor} maquina */
export function textoDaContagemComMaquina(maquina) {
    const nome = nomeDaMaquina();
    if (sugestaoDeMortas.calculando) {
        return `${nome} está vendo quais pedras estão mortas...`;
    }
    if (sugestaoDeMortas.falhou) {
        return `${nome} não conseguiu calcular as pedras mortas e aceita as suas marcas: clique só nas pedras presas na área do outro, sem saída (clique de novo desmarca).`;
    }
    if (desacordo().length > 0) {
        return (app.partidaDoMestre ?? app.computador)?.discordou
            ? `${nome} ainda discorda das pedras em destaque. Se você concordar assim, elas contam como vivas: só saem as pedras que os dois marcaram.`
            : `${nome} discorda das pedras em destaque. Clique em Continuar jogando para resolver no tabuleiro, ou use as marcas dele.`;
    }
    const marcou = Object.keys(app.jogo.mortas).length > 0
        ? `${nome} marcou com um X as pedras que vê como mortas (presas, sem saída).`
        : `${nome} não vê nenhuma pedra morta (presa, sem saída).`;
    return `${marcou} Clique em ${maquina === PRETO ? "Branco" : "Preto"} concorda, ou numa pedra para mudar a marca do grupo dela.`;
}

// Botão "Sugerir pedras mortas" (entre dois jogadores).
export function aoSugerirMortas() {
    sugestaoDeMortas.esquecer(app.jogo);
    sugestaoPedida = app.jogo;
    mostrarMensagem(CALCULANDO_MORTAS, "info");
    atualizarTudo();
}

// Botão "Usar as marcas do computador" (ou do Mestre).
export function aoUsarMarcas() {
    if (sugestaoDeMortas.marcas !== null && emContagem(app.jogo)) {
        usarMarcas(app.jogo, sugestaoDeMortas.marcas);
        mostrarMensagem("");
        atualizarTudo();
    }
}

// Põe no tabuleiro o lance que o computador escolheu (ou passa).
/** @param {LanceEscolhido} lance */
export function jogarPeloComputador({ linha, coluna }) {
    const passou = linha < 0;
    const motivo = comSom(() => passou ? passar(app.jogo) : jogar(app.jogo, linha, coluna));
    if (motivo === "") {
        mostrarMensagem(passou ? "O computador passou a vez." : "", "info");
    }
    return motivo;
}

// Chamado a cada mudança: o computador (ou o Mestre) só pensa com a
// partida na tela, na vez dele e sem a pergunta de desistir aberta. Fora
// disso, para. Na contagem, é a hora de calcular as pedras mortas.
export function acompanharMaquina() {
    const naTela = !areaJogo.hidden && app.revisao === null && app.licao === null;
    const contando = naTela && app.jogo !== null && emContagem(app.jogo);
    if (!contando) {
        if (sugestaoPedida !== null && textoMensagem.textContent === CALCULANDO_MORTAS) {
            mostrarMensagem(""); // a conta foi abandonada
        }
        sugestaoPedida = null;
    }
    sugestaoDeMortas.acompanhar(contando && (corDaMaquina() !== null || sugestaoPedida === app.jogo) ? app.jogo : null);

    const { computador, partidaDoMestre } = app;
    // Saiu da contagem (desfazer, continuar jogando): na próxima, ele marca de novo.
    // Na revisão, app.jogo é a posição revisada, não a partida.
    if (computador !== null && app.licao === null && app.revisao === null && app.jogo !== null && !emContagem(app.jogo)) {
        delete computador.marcou;
    }
    const deveJogar = naTela && app.jogo !== null && vezDaMaquina() && !desistenciaPendente();
    const nivel = partidaDoMestre !== null ? nivelNoMotor(partidaDoMestre.nivel) : computador?.nivel ?? 1;
    turnoDoComputador.acompanhar(deveJogar ? app.jogo : null, nivel, (partidaDoMestre ?? computador)?.discordou);
}

// Botão "Tentar de novo".
export function aoTentarDeNovo() {
    turnoDoComputador.tentarDeNovo();
    atualizarTudo();
}

// Mostra o placar de pedras capturadas por cada jogador.
export function mostrarPlacar() {
    textoPlacar.textContent = `Capturas: Preto ${app.jogo.capturas[PRETO]} x ${app.jogo.capturas[BRANCO]} Branco`;
}

// Texto que diz quem já concordou com a contagem.
export function textoDoAcordo() {
    /** @param {Cor} cor */
    const situacao = cor => app.jogo.acordo[cor] ? "concordou" : "aguardando";
    return `Preto: ${situacao(PRETO)}. Branco: ${situacao(BRANCO)}.`;
}

// Faz uma ação da partida e toca o som dela: compara o jogo antes e
// depois (somDaAcao fica em js/sons.js). "acao" devolve "" quando deu
// certo, ou o motivo de não poder. Devolve o mesmo que a ação.
// Os personagens dos jogadores reagem junto (js/jogadores.js).
/**
 * @param {() => string} acao
 * @returns {string}
 */
export function comSom(acao) {
    const antes = resumoParaSom(app.jogo);
    const antesPersonagens = resumoParaPersonagens(app.jogo);
    const motivo = acao();
    tocarSom(somDaAcao(antes, resumoParaSom(app.jogo), motivo));
    reagirPersonagens(antesPersonagens, resumoParaPersonagens(app.jogo));
    return motivo;
}

// Botões "Preto concorda" e "Branco concorda".
// O Mestre e o computador concordam junto se as marcas forem iguais às deles.
/** @param {Cor} cor */
export function aoConcordar(cor) {
    if (sugestaoDeMortas.calculando) {
        return;
    }
    const maquina = corDaMaquina();
    mostrarMensagem(comSom(() => {
        if (maquina === null) {
            return concordar(app.jogo, cor);
        }
        const { motivo, discorda } = fecharContagem(app.jogo, maquina, sugestaoDeMortas.marcas, (app.partidaDoMestre ?? app.computador)?.discordou === true);
        return discorda ? `${nomeDaMaquina()} não concorda com essas marcas.` : motivo;
    }));
    atualizarTudo();
}

// Botão "Desfazer": volta a última jogada ou passe. Contra o Mestre ou o
// computador, volta também o lance dele, para ser a vez do jogador de novo.
export function aoDesfazer() {
    mostrarResultadoDaAcao(comSom(() => {
        const motivo = desfazer(app.jogo);
        // Quase sempre é um lance só, mas um .sgf pode ter dois seguidos da mesma cor.
        while (motivo === "" && app.jogo.vez === corDaMaquina() && podeDesfazer(app.jogo)) {
            desfazer(app.jogo);
        }
        esquecerDiscordancia(app.partidaDoMestre ?? app.computador, app.jogo);
        return motivo;
    }), "Jogada desfeita.");
    atualizarTudo();
}

// Botão "Continuar jogando": apaga as marcações e volta à partida.
export function aoContinuar() {
    // Continuar por discordar do computador (ou do Mestre): daqui em diante
    // a dúvida se resolve capturando de verdade (js/contagem.js).
    const partida = app.partidaDoMestre ?? app.computador;
    if (partida !== null && desacordo().length > 0) {
        anotarDiscordancia(partida, app.jogo);
    }
    mostrarResultadoDaAcao(comSom(() => continuarJogando(app.jogo)), "Partida retomada para resolver a dúvida no tabuleiro.");
    atualizarTudo();
}

// Botão "Passar a vez".
export function aoPassar() {
    const quemPassou = app.jogo.vez;
    mostrarResultadoDaAcao(comSom(() => passar(app.jogo)), `${quemJoga(jogadoresDaPartida(), quemPassou)} passou a vez.`);
    atualizarTudo();
}

// Quem desiste é o jogador da vez; contra o Mestre ou o computador, é
// sempre a pessoa, mesmo enquanto eles pensam.
/** @returns {Cor} */
export function corDeQuemDesiste() {
    const maquina = corDaMaquina();
    return maquina === null ? app.jogo.vez : outraCor(maquina);
}

// Botão "Desistir": pergunta antes de encerrar. Para não desistir
// sem querer, a pergunta aparece na própria página, como na contagem:
// os botões da jogada dão lugar a "Sim, desistir" e "Não, continuar
// jogando". O pedido vale só para a mesma partida, a mesma vez e o mesmo
// número de lances; se algo mudar (desfazer, novo jogo...), ele some.
export function aoDesistir() {
    pedidoDeDesistencia = { jogo: app.jogo, cor: corDeQuemDesiste(), lances: app.jogo.lances.length };
    mostrarMensagem("");
    atualizarTudo();
}

// O pedido de desistência ainda vale para a partida como ela está agora?
export function desistenciaPendente() {
    const pedido = pedidoDeDesistencia;
    return pedido !== null && pedido.jogo === app.jogo && pedido.cor === corDeQuemDesiste()
        && pedido.lances === app.jogo.lances.length && !app.jogo.fim;
}

// "Sim, desistir": encerra a partida dando a vitória ao outro.
export function aoConfirmarDesistencia() {
    if (!desistenciaPendente()) {
        return;
    }
    if (pedidoDeDesistencia === null) {
        return;
    }
    const { cor } = pedidoDeDesistencia;
    pedidoDeDesistencia = null;
    mostrarMensagem(comSom(() => desistir(app.jogo, cor)));
    atualizarTudo();
}

// "Não, continuar jogando": a partida segue como estava.
export function aoCancelarDesistencia() {
    pedidoDeDesistencia = null;
    atualizarTudo();
}

// Trata o clique no tabuleiro: acha o cruzamento mais perto e tenta jogar.
/** @param {MouseEvent} evento */
export function aoClicar(evento) {
    // Na revisão de lances o tabuleiro é só para olhar (veja revisao.js),
    // e enquanto a pergunta de desistir está aberta, ele espera a resposta.
    if (app.revisao !== null || desistenciaPendente()) {
        return;
    }

    // O computador (ou o Mestre) está pensando, ou as pedras mortas estão
    // sendo calculadas: o tabuleiro espera.
    if (vezDaMaquina() || sugestaoDeMortas.calculando) {
        return;
    }

    // Clique fora da área do tabuleiro: ignora.
    const ponto = pontoDoEvento(evento);
    if (ponto === null) {
        return;
    }

    // Nas lições e na partida contra o Mestre, quem cuida do clique é
    // js/telalicoes.js.
    const { linha, coluna } = ponto;
    if (precisaConfirmarToque(ponto)) {
        pontoTocado = pontoMouse = ponto;
        mostrarMensagem("Toque de novo no mesmo ponto para jogar.", "info");
        desenhar();
        return;
    }
    // Tocou para jogar: a pedra fantasma do toque some.
    pontoTocado = null;
    if (tipoDoUltimoToque !== "mouse") {
        pontoMouse = null;
    }
    if (app.licao !== null) {
        aoClicarNaLicao(linha, coluna);
        return;
    }
    if (app.partidaDoMestre !== null && !emContagem(app.jogo)) {
        jogarContraOMestre(linha, coluna);
        return;
    }

    // Na contagem, o clique marca ou desmarca grupos mortos.
    // No resto do tempo, o clique é uma jogada.
    const motivo = comSom(() => emContagem(app.jogo)
        ? marcarGrupoMorto(app.jogo, linha, coluna)
        : jogar(app.jogo, linha, coluna));
    mostrarMensagem(motivo);
    atualizarTudo();
}

// Distância entre dois cruzamentos, em pixels da página, do jeito que o
// tabuleiro aparece agora na tela.
export function casaNaTela() {
    return canvas.getBoundingClientRect().width / LADO_ARTE * CASA;
}

// No toque, com a casa pequena para o dedo, um ponto vazio só recebe a
// pedra no 2º toque seguido nele (o 1º mostra a pedra fantasma).
// Na contagem (marcar grupos mortos) e com o mouse, joga direto.
/** @param {PontoDoTabuleiro} ponto */
export function precisaConfirmarToque({ linha, coluna }) {
    if (tipoDoUltimoToque === "mouse" || casaNaTela() >= CASA_MINIMA_PARA_O_DEDO
        || app.jogo.fim || app.jogo.tabuleiro[linha][coluna] !== VAZIO) {
        return false;
    }
    return pontoTocado?.linha !== linha || pontoTocado?.coluna !== coluna;
}

// Prepara a página quando ela termina de carregar.
export function iniciar() {
    canvas = elemento("tabuleiro", HTMLCanvasElement);
    contexto = contexto2d(canvas);
    textoVez = elemento("vez");
    textoPlacar = elemento("placar");
    textoMensagem = elemento("mensagem");
    textoResultado = elemento("resultado");
    botaoPassar = elemento("botaoPassar", HTMLButtonElement);
    botaoDesistir = elemento("botaoDesistir", HTMLButtonElement);
    botaoDesfazer = elemento("botaoDesfazer", HTMLButtonElement);
    botaoPretoConcorda = elemento("botaoPretoConcorda", HTMLButtonElement);
    botaoBrancoConcorda = elemento("botaoBrancoConcorda", HTMLButtonElement);
    botaoContinuar = elemento("botaoContinuar", HTMLButtonElement);
    botaoSugerirMortas = elemento("botaoSugerirMortas", HTMLButtonElement);
    botaoUsarMarcas = elemento("botaoUsarMarcas", HTMLButtonElement);

    botaoPassar.addEventListener("click", aoPassar);
    botaoDesistir.addEventListener("click", aoDesistir);
    botaoDesfazer.addEventListener("click", aoDesfazer);
    botaoPretoConcorda.addEventListener("click", () => aoConcordar(PRETO));
    botaoBrancoConcorda.addEventListener("click", () => aoConcordar(BRANCO));
    botaoContinuar.addEventListener("click", aoContinuar);
    botaoSugerirMortas.addEventListener("click", aoSugerirMortas);
    botaoUsarMarcas.addEventListener("click", aoUsarMarcas);
    elemento("botaoConfirmarDesistir").addEventListener("click", aoConfirmarDesistencia);
    elemento("botaoCancelarDesistir").addEventListener("click", aoCancelarDesistencia);
    elemento("botaoTentarDeNovo").addEventListener("click", aoTentarDeNovo);

    canvas.addEventListener("pointerdown", evento => { tipoDoUltimoToque = evento.pointerType; });
    canvas.addEventListener("click", aoClicar);
    canvas.addEventListener("pointermove", aoMoverMouse);
    canvas.addEventListener("pointerleave", aoSairMouse);

    // Tela "Novo jogo".
    telaNovoJogo = elemento("telaNovoJogo");
    areaJogo = elemento("areaJogo");
    botaoCancelarNovoJogo = elemento("botaoCancelarNovoJogo", HTMLButtonElement);
    telaNovoJogo.querySelectorAll("button[data-tamanho]").forEach(botao => {
        botao.addEventListener("click", aoEscolherTamanho);
    });
    botaoCancelarNovoJogo.addEventListener("click", mostrarPartida);
    // Contra o Mestre, o mesmo botão volta para a lista de lições
    // (abrirTelaLicoes fica em js/telalicoes.js).
    elemento("botaoNovoJogo").addEventListener("click", () => app.partidaDoMestre !== null ? abrirTelaLicoes() : mostrarTelaNovoJogo());

    // Painel do resumo rápido das regras: abre pelo botão "Regras" e fecha
    // pelo botão do painel, pela tecla Esc ou clicando fora da caixa.
    const painelResumo = elemento("painelResumo");
    elemento("botaoRegras").addEventListener("click", () => { painelResumo.hidden = false; });
    elemento("botaoFecharResumo").addEventListener("click", () => { painelResumo.hidden = true; });
    painelResumo.addEventListener("click", evento => {
        // Só fecha se o clique foi no fundo escuro, não dentro da caixa.
        if (evento.target === painelResumo) {
            painelResumo.hidden = true;
        }
    });
    document.addEventListener("keydown", evento => {
        if (evento.key === "Escape") {
            painelResumo.hidden = true;
        }
    });

    // Quando a janela muda de tamanho, o tabuleiro acompanha.
    window.addEventListener("resize", () => {
        if (app.jogo !== null && !areaJogo.hidden) {
            ajustarTamanho();
            desenhar();
        }
    });

    mostrarTelaNovoJogo();
}

// ---------------------------------------------------------------------
// Tela "Novo jogo" e tamanho do tabuleiro na janela
// ---------------------------------------------------------------------

// Mostra a tela de escolha do tamanho. Se já existe uma partida,
// aparece também o botão para voltar a ela sem perder nada.
export function mostrarTelaNovoJogo() {
    telaNovoJogo.hidden = false;
    areaJogo.hidden = true;
    acompanharMaquina(); // fora da partida, ele para de pensar
    botaoCancelarNovoJogo.hidden = app.jogo === null;
    // Se há uma partida salva de outra visita, pergunta se quer continuar.
    mostrarAvisoPartidaSalva();
}

// Esconde a tela "Novo jogo" e mostra a partida atual.
export function mostrarPartida() {
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    ajustarTamanho();
    atualizarTudo();
}

// Clique num dos botões de tamanho: antes de começar, os jogadores
// escolhem nome e personagem (js/jogadores.js).
/** @param {Event} evento */
export function aoEscolherTamanho(evento) {
    if (evento.currentTarget instanceof HTMLElement) {
        escolherJogadores(Number(evento.currentTarget.dataset.tamanho));
    }
}

// Começa uma partida nova (com o som de início, de js/sons.js), entre dois
// jogadores ou contra o computador. Chamado pela tela de escolha dos
// jogadores.
/**
 * @param {number} tamanho
 * @param {PartidaDoComputador | null} [computador]
 */
export function comecarPartida(tamanho, computador = null) {
    app.jogo = criarJogo(tamanho);
    app.partidaDoMestre = null;
    app.computador = computador;
    app.registro = null; // outra partida em "Minhas partidas", a partir do 1º lance
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
}

// Espaço que sobra para o tabuleiro na janela, em pixels da página.
// Mede de verdade o que os textos e botões ocupam (a página inteira
// menos o próprio tabuleiro), em vez de reservar um espaço fixo.
// A largura é a da página (clientWidth), e não window.innerWidth: no
// celular, innerWidth cresce junto com o que passa da tela, e o tabuleiro
// grande demais (ao girar o aparelho, por exemplo) nunca encolheria.
export function ladoDisponivel() {
    // A barra de quem está ganhando (js/barrachance.js) divide a largura com ele.
    const quadro = canvas.closest("#quadroTabuleiro");
    const aoLado = quadro === null ? 0 : quadro.getBoundingClientRect().width - canvas.getBoundingClientRect().width;
    const largura = document.documentElement.clientWidth - aoLado;
    const alturaPagina = document.body.getBoundingClientRect().height;
    const alturaTabuleiro = canvas.getBoundingClientRect().height;
    const resto = alturaPagina - alturaTabuleiro;
    let lado = Math.min(largura - 32, window.innerHeight - resto - FOLGA);
    // Celular em pé: a largura manda. O tabuleiro ocupa a tela de lado a
    // lado (até onde a altura da janela deixar) e os botões ficam embaixo,
    // rolando a página, em vez de o tabuleiro encolher para caber tudo.
    if (window.matchMedia("(max-width: 560px)").matches) {
        const topo = canvas.getBoundingClientRect().top + window.scrollY;
        lado = Math.max(lado, Math.min(largura - 16, window.innerHeight - topo - FOLGA));
    }
    // Fica entre o mínimo e o máximo.
    return Math.min(LADO_MAXIMO, Math.max(LADO_MINIMO, lado));
}

// Calcula o tamanho do tabuleiro para caber na janela e ajusta o canvas.
// A ampliação é um número inteiro de pixels FÍSICOS da tela por pixel
// de arte: assim todos os pixels ficam do mesmo tamanho, mesmo em telas
// com escala de 125% ou 150% e no celular. Para não desperdiçar espaço
// com esse arredondamento, testa vários tamanhos de casa e fica com o
// que deixa o tabuleiro maior.
export function ajustarTamanho() {
    // Quantos pixels físicos cabem em 1 pixel da página (2 ou mais em
    // celulares, 1,25 em muitos notebooks).
    const escalaTela = window.devicePixelRatio || 1;
    const disponivel = Math.floor(ladoDisponivel() * escalaTela);

    const [casaMenor, casaMaior] = casasPossiveis(app.jogo.tamanho);
    let melhorLado = 0;
    for (let casa = casaMenor; casa <= casaMaior; casa++) {
        const ladoArte = 2 * MOLDURA + casa * (app.jogo.tamanho + 1);
        const ampliacao = Math.max(1, Math.floor(disponivel / ladoArte));
        // Com o mesmo tamanho final, prefere a casa maior (mais detalhe).
        if (ladoArte * ampliacao >= melhorLado) {
            melhorLado = ladoArte * ampliacao;
            CASA = casa;
            LADO_ARTE = ladoArte;
            AMPLIACAO = ampliacao;
        }
    }
    // Tabuleiro de outro tamanho: o ponto sob o mouse não vale mais.
    if (TAMANHO_DESENHADO !== app.jogo.tamanho) {
        pontoMouse = null;
    }
    TAMANHO_DESENHADO = app.jogo.tamanho;

    // Mudar o tamanho de um canvas apaga o desenho dele: só muda quando
    // o tamanho for outro de verdade.
    if (arte.width !== LADO_ARTE) {
        arte.width = arte.height = LADO_ARTE;
    }
    if (canvas.width !== LADO_ARTE * AMPLIACAO) {
        canvas.width = canvas.height = LADO_ARTE * AMPLIACAO;
    }
    canvas.style.width = canvas.style.height = (canvas.width / escalaTela) + "px";
    // O Mestre do canto se posiciona ao lado do tabuleiro (css/estilo.css).
    document.documentElement.style.setProperty("--lado-tabuleiro", canvas.style.width);
    // Os personagens dos jogadores começam na altura do topo do tabuleiro.
    document.documentElement.style.setProperty("--topo-tabuleiro", `${canvas.getBoundingClientRect().top + window.scrollY}px`);
}

// Se os textos mudaram de tamanho (por exemplo, a explicação da
// contagem aparece) e a página passou da altura da janela, ou se
// sobrou espaço, ajusta o tabuleiro de novo.
export function reencaixarTabuleiro() {
    const ladoAntes = canvas.width;
    const casaAntes = CASA;
    ajustarTamanho();
    if (canvas.width !== ladoAntes || CASA !== casaAntes) {
        desenhar();
    }
}
