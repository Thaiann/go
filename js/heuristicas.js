// @ts-check
// =====================================================================
// heuristicas.js - Conhecimento de Go para o adversário computador.
// O MCTS (js/busca.js) joga milhares de partidas rápidas ("playouts")
// até o fim; partidas totalmente ao acaso dão avaliações ruins, então
// cada lance do playout segue estas regras simples, na ordem:
//   1. atari perto do último lance: capturar o grupo em atari ou salvar
//      o próprio (fugir para 2+ liberdades, ou capturar quem o ameaça);
//   2. padrões 3x3 em volta do último lance (hane, corte, borda: os
//      padrões do programa MoGo, Gelly e outros, 2006);
//   3. lance ao acaso, mas nunca tapando o próprio olho verdadeiro (senão
//      os grupos vivos se matariam sozinhos) e, em 90% das vezes, sem se
//      pôr em atari com um grupo de 2 ou mais pedras (os 10% deixam matar
//      por dentro, o "nakade").
// As mesmas regras dão as "notas de partida" (priors) dos lances da
// árvore do MCTS. Tudo puro e sem tela: roda num Worker (etapa 18b).
// Nada aqui cria objetos por lance: os arrays são reaproveitados.
// =====================================================================

import { BORDA, PASSE } from "./motor.js";
import { BRANCO, PRETO, VAZIO } from "./regras.js";

/** @typedef {import("./motor.js").Motor} Motor */
/** @typedef {import("./regras.js").Cor} Cor */

/**
 * Sorteador com semente (mulberry32): mesma semente, mesmos números.
 * A busca usa sempre um sorteador assim, para os testes se repetirem.
 * @param {number} semente
 * @returns {() => number} Um número em [0, 1) por chamada.
 */
