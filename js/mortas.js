// @ts-check
// =====================================================================
// mortas.js - Estimativa das pedras mortas de uma posição, pelos
// playouts: joga a partida até o fim muitas vezes e vê de quem fica cada
// ponto. Um grupo cujos pontos quase sempre acabam com o adversário está
// morto. Metade das partidas começa com cada cor, então um grupo que só
// morre se o adversário jogar primeiro NÃO conta como morto.
// É um palpite estatístico, não uma prova (a prova de vida é o Benson de
// regras.js). A busca (js/busca.js) usa na contagem depois de dois passes
// e para saber se passar já ganha.
// Na contagem da partida, o Worker manda a lista à tela (chavesMortas).
// Puro e sem tela; o motor volta como estava.
// =====================================================================

import { criarSorteio, lanceDoPlayout } from "./heuristicas.js";
import { BRANCO, PRETO, VAZIO, chaveDe, vidaGarantida } from "./regras.js";

/** @typedef {import("./motor.js").Motor} Motor */
/** @typedef {import("./regras.js").Cor} Cor */

/** Partidas jogadas até o fim em cada estimativa. */
export const PLAYOUTS_DA_ESTIMATIVA = 128;

/** Um grupo está morto se os pontos dele ficam com o adversário nesta fração das partidas. */
export const FRACAO_MORTA = 0.8;

/**
 * Na contagem prudente (a de quem pensa em passar), o grupo próprio já conta
 * como morto a partir desta fração: contar com uma pedra duvidosa daria a
 * partida por ganha sem ela estar. (Grupos vivos e seki fechado ficam abaixo de
 * 0,25; seki em posição aberta pode passar disso, e aí a busca decide.)
 */
export const FRACAO_DUVIDOSA = 0.3;

/** Em `passarGanha`, o ponto só é nosso se ficar conosco nesta fração das partidas. */
const FRACAO_GARANTIDA = 0.7;

/**
 * A semente é fixa de propósito: na mesma posição, todos os Workers do
 * adversário chegam à mesma estimativa.
 */
const SEMENTE = 20261221;

/**
 * @typedef {object} Estimativa Um valor por ponto do motor, de 0 a 1.
 * @property {Float64Array} doPreto Fração das partidas em que o ponto acaba com o preto.
 * @property {Float64Array} doBranco O mesmo para o branco.
 * @property {number} playouts Quantas partidas foram jogadas (menos que o pedido, se o tempo acabou).
 * @property {Float64Array} risco Nas pedras: a fração (média do grupo) em que os pontos acabam com o adversário.
 */

/**
 * Joga as partidas rápidas e mede de quem fica cada ponto.
 * @param {Motor} motor Volta como estava.
 * @param {number} [maximo]
 * @param {() => boolean} [podeContinuar] Conferido a cada 16 partidas (as 16 primeiras saem sempre).
 * @returns {Estimativa}
 */
export function estimarPosicao(motor, maximo = PLAYOUTS_DA_ESTIMATIVA, podeContinuar = () => true) {
    const { total, vez, passesSeguidos, lances: inicio } = motor;
    const doPreto = new Float64Array(total);
    const doBranco = new Float64Array(total);
    const limite = 3 * motor.tamanho * motor.tamanho;
    const sortear = criarSorteio(SEMENTE);

    let playouts = 0;
    while (playouts < maximo && (playouts === 0 || playouts % 16 !== 0 || podeContinuar())) {
        // Os passes de antes não contam: a partida rápida começa do zero.
        motor.vez = playouts % 2 === 0 ? PRETO : BRANCO;
        motor.passesSeguidos = 0;
        while (!motor.fim && motor.lances - inicio < limite) {
            lanceDoPlayout(motor, sortear);
        }
        for (let ponto = 0; ponto < total; ponto++) {
            const casa = motor.cor(ponto);
            if (casa === PRETO || (casa === VAZIO && motor.ehOlhoDe(ponto, PRETO))) {
                doPreto[ponto]++;
            } else if (casa === BRANCO || (casa === VAZIO && motor.ehOlhoDe(ponto, BRANCO))) {
                doBranco[ponto]++;
            }
        }
        while (motor.lances > inicio) {
            motor.desfazer();
        }
        playouts++;
    }
    motor.vez = vez;
    motor.passesSeguidos = passesSeguidos;
    // Das contas para as frações.
    for (let ponto = 0; ponto < total; ponto++) {
        doPreto[ponto] /= playouts;
        doBranco[ponto] /= playouts;
    }

    // O grupo vive ou morre inteiro: vale a média dos pontos dele.
    const risco = new Float64Array(total);
    const pedras = new Int32Array(total);
    const visto = new Uint8Array(total);
    for (let ponto = 0; ponto < total; ponto++) {
        const cor = motor.cor(ponto);
        if ((cor !== PRETO && cor !== BRANCO) || visto[ponto]) {
            continue;
        }
        const doAdversario = cor === PRETO ? doBranco : doPreto;
        const quantas = motor.pedrasEm(ponto, pedras);
        let soma = 0;
        for (let i = 0; i < quantas; i++) {
            visto[pedras[i]] = 1;
            soma += doAdversario[pedras[i]];
        }
        for (let i = 0; i < quantas; i++) {
            risco[pedras[i]] = soma / quantas;
        }
    }
    return { doPreto, doBranco, playouts, risco };
}

