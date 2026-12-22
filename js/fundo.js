// @ts-check
// =====================================================================
// fundo.js - Fundo das páginas: uma paisagem chinesa em pixel art, no
// estilo das pinturas a tinta (montanhas na névoa), ao anoitecer para
// os textos claros continuarem fáceis de ler. Tudo desenhado por código,
// sem imagens de fora.
//
// O que tem na paisagem:
//  - céu em faixas com pontilhado (dithering), lua com halo
//  - três camadas de montanhas pontudas que somem na névoa
//  - lago embaixo, com barquinho e o reflexo da lua tremendo
//  - rocha com pinheiro no canto de baixo à esquerda
//  - galho de ameixeira com flores vermelhas no canto de cima à direita
//  - galhos de chorão com folhas verdes balançando, em cima à esquerda
//  - névoa andando devagar, pétalas caindo com o vento e, de vez em
//    quando, um casal de garças atravessando o céu
//
// Duas partes:
//  1. Lógica pura (sorteio com semente, perfil das montanhas, vento e
//     movimento das pétalas), testada no testes.html.
//  2. Desenho e animação num canvas fixo atrás da página. Para quem
//     prefere menos movimento (prefers-reduced-motion), fica parado.
// Uma página sem fundo usa <body data-sem-fundo>.
// =====================================================================

import { contexto2d, pincel } from "./pixelart.js";
import { aCada, depoisDe } from "./relogio.js";

/** @typedef {import("./pixelart.js").Pintar} Pintar */
/** @typedef {import("./relogio.js").Cancelar} Cancelar */
/** @typedef {() => number} Sortear Devolve um número de 0 a 1. */
/** @typedef {[x: number, y: number]} PontoXY */
/** @typedef {(x: number, y: number, hex: string) => void} PintarPixel */

/**
 * Uma pétala caindo.
 * @typedef {object} Petala
 * @property {number} x
 * @property {number} y
 * @property {number} queda Pixels por segundo para baixo.
 * @property {number} fase Onde está no balanço.
 * @property {number} giro Velocidade do balanço.
 * @property {number} cor Qual tom de vermelho (índice de COR_FUNDO.flores).
 */

/**
 * Como é uma camada de montanhas (veja perfilDasMontanhas).
 * @typedef {object} FormaDasMontanhas
 * @property {number} base Linha do pé das montanhas.
 * @property {number} altura Altura máxima dos picos.
 * @property {number} picos Quantos picos.
 * @property {number} [larguraDoPico] Largura de cada pico (fração da tela).
 * @property {number} [aspereza]
 */

// ---------------------------------------------------------------------
// 1. Lógica pura
// ---------------------------------------------------------------------

// Sorteio com semente (algoritmo mulberry32): a mesma semente dá sempre
// a mesma sequência, então a paisagem é sempre a mesma, em qualquer
// tamanho de janela. Devolve uma função que sorteia números de 0 a 1.
/**
 * @param {number} semente
 * @returns {Sortear}
 */