export function criarSorteio(semente) {
    let estado = semente >>> 0;
    return () => {
        estado = (estado + 0x6d2b79f5) >>> 0;
        let t = estado;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---------------------------------------------------------------------
// Padrões 3x3
// ---------------------------------------------------------------------

/**
 * Os padrões, de cima para baixo, 3 letras por linha; o centro é o lance.
 * X e O são as duas cores (o padrão vale também com as cores trocadas),
 * "." vazio, "#" fora do tabuleiro, "x" = não X (vazio, O ou fora),
 * "o" = não O, "?" = qualquer coisa. Valem também girados e espelhados.
 */
export const PADROES_3X3 = Object.freeze([
    // hane que cerca
    "XOX" + "..." + "???",
    // hane sem corte
    "XO." + "..." + "?.?",
    // magari (dobrar)
    "XO?" + "X.." + "x.?",
    // hane que empurra
    "XOO" + "..." + "?.?",
    // encostar na diagonal (katatsuke)
    ".O." + "X.." + "...",
    // corte sem proteção
    "XO?" + "O.o" + "?o?",
    // corte espiado
    "XO?" + "O.X" + "???",
    // corte do meio (de)
    "?X?" + "O.O" + "ooo",
    // corte em keima
    "OX?" + "o.O" + "???",
    // borda: perseguir
    "X.?" + "O.?" + "###",
    // borda: bloquear o corte
    "OX?" + "X.O" + "###",
    // borda: bloquear a ligação
    "?X?" + "x.O" + "###",
    // borda: descer (sagari)
    "?XO" + "x.x" + "###",
    // borda: cortar
    "?OX" + "X.O" + "###",
]);

/** O que cada letra do padrão aceita na casa (VAZIO, PRETO, BRANCO, BORDA). */
const ACEITA = /** @type {Record<string, number[]>} */ ({
    ".": [VAZIO],
    X: [PRETO],
    O: [BRANCO],
    "#": [BORDA],
    x: [VAZIO, BRANCO, BORDA],
    o: [VAZIO, PRETO, BORDA],
    "?": [VAZIO, PRETO, BRANCO, BORDA],
});

/** Troca as cores de um padrão (X com O, x com o). */
const TROCA_DE_COR = /** @type {Record<string, string>} */ ({ X: "O", O: "X", x: "o", o: "x" });

/**
 * As 8 posições em volta do centro, na ordem dos bits do código:
 * noroeste, norte, nordeste, oeste, leste, sudoeste, sul, sudeste
 * (índices 0-8 da grade 3x3, sem o centro 4).
 */
const EM_VOLTA = [0, 1, 2, 3, 5, 6, 7, 8];

/**
 * As 8 simetrias do quadrado (4 giros, com e sem espelho) de um padrão.
 * @param {string} padrao 9 letras.
 * @returns {string[]}
 */
function simetrias(padrao) {
    /** @param {string} p */
    const girar = p => [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => p[i]).join("");
    /** @param {string} p */
    const espelhar = p => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => p[i]).join("");
    const todas = [];
    let atual = padrao;
    for (let giro = 0; giro < 4; giro++) {
        todas.push(atual, espelhar(atual));
        atual = girar(atual);
    }
    return todas;
}

/**
 * Monta a tabela dos padrões: um byte para cada um dos 4^8 jeitos de
 * preencher as 8 casas em volta (2 bits por casa), 1 = combina com algum
 * padrão. Feita uma vez, ao carregar o módulo (65.536 bytes).
 * @param {readonly string[]} padroes
 * @returns {Uint8Array}
 */
export function montarTabelaDePadroes(padroes) {
    const tabela = new Uint8Array(1 << 16);
    for (const padrao of padroes) {
        const comCoresTrocadas = [...padrao].map(letra => TROCA_DE_COR[letra] ?? letra).join("");
        for (const forma of [...simetrias(padrao), ...simetrias(comCoresTrocadas)]) {
            // Espalha os curingas: cada combinação aceita vira um código.
            /** @type {number[]} */
            let codigos = [0];
            EM_VOLTA.forEach((indice, bit) => {
                const aceitas = ACEITA[forma[indice]];
                codigos = codigos.flatMap(codigo => aceitas.map(casa => codigo | (casa << (2 * bit))));
            });
            for (const codigo of codigos) {
                tabela[codigo] = 1;
            }
        }
    }
    return tabela;
}

const TABELA_DE_PADROES = montarTabelaDePadroes(PADROES_3X3);

/**
 * O código das 8 casas em volta do ponto (2 bits por casa, na ordem de
 * EM_VOLTA). O motor tem borda de 1 casa, então as diagonais de um ponto
 * da beira caem na borda e nunca fora do array.
 * @param {Motor} motor
 * @param {number} ponto
 */
export function codigo3x3(motor, ponto) {
    const l = motor.largura;
    return motor.cor(ponto - l - 1)
        | (motor.cor(ponto - l) << 2)
        | (motor.cor(ponto - l + 1) << 4)
        | (motor.cor(ponto - 1) << 6)
        | (motor.cor(ponto + 1) << 8)
        | (motor.cor(ponto + l - 1) << 10)
        | (motor.cor(ponto + l) << 12)
        | (motor.cor(ponto + l + 1) << 14);
}

/**
 * Diz se o ponto vazio combina com algum padrão 3x3 (para qualquer cor).
 * @param {Motor} motor
 * @param {number} ponto
 */
export function combinaComPadrao(motor, ponto) {
    return motor.cor(ponto) === VAZIO && TABELA_DE_PADROES[codigo3x3(motor, ponto)] === 1;
}

// ---------------------------------------------------------------------
// Olhos e auto-atari
// ---------------------------------------------------------------------

/**
 * Olho verdadeiro (aproximado, como nos programas de MCTS): os 4 vizinhos
 * são da cor (ou a borda) e as diagonais não estragam o olho. No meio do
 * tabuleiro, 2 diagonais do adversário fazem o olho falso; na beira e no
 * canto (alguma diagonal fora do tabuleiro), basta 1.
 * @param {Motor} motor
 * @param {number} ponto
 * @param {Cor} cor
 */
export function ehOlhoVerdadeiro(motor, ponto, cor) {
    if (!motor.ehOlhoDe(ponto, cor)) {
        return false;
    }
    const l = motor.largura;
    const adversario = cor === PRETO ? BRANCO : PRETO;
    let ruins = 0;
    let naBeira = false;
    // As 4 diagonais, uma a uma (sem criar array: roda a cada casa de cada lance).
    for (let k = 0; k < 4; k++) {
        const casa = motor.cor(ponto + (k < 2 ? -l : l) + (k % 2 === 0 ? -1 : 1));
        if (casa === BORDA) {
            naBeira = true;
        } else if (casa === adversario) {
            ruins++;
        }
    }
    return ruins < (naBeira ? 1 : 2);
}

/** Arrays de trabalho (um módulo por Worker, então não há disputa). */
let liberdades = new Int32Array(4);
let pedras = new Int32Array(0);
let candidatos = new Int32Array(0);
const raizesVistas = new Int32Array(5);
/** Deslocamentos para as 8 casas em volta (dependem da largura). */
const EM_VOLTA_8 = new Int32Array(8);
let larguraDoEmVolta = 0;

/**
 * Garante os arrays de trabalho do tamanho do motor.
 * @param {Motor} motor
 */
function prepararArrays(motor) {
    if (pedras.length < motor.total) {
        pedras = new Int32Array(motor.total);
        candidatos = new Int32Array(4 * motor.total);
    }
    const l = motor.largura;
    if (larguraDoEmVolta !== l) {
        EM_VOLTA_8.set([-l - 1, -l, -l + 1, -1, 1, l - 1, l, l + 1]);
        larguraDoEmVolta = l;
    }
}

/**
 * Joga no ponto, mas desfaz e devolve false se o lance for proibido ou
 * deixar em atari (sem capturar nada) um grupo próprio com pelo menos
 * `tamanhoMinimo` pedras. Um lance só, sem jogar duas vezes.
 * @param {Motor} motor
 * @param {number} ponto
 * @param {number} tamanhoMinimo
 */
function jogarSemAutoAtari(motor, ponto, tamanhoMinimo) {
    const cor = motor.vez;
    const capturasAntes = motor.capturas[cor];
    if (!motor.jogar(ponto)) {
        return false;
    }
    if (motor.capturas[cor] === capturasAntes
        && motor.tamanhoDoGrupo(ponto) >= tamanhoMinimo
        && motor.liberdadesEm(ponto, liberdades, 2) < 2) {
        motor.desfazer();
        return false;
    }
    return true;
}

/**
 * Diz se jogar no ponto deixa o próprio grupo em atari (1 liberdade) sem
 * capturar nada. Joga e desfaz. Lance proibido também conta como ruim.
 * @param {Motor} motor
 * @param {number} ponto
 * @param {number} [tamanhoMinimo] Só conta grupos com pelo menos tantas
 *     pedras (o playout aceita sacrificar 1 pedra, como no "atire dentro").
 */
export function ehAutoAtari(motor, ponto, tamanhoMinimo = 1) {
    if (motor.cor(ponto) !== VAZIO || !jogarSemAutoAtari(motor, ponto, tamanhoMinimo)) {
        return true;
    }
    motor.desfazer();
    return false;
}

// ---------------------------------------------------------------------
// Atari: capturar e salvar
// ---------------------------------------------------------------------

/**
 * Lances de atari para a cor da vez, olhando os grupos encostados no
 * ponto (a pedra dele e os 4 vizinhos; normalmente o último lance):
 * - grupo do adversário em atari: capturar na última liberdade;
 * - grupo próprio em atari: capturar um grupo adversário em atari
 *   encostado nele, ou fugir pela liberdade se a fuga der 2+ liberdades.
 * Os lances vão para `saida` (pode repetir ponto).
 * @param {Motor} motor
 * @param {number} ponto
 * @param {Int32Array} saida
 * @returns {number} Quantos lances foram escritos.
 */
export function lancesDeAtari(motor, ponto, saida) {
    prepararArrays(motor);
    const cor = motor.vez;
    let quantos = 0;
    let raizes = 0;
    const direcoes = motor.direcoes;
    // Os 4 vizinhos (k = 0 a 3) e a casa do próprio ponto (k = 4).
    for (let k = 0; k < 5; k++) {
        const casa = k === 4 ? ponto : ponto + direcoes[k];
        const dono = motor.cor(casa);
        if (dono !== PRETO && dono !== BRANCO) {
            continue;
        }
        const raiz = motor.raizDe(casa);
        let jaVisto = false;
        for (let r = 0; r < raizes; r++) {
            jaVisto ||= raizesVistas[r] === raiz;
        }
        if (jaVisto) {
            continue;
        }
        raizesVistas[raizes++] = raiz;
        if (motor.liberdadesEm(casa, liberdades, 2) !== 1) {
            continue;
        }
        const ultima = liberdades[0];
        if (dono !== cor) {
            saida[quantos++] = ultima;
        } else {
            quantos = salvarGrupo(motor, casa, ultima, saida, quantos);
        }
    }
    return quantos;
}

/**
 * Lances que salvam o grupo próprio em atari: capturar um vizinho
 * adversário em atari, ou fugir pela liberdade (se der 2+ liberdades).
 * @param {Motor} motor
 * @param {number} pedra Uma pedra do grupo.
 * @param {number} ultima A liberdade que sobrou.
 * @param {Int32Array} saida
 * @param {number} quantos Quantos já estão em `saida`.
 * @returns {number} O novo total em `saida`.
 */
function salvarGrupo(motor, pedra, ultima, saida, quantos) {
    const cor = motor.cor(pedra);
    const adversario = cor === PRETO ? BRANCO : PRETO;
    const tamanho = motor.pedrasEm(pedra, pedras);
    for (let i = 0; i < tamanho; i++) {
        for (const direcao of motor.direcoes) {
            const vizinho = pedras[i] + direcao;
            if (motor.cor(vizinho) === adversario && motor.liberdadesEm(vizinho, liberdades, 2) === 1) {
                saida[quantos++] = liberdades[0];
            }
        }
    }
    // Fugir: só vale se a pedra nova deixar o grupo com 2+ liberdades.
    if (motor.jogar(ultima)) {
        const livre = motor.liberdadesEm(ultima, liberdades, 2) >= 2;
        motor.desfazer();
        if (livre) {
            saida[quantos++] = ultima;
        }
    }
    return quantos;
}

// ---------------------------------------------------------------------
// O lance de cada vez no playout
// ---------------------------------------------------------------------

/** Chance de olhar o atari antes do resto (o resto do tempo, pula). */
const CHANCE_ATARI = 0.9;
/** Chance de olhar os padrões 3x3. */
const CHANCE_PADRAO = 0.95;
/** Casas sorteadas antes de listar todas as vazias, no lance ao acaso. */
const TENTATIVAS_AO_ACASO = 10;
/**
 * Chance de recusar um auto-atari de 2+ pedras no playout. Não é 100%:
 * matar por dentro (nakade) às vezes pede pôr 2 pedras em atari de
 * propósito; sem isso, os playouts viram um falso seki e o grupo morto
 * "vive" (etapa 18a; o michi e o Pachi usam o mesmo 90%).
 */
const CHANCE_RECUSAR_AUTO_ATARI = 0.9;

/**
 * Tenta jogar um dos lances da lista, em ordem sorteada, pulando os que
 * não servem. Devolve o ponto jogado, ou 0 se nenhum serviu.
 * @param {Motor} motor
 * @param {Int32Array} lista
 * @param {number} quantos
 * @param {() => number} sortear
 * @param {boolean} conferirAutoAtari
 */
function jogarUmDaLista(motor, lista, quantos, sortear, conferirAutoAtari) {
    while (quantos > 0) {
        const escolhido = Math.floor(sortear() * quantos);
        const ponto = lista[escolhido];
        lista[escolhido] = lista[--quantos];
        if (motor.cor(ponto) === VAZIO && jogarSemAutoAtari(motor, ponto, conferirAutoAtari && sortear() < CHANCE_RECUSAR_AUTO_ATARI ? 2 : Infinity)) {
            return ponto;
        }
    }
    return 0;
}

/**
 * Faz um lance do playout para a cor da vez, com as regras do topo do
 * arquivo. Se não houver lance que sirva, passa.
 * @param {Motor} motor
 * @param {() => number} sortear
 * @returns {number} O ponto jogado, ou PASSE.
 */
export function lanceDoPlayout(motor, sortear) {
    prepararArrays(motor);
    const cor = motor.vez;
    const ultimo = motor.ultimo;
    if (ultimo > 0) {
        // 1. Atari em volta do último lance.
        if (sortear() < CHANCE_ATARI) {
            const quantos = lancesDeAtari(motor, ultimo, candidatos);
            const jogado = jogarUmDaLista(motor, candidatos, quantos, sortear, false);
            if (jogado) {
                return jogado;
            }
        }
        // 2. Padrões 3x3 nas 8 casas em volta do último lance.
        if (sortear() < CHANCE_PADRAO) {
            let quantos = 0;
            for (let k = 0; k < 8; k++) {
                const ponto = ultimo + EM_VOLTA_8[k];
                if (combinaComPadrao(motor, ponto) && !ehOlhoVerdadeiro(motor, ponto, cor)) {
                    candidatos[quantos++] = ponto;
                }
            }
            const jogado = jogarUmDaLista(motor, candidatos, quantos, sortear, true);
            if (jogado) {
                return jogado;
            }
        }
    }
    // 3. Ao acaso, com a mesma chance para cada casa vazia (etapa 18a: o
    //    jeito antigo, "começa num índice sorteado e anda até a 1ª casa
    //    vazia", favorecia o canto (0,0) e a casa logo depois de cada
    //    fileira ocupada, e a busca abria na 2ª linha). Primeiro algumas
    //    casas sorteadas do tabuleiro (rápido enquanto há muitas vazias);
    //    se nenhuma servir, sorteia entre todas as vazias que sobraram.
    const tamanho = motor.tamanho;
    for (let tentativa = 0; tentativa < TENTATIVAS_AO_ACASO; tentativa++) {
        const ponto = motor.ponto(Math.floor(sortear() * tamanho), Math.floor(sortear() * tamanho));
        if (motor.cor(ponto) === VAZIO && !ehOlhoVerdadeiro(motor, ponto, cor) && jogarSemAutoAtari(motor, ponto, sortear() < CHANCE_RECUSAR_AUTO_ATARI ? 2 : Infinity)) {
            return ponto;
        }
    }
    let quantos = 0;
    for (let ponto = 0; ponto < motor.total; ponto++) {
        if (motor.cor(ponto) === VAZIO && !ehOlhoVerdadeiro(motor, ponto, cor)) {
            candidatos[quantos++] = ponto;
        }
    }
    const jogado = jogarUmDaLista(motor, candidatos, quantos, sortear, true);
    if (jogado) {
        return jogado;
    }
    motor.passar();
    return PASSE;
}