/**
 * As pedras provavelmente mortas da posição atual do motor.
 * @param {Motor} motor Volta como estava.
 * @param {Cor} [prudente] Contagem prudente para esta cor: os grupos
 *     duvidosos dela também contam como mortos (FRACAO_DUVIDOSA).
 * @param {Estimativa} [estimativa] Se já foi feita para esta posição.
 * @returns {Uint8Array} Para cada ponto do motor, a cor da pedra morta, ou 0.
 */
export function pedrasMortas(motor, prudente, { risco } = estimarPosicao(motor)) {
    const mortas = new Uint8Array(motor.total);
    for (let ponto = 0; ponto < motor.total; ponto++) {
        const cor = motor.cor(ponto);
        if ((cor === PRETO || cor === BRANCO) && risco[ponto] >= (cor === prudente ? FRACAO_DUVIDOSA : FRACAO_MORTA)) {
            mortas[ponto] = cor;
        }
    }
    return mortas;
}

/**
 * As pedras mortas para marcar na contagem, no formato de `jogo.mortas`.
 * Grupo com vida garantida (Benson) nunca entra: a tela também o recusa.
 * @param {Motor} motor Volta como estava.
 * @returns {string[]} "linha,coluna" de cada pedra.
 */
export function chavesMortas(motor) {
    const { tamanho } = motor;
    const mortas = pedrasMortas(motor);
    const indices = Array.from({ length: tamanho }, (_, i) => i);
    const tabuleiro = indices.map(linha => indices.map(coluna => /** @type {import("./regras.js").Casa} */ (motor.cor(motor.ponto(linha, coluna)))));
    const vivas = { ...vidaGarantida({ tamanho, tabuleiro }, PRETO), ...vidaGarantida({ tamanho, tabuleiro }, BRANCO) };
    return indices.flatMap(linha => indices
        .filter(coluna => mortas[motor.ponto(linha, coluna)] !== 0)
        .map(coluna => chaveDe(linha, coluna))
        .filter(chave => !vivas[chave]));
}

/**
 * Diz se a partida parece ganha para a cor como está. É só a primeira peneira
 * antes de passar: um grupo com o ponto vital aberto pode escapar daqui, e a
 * busca confere com o adversário jogando primeiro (js/busca.js). Precisa ganhar em duas contas: a contagem sem as pedras
 * mortas (prudente) e a posse dos pontos nos playouts, em que todo ponto
 * ainda disputado conta para o adversário.
 * @param {Motor} motor
 * @param {Cor} cor
 * @param {number} komi
 * @param {Estimativa} estimativa Da posição atual.
 */
export function passarGanha(motor, cor, komi, estimativa) {
    const saldo = motor.saldoDeArea(pedrasMortas(motor, cor, estimativa)) - komi;
    if ((saldo > 0 ? PRETO : BRANCO) !== cor) {
        return false;
    }
    const posse = cor === PRETO ? estimativa.doPreto : estimativa.doBranco;
    let nossos = 0;
    for (const fracao of posse) {
        nossos += fracao >= FRACAO_GARANTIDA ? 1 : 0;
    }
    const deles = motor.tamanho * motor.tamanho - nossos;
    // O empate (só com komi inteiro) é do branco, como na busca.
    return cor === PRETO ? nossos - deles > komi : deles - nossos <= komi;
}