export function sorteador(semente) {
    let estado = semente >>> 0;
    return () => {
        estado = (estado + 0x6d2b79f5) >>> 0;
        let t = estado;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Ruído suave de uma dimensão ("deslocamento do ponto médio"): valores
// entre -1 e 1, um por coluna. "aspereza" perto de 1 deixa mais
// recortado; perto de 0, mais liso.
/**
 * @param {number} largura
 * @param {Sortear} sortear
 * @param {number} [aspereza]
 * @returns {number[]}
 */
export function ruidoDaLinha(largura, sortear, aspereza = 0.55) {
    let tamanho = 1;
    while (tamanho < largura) {
        tamanho *= 2;
    }
    const valores = new Float64Array(tamanho + 1);
    valores[0] = sortear() * 2 - 1;
    valores[tamanho] = sortear() * 2 - 1;
    for (let passo = tamanho, escala = 1; passo > 1; passo /= 2, escala *= aspereza) {
        for (let i = 0; i < tamanho; i += passo) {
            const meio = i + passo / 2;
            valores[meio] = (valores[i] + valores[i + passo]) / 2 + (sortear() * 2 - 1) * escala;
        }
    }
    const maior = Math.max(...valores.map(Math.abs)) || 1;
    return Array.from({ length: largura }, (_, x) => valores[x] / maior);
}

// Perfil de uma camada de montanhas: para cada coluna, a linha (y) do
// cume. As montanhas chinesas das pinturas são altas e pontudas: cada
// pico é um "chapéu" estreito, somado a um ruído pequeno.
//  base: linha do pé das montanhas; altura: altura máxima dos picos;
//  picos: quantos; largura: largura de cada pico (fração da tela).
/**
 * @param {number} largura
 * @param {Sortear} sortear
 * @param {FormaDasMontanhas} forma
 * @returns {number[]}
 */
export function perfilDasMontanhas(largura, sortear, { base, altura, picos, larguraDoPico = 0.09, aspereza = 0.55 }) {
    const listaDePicos = Array.from({ length: picos }, () => ({
        centro: (sortear() * 1.2 - 0.1) * largura,
        meiaLargura: Math.max(3, largura * larguraDoPico * (0.6 + sortear() * 0.8)),
        altura: altura * (0.45 + sortear() * 0.55)
    }));
    const ruido = ruidoDaLinha(largura, sortear, aspereza);
    return Array.from({ length: largura }, (_, x) => {
        let subida = 0;
        for (const { centro, meiaLargura, altura: alturaDoPico } of listaDePicos) {
            const perto = 1 - Math.abs(x - centro) / meiaLargura;
            if (perto > 0) {
                // Forma de sino: topo arredondado e encosta que abre embaixo,
                // como os picos das pinturas. Picos se juntam pelo mais alto,
                // como montanhas na frente umas das outras.
                subida = Math.max(subida, alturaDoPico * Math.sin(perto * Math.PI / 2) ** 2.4);
            }
        }
        const y = Math.round(base - subida - ruido[x] * altura * 0.1);
        return Math.min(base, Math.max(0, y));
    });
}

// Força do vento (de 0 a 1) num instante, em segundos: uma brisa que vai
// e volta, com rajadas de vez em quando.
/**
 * @param {number} segundos
 * @returns {number}
 */
export function ventoNoTempo(segundos) {
    const brisa = 0.35 + 0.25 * Math.sin(segundos * 0.23);
    const rajada = Math.max(0, Math.sin(segundos * 0.071) * Math.sin(segundos * 0.39)) * 0.6;
    return Math.min(1, Math.max(0, brisa + rajada));
}

// Uma pétala nova: posição, velocidade de queda, fase do balanço e cor.
// "origens" é a lista de pontos de onde podem cair (as flores);
// sem origem, cai do alto da tela.
/**
 * @param {Sortear} sortear
 * @param {number} largura
 * @param {number} altura
 * @param {PontoXY[]} [origens]
 * @returns {Petala}
 */
export function novaPetala(sortear, largura, altura, origens = []) {
    const daFlor = origens.length > 0 && sortear() < 0.7;
    const origem = daFlor ? origens[Math.floor(sortear() * origens.length)] : null;
    return {
        x: origem ? origem[0] : largura * (0.25 + sortear() * 0.85),
        y: origem ? origem[1] : -2 - sortear() * altura * 0.1,
        queda: 4 + sortear() * 5,            // pixels por segundo para baixo
        fase: sortear() * Math.PI * 2,       // onde está no balanço
        giro: 1.5 + sortear() * 2.5,         // velocidade do balanço
        cor: Math.floor(sortear() * 3)       // qual tom de vermelho
    };
}

// Move uma pétala por "dt" segundos com o vento dado (0 a 1): o vento
// leva para a esquerda, e a pétala balança enquanto cai. Devolve false
// quando ela já saiu da tela (para virar uma pétala nova).
/**
 * @param {Petala} petala
 * @param {number} dt
 * @param {number} vento
 * @param {number} largura
 * @param {number} altura
 * @returns {boolean}
 */
export function moverPetala(petala, dt, vento, largura, altura) {
    petala.fase += petala.giro * dt;
    petala.x += (-3 - vento * 20 + Math.sin(petala.fase) * 5) * dt;
    petala.y += (petala.queda + Math.cos(petala.fase * 0.8) * 2) * dt;
    return petala.x > -4 && petala.x < largura + 8 && petala.y < altura + 4;
}

// ---------------------------------------------------------------------
// 2. Desenho e animação
// ---------------------------------------------------------------------

// Cores da paisagem (tons da paleta do jogo, puxados para o azul da tinta).
export const COR_FUNDO = {
    ceu: ["#121a26", "#151f2d", "#192535", "#1d2b3d", "#223247", "#283a51"],
    halo: "#2c3e55",
    lua: "#ece4c8",
    luaSombra: "#cfc5a5",
    nevoa: "#33475e",
    nevoaClara: "#3e5470",
    montanhaLonge: "#2e425a",
    montanhaLongeSombra: "#283a50",
    montanhaMeio: "#22344a",
    montanhaMeioSombra: "#1a293c",
    montanhaPerto: "#17253a",
    montanhaPertoSombra: "#111c2b",
    tinta: "#0d1520",
    lago: ["#16222f", "#131d29", "#101823"],
    brilhoLago: "#27394e",
    reflexo: "#cfc5a5",
    reflexoFraco: "#5d6b7a",
    rocha: "#0f1722",
    rochaClara: "#1c2938",
    pinheiro: "#13231f",
    pinheiroClaro: "#1f3a32",
    galho: "#0b080e",
    galhoClaro: "#2b1e24",
    flores: ["#c8343a", "#ff5a4e", "#ffb3a6"],
    miolo: "#ffd23f",
    chorao: "#4a3b2e",
    folha: "#3f9a8a",
    folhaClara: "#6cc4b0",
    garca: "#ece8de",
    garcaPreta: "#0b080e",
    garcaCrista: "#d0303a",
    barco: "#0b080e"
};

// Matriz de Bayer 4x4: o pontilhado ordenado das artes de 8/16 bits,
// usado para misturar duas cores sem borrar.
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
/** @type {(x: number, y: number) => number} */
export const limiarBayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// Garça voando para a esquerda: asas para cima e para baixo. Cada letra
// é uma cor (b branco, k preto, r crista vermelha). "corpo" é a linha do
// corpo, para as duas poses ficarem na mesma altura.
/** @type {Readonly<Record<"cima" | "baixo", { corpo: number, linhas: string[] }>>} */
export const GARCA = {
    cima: { corpo: 2, linhas: ["....k...k..", ".....b.b...", "rkkbbbbbkkk"] },
    baixo: { corpo: 0, linhas: ["rkkbbbbbkkk", ".....b.b...", "....k...k.."] }
};

// Desenho de pixels num buffer (ImageData), bem mais rápido que um
// fillRect por pixel quando a paisagem inteira é desenhada.
/**
 * @param {number} largura
 * @param {number} altura
 * @returns {{ imagem: ImageData, pintar: PintarPixel, bloco: (x: number, y: number, l: number, a: number, hex: string) => void }}
 */
export function criarBuffer(largura, altura) {
    const imagem = new ImageData(largura, altura);
    const pixels = new Uint32Array(imagem.data.buffer);
    /** @type {Map<string, number>} */
    const cache = new Map();
    // "#rrggbb" → número no formato do buffer (ABGR em little-endian).
    /** @param {string} hex */
    const numero = hex => {
        let n = cache.get(hex);
        if (n === undefined) {
            const v = parseInt(hex.slice(1), 16);
            n = (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
            cache.set(hex, n);
        }
        return n;
    };
    /** @type {PintarPixel} */
    const pintar = (x, y, hex) => {
        if (x >= 0 && y >= 0 && x < largura && y < altura) {
            pixels[y * largura + x] = numero(hex);
        }
    };
    // Retângulo cheio.
    /** @type {(x: number, y: number, l: number, a: number, hex: string) => void} */
    const bloco = (x, y, l, a, hex) => {
        for (let j = y; j < y + a; j++) {
            for (let i = x; i < x + l; i++) {
                pintar(i, j, hex);
            }
        }
    };
    return { imagem, pintar, bloco };
}

// Linha grossa (pincel quadrado) entre dois pontos.
/**
 * @param {PintarPixel} pintar
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} grossura
 * @param {string} hex
 */
export function linhaGrossa(pintar, x0, y0, x1, y1, grossura, hex) {
    const passos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const metade = Math.floor(grossura / 2);
    for (let i = 0; i <= passos; i++) {
        const x = Math.round(x0 + (x1 - x0) * i / passos);
        const y = Math.round(y0 + (y1 - y0) * i / passos);
        for (let dy = -metade; dy < grossura - metade; dy++) {
            for (let dx = -metade; dx < grossura - metade; dx++) {
                pintar(x + dx, y + dy, hex);
            }
        }
    }
}

// Desenha a parte parada da paisagem num buffer e devolve também os
// pontos das flores (de onde caem as pétalas).
/**
 * @param {number} largura
 * @param {number} altura
 * @returns {{ imagem: ImageData, flores: PontoXY[], lua: { x: number, y: number, r: number }, topoDoLago: number }}
 */
export function desenharPaisagem(largura, altura) {
    const { imagem, pintar, bloco } = criarBuffer(largura, altura);
    const sortear = sorteador(20261218);
    const W = largura;
    const H = altura;

    // Céu: faixas misturadas com pontilhado até a linha das montanhas.
    const fimDoCeu = Math.round(H * 0.7);
    const { ceu } = COR_FUNDO;
    for (let y = 0; y < H; y++) {
        const t = Math.min(1, y / fimDoCeu) * (ceu.length - 1);
        const i = Math.min(ceu.length - 2, Math.floor(t));
        const f = t - i;
        for (let x = 0; x < W; x++) {
            pintar(x, y, f > limiarBayer(x, y) ? ceu[i + 1] : ceu[i]);
        }
    }

    // Lua com halo, em cima à esquerda.
    const lua = { x: Math.round(W * 0.2), y: Math.round(H * 0.17), r: Math.max(4, Math.round(H * 0.05)) };
    for (let y = -lua.r * 2; y <= lua.r * 2; y++) {
        for (let x = -lua.r * 2; x <= lua.r * 2; x++) {
            const d = Math.hypot(x, y);
            if (d <= lua.r + 0.3) {
                const sombra = (x - lua.r * 0.3) ** 2 + (y + lua.r * 0.2) ** 2 < (lua.r * 0.35) ** 2 || (x + y > lua.r * 0.9 && d > lua.r * 0.6);
                pintar(lua.x + x, lua.y + y, sombra ? COR_FUNDO.luaSombra : COR_FUNDO.lua);
            } else if (d <= lua.r * 2 && (1 - (d - lua.r) / lua.r) * 0.7 > limiarBayer(lua.x + x, lua.y + y)) {
                pintar(lua.x + x, lua.y + y, COR_FUNDO.halo);
            }
        }
    }

    // Montanhas: do fundo para a frente. Cada camada tem a borda de cima
    // em tinta escura (menos na de longe) e vai sumindo na névoa embaixo.
    // O lado direito de cada pico (descendo) fica na sombra, como a
    // pincelada mais carregada de tinta.
    const camadas = [
        { base: 0.7, altura: 0.38, picos: 8, larguraDoPico: 0.07, cor: COR_FUNDO.montanhaLonge, sombra: COR_FUNDO.montanhaLongeSombra, borda: null, nevoa: 0.12 },
        { base: 0.79, altura: 0.32, picos: 7, larguraDoPico: 0.06, cor: COR_FUNDO.montanhaMeio, sombra: COR_FUNDO.montanhaMeioSombra, borda: COR_FUNDO.montanhaPerto, nevoa: 0.1 },
        { base: 0.87, altura: 0.22, picos: 6, larguraDoPico: 0.05, cor: COR_FUNDO.montanhaPerto, sombra: COR_FUNDO.montanhaPertoSombra, borda: COR_FUNDO.tinta, nevoa: 0.07 }
    ];
    for (const camada of camadas) {
        const base = Math.round(H * camada.base);
        const perfil = perfilDasMontanhas(W, sortear, {
            base, altura: H * camada.altura, picos: camada.picos, larguraDoPico: camada.larguraDoPico
        });
        const alturaDaNevoa = Math.max(3, Math.round(H * camada.nevoa));
        perfil.forEach((cume, x) => {
            const descendo = (perfil[x + 1] ?? cume) > cume || (perfil[x + 2] ?? cume) > cume + 1;
            for (let y = cume; y < base; y++) {
                // Embaixo, perto do pé, a montanha vira névoa aos poucos.
                const naNevoa = (y - (base - alturaDaNevoa)) / alturaDaNevoa;
                if (naNevoa > limiarBayer(x, y)) {
                    pintar(x, y, COR_FUNDO.nevoa);
                } else if (camada.borda && y - cume < 1) {
                    pintar(x, y, camada.borda);
                } else {
                    // A sombra vai clareando para baixo (pontilhado).
                    const naSombra = descendo && (1 - (y - cume) / (base - cume + 1)) * 1.3 > limiarBayer(x, y);
                    pintar(x, y, naSombra ? camada.sombra : camada.cor);
                }
            }
            // Rachaduras de tinta descendo dos picos (traço de pincel).
            if (camada.borda && x % 7 === 3 && base - cume > 6) {
                for (let y = cume + 2; y < cume + (base - cume) * 0.4; y++) {
                    if (limiarBayer(x, y) < 0.5) {
                        pintar(x, y, camada.borda);
                    }
                }
            }
        });
    }

    // Lago embaixo: faixas escuras com riscos de brilho.
    const topoDoLago = Math.round(H * 0.87);
    for (let y = topoDoLago; y < H; y++) {
        const i = Math.min(COR_FUNDO.lago.length - 1, Math.floor((y - topoDoLago) / ((H - topoDoLago) / COR_FUNDO.lago.length)));
        for (let x = 0; x < W; x++) {
            pintar(x, y, COR_FUNDO.lago[i]);
        }
    }
    for (let i = 0; i < W / 6; i++) {
        const x = Math.floor(sortear() * W);
        const y = topoDoLago + 1 + Math.floor(sortear() * (H - topoDoLago - 1));
        bloco(x, y, 2 + Math.floor(sortear() * 6), 1, COR_FUNDO.brilhoLago);
    }

    // Barquinho com pescador no lago.
    const barco = { x: Math.round(W * 0.64), y: topoDoLago + Math.round((H - topoDoLago) * 0.45) };
    bloco(barco.x, barco.y, 9, 1, COR_FUNDO.barco);
    bloco(barco.x + 1, barco.y + 1, 7, 1, COR_FUNDO.barco);
    bloco(barco.x + 4, barco.y - 3, 2, 3, COR_FUNDO.barco);
    bloco(barco.x + 3, barco.y - 4, 4, 1, COR_FUNDO.barco); // chapéu
    linhaGrossa(pintar, barco.x + 6, barco.y - 2, barco.x + 12, barco.y - 6, 1, COR_FUNDO.barco); // vara

    // Rocha com pinheiro, embaixo à esquerda.
    const larguraDaRocha = Math.round(W * 0.2);
    const ruidoDaRocha = ruidoDaLinha(larguraDaRocha, sortear, 0.6);
    for (let x = 0; x < larguraDaRocha; x++) {
        const subida = (1 - x / larguraDaRocha) ** 0.7 * H * 0.2;
        const topo = Math.round(H - subida - ruidoDaRocha[x] * H * 0.015);
        for (let y = topo; y < H; y++) {
            pintar(x, y, y - topo < 2 && x % 3 !== 0 ? COR_FUNDO.rochaClara : COR_FUNDO.rocha);
        }
    }
    const pe = { x: Math.round(W * 0.06), y: Math.round(H - H * 0.2 * 0.82 ** 0.7 * 0.95) };
    const copa = { x: Math.round(W * 0.13), y: Math.round(pe.y - H * 0.14) };
    linhaGrossa(pintar, pe.x, pe.y, pe.x + 3, pe.y - Math.round(H * 0.06), 3, COR_FUNDO.rocha);
    linhaGrossa(pintar, pe.x + 3, pe.y - Math.round(H * 0.06), copa.x, copa.y, 2, COR_FUNDO.rocha);
    // Copa em "andares" achatados, como nas pinturas.
    const andares = [[copa.x - 1, copa.y, 12, 3], [copa.x + 5, copa.y + 6, 10, 3], [copa.x - 9, copa.y + 4, 11, 3], [copa.x - 4, copa.y - 4, 8, 2]];
    for (const [cx, cy, raioX, raioY] of andares) {
        for (let y = -raioY; y <= raioY; y++) {
            for (let x = -raioX; x <= raioX; x++) {
                if ((x / raioX) ** 2 + (y / raioY) ** 2 <= 1) {
                    pintar(cx + x, cy + y, y < 0 && limiarBayer(cx + x, cy + y) < 0.5 ? COR_FUNDO.pinheiroClaro : COR_FUNDO.pinheiro);
                }
            }
        }
    }

    // Galho de ameixeira entrando pela direita, com flores vermelhas.
    /** @type {PontoXY[]} */
    const flores = [];
    /** @type {(x: number, y: number, angulo: number, comprimento: number, grossura: number, nivel: number) => void} */
    const galho = (x, y, angulo, comprimento, grossura, nivel) => {
        const x1 = x + Math.cos(angulo) * comprimento;
        const y1 = y + Math.sin(angulo) * comprimento;
        // Galhos de ameixeira são tortos: o meio sai um pouco da reta.
        const mx = (x + x1) / 2 + (sortear() - 0.5) * comprimento * 0.25;
        const my = (y + y1) / 2 + (sortear() - 0.5) * comprimento * 0.25;
        linhaGrossa(pintar, x, y, mx, my, grossura, COR_FUNDO.galho);
        linhaGrossa(pintar, mx, my, x1, y1, grossura, COR_FUNDO.galho);
        if (grossura > 1) {
            linhaGrossa(pintar, x, y - 1, mx, my - 1, 1, COR_FUNDO.galhoClaro);
        }
        if (nivel >= 2 || sortear() < 0.35) {
            flores.push([Math.round(x1), Math.round(y1)]);
        }
        if (sortear() < 0.5) {
            flores.push([Math.round(mx), Math.round(my) + 1]);
        }
        if (nivel < 4) {
            const filhos = nivel === 0 ? 3 : 2;
            for (let i = 0; i < filhos; i++) {
                const desvio = (i - (filhos - 1) / 2) * 0.7 + (sortear() - 0.5) * 0.5;
                galho(x1, y1, angulo + desvio, comprimento * (0.55 + sortear() * 0.2), Math.max(1, grossura - 1), nivel + 1);
            }
        }
    };
    galho(W + 2, Math.round(H * 0.1), Math.PI * 1.04, Math.max(18, W * 0.13), 4, 0);
    // Cada flor é um tufinho de 2x2 (às vezes 3 pixels) com um ponto mais
    // claro e, nas maiores, o miolo dourado.
    for (const [fx, fy] of flores) {
        const cor = COR_FUNDO.flores[Math.floor(sortear() * 2)];
        bloco(fx, fy, 2, 2, cor);
        pintar(fx + (sortear() < 0.5 ? 0 : 1), fy, COR_FUNDO.flores[2]);
        if (sortear() < 0.4) {
            pintar(fx - 1, fy + 1, cor);
            pintar(fx + 1, fy + 1, COR_FUNDO.miolo);
        }
    }

    return { imagem, flores, lua, topoDoLago };
}

// Faixa de névoa que se repete na horizontal (para andar sem emenda):
// pontos claros onde a "densidade" passa do pontilhado.
/**
 * @param {number} largura
 * @param {number} altura
 * @param {number} alturaDaFaixa
 * @param {Sortear} sortear
 * @returns {HTMLCanvasElement}
 */
export function desenharNevoa(largura, altura, alturaDaFaixa, sortear) {
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = alturaDaFaixa;
    const ctx = contexto2d(canvas);
    const fases = [sortear(), sortear(), sortear()].map(n => n * Math.PI * 2);
    for (let y = 0; y < alturaDaFaixa; y++) {
        // Mais densa no meio da faixa, sumindo em cima e embaixo.
        const meio = 1 - Math.abs(y / alturaDaFaixa * 2 - 1);
        for (let x = 0; x < largura; x++) {
            const onda = 0.5 + 0.25 * Math.sin(2 * Math.PI * 2 * x / largura + fases[0])
                + 0.15 * Math.sin(2 * Math.PI * 5 * x / largura + fases[1])
                + 0.1 * Math.sin(2 * Math.PI * 11 * x / largura + fases[2]);
            const densidade = onda * meio * 0.75;
            if (densidade > limiarBayer(x, y)) {
                ctx.fillStyle = densidade > 0.55 ? COR_FUNDO.nevoaClara : COR_FUNDO.nevoa;
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }
    return canvas;
}

// O fundo inteiro: cria o canvas, desenha e anima.
export function iniciarFundo() {
    if (document.body.hasAttribute("data-sem-fundo")) {
        return;
    }
    const canvas = document.createElement("canvas");
    canvas.id = "fundoPaisagem";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    const ctx = contexto2d(canvas);
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Monta a cena no tamanho da janela: cada pixel de arte vale um
    // número inteiro de pixels FÍSICOS (como o tabuleiro e o Mestre).
    const montar = () => {
        const escalaTela = window.devicePixelRatio || 1;
        const pixel = Math.max(2, Math.round(3 * escalaTela));
        // Aberta escondida, a janela pode medir 0 (e o canvas não aceita 0): a
        // cena certa vem no resize, quando ela aparece.
        const largura = Math.max(1, Math.ceil(window.innerWidth * escalaTela / pixel));
        const altura = Math.max(1, Math.ceil(window.innerHeight * escalaTela / pixel));
        canvas.width = largura;
        canvas.height = altura;
        canvas.style.width = `${largura * pixel / escalaTela}px`;
        canvas.style.height = `${altura * pixel / escalaTela}px`;

        const { imagem, flores, lua, topoDoLago } = desenharPaisagem(largura, altura);
        const base = document.createElement("canvas");
        base.width = largura;
        base.height = altura;
        contexto2d(base).putImageData(imagem, 0, 0);

        const sortear = sorteador(77);
        const faixas = [
            { y: Math.round(altura * 0.6), velocidade: 1.2, alturaDaFaixa: Math.max(6, Math.round(altura * 0.1)) },
            { y: Math.round(altura * 0.8), velocidade: 2.2, alturaDaFaixa: Math.max(5, Math.round(altura * 0.08)) }
        ].map(faixa => ({ ...faixa, desenho: desenharNevoa(largura, altura, faixa.alturaDaFaixa, sortear) }));

        // Galhos de chorão pendurados em cima à esquerda.
        const choroes = Array.from({ length: 7 }, (_, i) => ({
            x: Math.round(largura * (0.02 + i * 0.035 + sortear() * 0.02)),
            comprimento: Math.round(altura * (0.14 + sortear() * 0.22)),
            curva: (sortear() - 0.5) * 6,
            fase: sortear() * Math.PI * 2
        }));

        const quantas = Math.min(45, Math.max(12, Math.round(largura * altura / 2600)));
        const petalas = Array.from({ length: quantas }, () => {
            const petala = novaPetala(sortear, largura, altura, flores);
            // Começam espalhadas pela tela, não todas no galho.
            petala.x = sortear() * largura;
            petala.y = sortear() * altura;
            return petala;
        });
        return {
            largura, altura, base, flores, lua, topoDoLago, faixas, choroes, petalas, sortear,
            /** @type {{ inicio: number, y: number } | null} Garças voando agora. */
            garcas: null,
            proximasGarcas: 8
        };
    };

    // Estado da cena (refeito quando a janela muda de tamanho).
    let cena = montar();

    // Desenha um quadro no instante "t" (segundos), com "dt" desde o último.
    /** @type {(t: number, dt: number) => void} */
    const quadro = (t, dt) => {
        const { largura, altura, base, lua, topoDoLago, faixas, choroes, petalas, sortear, flores } = cena;
        const vento = ventoNoTempo(t);
        const pintar = pincel(ctx);
        ctx.drawImage(base, 0, 0);

        // Névoa andando devagar para a esquerda.
        for (const { y, velocidade, desenho } of faixas) {
            const deslocamento = Math.floor((t * velocidade * (0.6 + vento)) % largura);
            ctx.drawImage(desenho, -deslocamento, y);
            ctx.drawImage(desenho, largura - deslocamento, y);
        }

        // Reflexo da lua no lago: riscos que tremem.
        for (let y = topoDoLago + 1, i = 0; y < altura; y += 2, i++) {
            const meia = Math.max(1, Math.round((2 + Math.sin(t * 1.7 + i * 1.3) * 1.5) * (1 - i * 0.08)));
            const desvio = Math.round(Math.sin(t * 1.1 + i) * 1.5);
            pintar(lua.x - meia + desvio, y, meia * 2, 1, i < 3 ? COR_FUNDO.reflexo : COR_FUNDO.reflexoFraco);
        }

        // Garças: um casal atravessa o céu de vez em quando.
        if (cena.garcas === null && t > cena.proximasGarcas) {
            cena.garcas = { inicio: t, y: Math.round(altura * (0.22 + sortear() * 0.18)) };
        }
        const { garcas } = cena;
        if (garcas) {
            const x = largura + 12 - (t - garcas.inicio) * 9;
            if (x < -30) {
                cena.garcas = null;
                cena.proximasGarcas = t + 25 + sortear() * 25;
            } else {
                [[0, 0, 0], [13, 4, 1.7]].forEach(([dx, dy, atraso]) => {
                    const pose = Math.floor((t + atraso) * 2.5) % 2 === 0 ? GARCA.cima : GARCA.baixo;
                    pose.linhas.forEach((linha, j) => {
                        [...linha].forEach((letra, i) => {
                            if (letra !== ".") {
                                const cor = letra === "r" ? COR_FUNDO.garcaCrista : letra === "k" ? COR_FUNDO.garcaPreta : COR_FUNDO.garca;
                                pintar(Math.round(x + dx + i), garcas.y + dy + j - pose.corpo, 1, 1, cor);
                            }
                        });
                    });
                });
            }
        }

        // Chorão balançando com o vento (a ponta balança mais).
        for (const { x, comprimento, curva, fase } of choroes) {
            const balanco = Math.sin(t * 1.3 + fase) * (1 + vento * 3) - vento * 3;
            for (let y = 0; y < comprimento; y++) {
                const p = y / comprimento;
                const px = Math.round(x + curva * p + balanco * p * p);
                pintar(px, y, 1, 1, COR_FUNDO.chorao);
                // Folhinhas em leque dos dois lados, alternando.
                if (y % 4 === 2 && y > 3) {
                    const lado = (y / 4) % 2 < 1 ? -1 : 1;
                    pintar(px + lado, y, 1, 1, COR_FUNDO.folha);
                    pintar(px + lado * 2, y - 1, 1, 1, COR_FUNDO.folha);
                    pintar(px + lado * 2, y, 1, 1, COR_FUNDO.folhaClara);
                }
            }
            pintar(Math.round(x + curva + balanco) - 1, comprimento, 3, 2, COR_FUNDO.folha);
        }

        // Pétalas caindo: viram de lado enquanto balançam.
        petalas.forEach((petala, i) => {
            if (dt > 0 && !moverPetala(petala, dt, vento, largura, altura)) {
                petalas[i] = novaPetala(sortear, largura, altura, flores);
                return;
            }
            const cor = COR_FUNDO.flores[petala.cor];
            const deLado = Math.sin(petala.fase) > 0.2;
            pintar(Math.round(petala.x), Math.round(petala.y), deLado ? 2 : 1, deLado ? 1 : 2, cor);
        });
    };

    quadro(0, 0);
    if (semMovimento) {
        window.addEventListener("resize", () => {
            cena = montar();
            quadro(0, 0);
        });
        return;
    }

    // Animação a uns 24 quadros por segundo (pixel art não precisa de
    // mais), no relógio único (relogio.js): parada com a aba escondida.
    aCada(1000 / 24, (agora, dt) => quadro(agora / 1000, Math.min(0.1, dt)));
    // Refaz a cena só quando a janela para de mudar de tamanho.
    /** @type {Cancelar | null} */
    let espera = null;
    window.addEventListener("resize", () => {
        espera?.();
        espera = depoisDe(120, () => {
            cena = montar();
            quadro(performance.now() / 1000, 0);
        });
    });
}
