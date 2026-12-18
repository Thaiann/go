// @ts-check
// =====================================================================
// personagens.js - Os 4 personagens dos jogadores (etapa 14), no mesmo
// estilo do Mestre: pixel art feita por código a partir de grades de
// letras (cada letra é uma cor), com a metade esquerda espelhada.
//
// Quatro partes:
//  1. Os desenhos (dados): cabeça de cada personagem, corpo comum,
//     detalhes (espada, cauda, cabelo) e as camadas do rosto.
//  2. Montar a grade e desenhar num canvas.
//  3. A classe Personagem, que anima o desenho (piscar, pular de
//     alegria, tremer de susto).
//  4. Lógica pura, testada no testes.html: ler e validar a escolha dos
//     jogadores, nomes nos textos e a reação de cada um a um lance.
//
// Usa pincel() de js/pixelart.js e nomeDaCor/PRETO/BRANCO de js/regras.js.
// A tela (escolha e personagens ao lado do tabuleiro) fica em
// js/jogadores.js.
// =====================================================================

import { contexto2d, pincel } from "./pixelart.js";
import { BRANCO, PRETO, nomeDaCor, outraCor } from "./regras.js";
import { aCada, depoisDe } from "./relogio.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./mestre.js").PixelSolto} PixelSolto */
/** @typedef {import("./relogio.js").Cancelar} Cancelar */
/**
 * @template T
 * @typedef {import("./regras.js").PorCor<T>} PorCor
 */

/**
 * O desenho de um personagem (veja PERSONAGENS).
 * @typedef {object} DesenhoDoPersonagem
 * @property {string} nome Nome na tela de escolha.
 * @property {string} descricao Frase curta na tela de escolha.
 * @property {string[]} cabeca Linhas 0 a 17 da metade esquerda.
 * @property {Record<string, string>} cores Cor de cada letra própria do personagem.
 * @property {PixelSolto[]} [espelhados] Pixels pintados dos dois lados.
 * @property {PixelSolto[]} [atras] Pixels pintados só onde não há nada.
 */

/** @typedef {"abertos" | "fechados" | "felizes" | "paraCima"} OlhosDoPersonagem */
/** @typedef {"neutra" | "sorriso" | "aberta" | "triste" | "deLado"} BocaDoPersonagem */
/** @typedef {"neutro" | "feliz" | "susto" | "triste" | "pensando"} ExpressaoDoPersonagem */
/** @typedef {"comemorar" | "susto" | "vitoria" | "derrota" | "escolhido"} TipoDeReacao */

/**
 * Linhas que substituem o lado direito do corpo a partir de `linha`.
 * @typedef {{ linha: number, linhas: string[] }} PoseDoPersonagem
 */

/**
 * @typedef {object} RostoDoPersonagem
 * @property {OlhosDoPersonagem} olhos
 * @property {BocaDoPersonagem} boca
 * @property {PixelSolto[]} [sobrancelhas]
 * @property {PoseDoPersonagem} [pose]
 */

/** @typedef {{ expressao?: ExpressaoDoPersonagem, piscando?: boolean }} OpcoesDoPersonagem */
/** @typedef {{ x?: number, y?: number }} Deslocamento Em pixels de arte. */

/**
 * Nome e personagem de um jogador.
 * @typedef {{ personagem: string, nome: string }} Jogador
 */
/** @typedef {PorCor<Jogador>} Jogadores A escolha das duas cores. */

/**
 * O que os personagens precisam saber do jogo para reagir.
 * @typedef {object} ResumoParaPersonagens
 * @property {PorCor<number>} capturas
 * @property {boolean} acabou
 * @property {Cor | null} vencedor
 * @property {Cor | null} vez De quem é a vez, ou null na contagem e no fim.
 */

// ---------------------------------------------------------------------
// 1. Desenhos
// ---------------------------------------------------------------------

// Tamanho do corpo em pixels de arte (a metade tem 16 colunas). O canvas
// tem 2 colunas a mais de cada lado para a espada e a cauda.
export const CORPO_LARGURA = 32;
export const MARGEM_PERSONAGEM = 2;
export const PERSONAGEM_LARGURA = CORPO_LARGURA + 2 * MARGEM_PERSONAGEM;
export const PERSONAGEM_ALTURA = 36;
// Espaço livre em cima para o pulo de alegria.
export const ALTURA_DO_PULO = 3;

// Cores iguais para todos. As outras letras mudam de personagem:
//  p/q pele (e sombra), f pele perto da boca, h cabelo, n sobrancelhas,
//  e/E/s roupa (normal, clara, sombra), a/A acabamento da roupa,
//  x detalhe (fita, coroa...), z sapatos e cabo da espada.
/** @type {Readonly<Record<string, string>>} */
export const CORES_COMUNS = {
    k: "#1a1020", // contorno
    m: "#7a2a2a", // boca
    b: "#ffffff", // brilho
    w: "#f4f0e8", // branco
    c: "#b4b0c4", // sombra do branco
    y: "#ffd23f", // dourado
    Y: "#b8860b", // dourado escuro
    z: "#4a2a1a"  // sapatos e cabo da espada
};

// Corpo comum (linhas 18 a 35, metade esquerda): túnica com gola em V,
// mangas largas, mãos para fora, faixa na cintura e os pés.
export const CORPO_DO_PERSONAGEM = [
    "......kkkkkkkapp", // 18 ombros e gola
    ".....keeeeeeeeap",
    "....keEEeeeeeeea",
    "...keEEeeeeeeeee",
    "...keEeeeeeeeeee",
    "..keEeseeeeeeeee", // 23 manga
    "..keEeseeeeeeeee",
    "..keEeseeeeeeeee",
    "..keEeseeeeeeeee",
    "..kkkkseeeeeeeee", // 27 punho da manga
    "..kppkAAAAAAAAAA", // 28 mão e faixa da cintura
    "..kqqkaaaaaaaaaa",
    "...kkeEeeeeeeeee", // 30 saia
    "....keEeeeeeeeee",
    "....keEeeeeeeeee",
    "....kaaaaaaaaaaa", // 33 barra
    "....kkkkkkkkkkkk",
    "......kzzzk....."  // 35 pés
];

// Transforma uma grade pequena de letras em pixels soltos
// [coluna, linha, letra], começando na coluna e linha indicadas.
/**
 * @param {number} coluna
 * @param {number} linha
 * @param {string[]} linhas
 * @returns {PixelSolto[]}
 */
export function pixelsDaGrade(coluna, linha, linhas) {
    return linhas.flatMap((texto, i) => [...texto].flatMap((letra, j) =>
        letra === "." ? [] : [/** @type {PixelSolto} */ ([coluna + j, linha + i, letra])]));
}

// Os personagens. Cada um tem:
//  nome, descricao: textos da tela de escolha
//  cabeca: linhas 0 a 17 da metade esquerda
//  cores: as letras que mudam de personagem
//  espelhados: pixels pintados dos dois lados (por cima do corpo)
//  atras: pixels pintados só onde não há nada (ficam atrás do corpo)
// As colunas vão de 0 a 31 no corpo (podem passar um pouco para fora).
/** @type {Readonly<Record<string, DesenhoDoPersonagem>>} */
export const PERSONAGENS = {
    espadachim: {
        nome: "Jovem espadachim",
        descricao: "Rápido e corajoso",
        cabeca: [
            "..............kk", //  0 coque
            ".............khh",
            ".............khh",
            "............kxxx", //  3 fita vermelha do coque
            "..........kkhhhh",
            ".........khhhhhh",
            "........khhhhhhh",
            "........khhhhhhh",
            "........kxxxxxxx", //  8 faixa na testa
            "........khpppppp",
            "........khpnnnpp", // 10 sobrancelhas
            "........khpppppp", // 11 olhos (camada)
            "........khpppppp",
            "........kppppppq", // 13 nariz
            "........kqpppppp",
            "........kqppppmm", // 15 boca
            ".........kqppppp",
            "..........kkkqpp"  // 17 queixo e pescoço
        ],
        cores: {
            p: "#e8b48a", q: "#b87a5a", f: "#e8b48a", h: "#2a2030", n: "#2a2030",
            e: "#3a6ea5", E: "#5a9ad0", s: "#24466e", a: "#f4f0e8", A: "#b4b0c4",
            x: "#c0392b"
        },
        // Cabo da espada aparecendo atrás do ombro.
        atras: pixelsDaGrade(1, 11, [
            "kk....",
            "kzk...",
            ".kzk..",
            "..kzk.",
            ".kyyyk",
            "...kyk"
        ])
    },
    monge: {
        nome: "Monge",
        descricao: "Calmo e paciente",
        cabeca: [
            "................",
            "................",
            "................",
            "...........kkkkk", //  3 cabeça raspada
            ".........kkppppp",
            "........kppbbppp", //  5 brilho da careca
            "........kpbppppp",
            "........kppppppp",
            "........kppppppp",
            "........kppppppp",
            "........kppnnnpp", // 10 sobrancelhas
            ".......kqppppppp", // 11 orelhas
            ".......kqppppppp",
            "........kppppppq",
            "........kqpppppp",
            "........kqppppmm",
            ".........kqppppp",
            "..........kkkqpp"
        ],
        cores: {
            p: "#d9a066", q: "#a86a3c", f: "#d9a066", h: "#6a4020", n: "#6a4020",
            e: "#e07a1f", E: "#f5a442", s: "#a04f12", a: "#6b3a1e", A: "#3e2010",
            x: "#c0392b"
        },
        // Contas de oração no peito.
        espelhados: [[12, 21, "a"], [13, 22, "A"], [14, 23, "a"], [15, 23, "A"]]
    },
    princesa: {
        nome: "Princesa guerreira",
        descricao: "Firme e elegante",
        cabeca: [
            "................",
            ".............kxk", //  1 pontas da coroa
            "...........kkxxx",
            ".........kkhxxxx",
            "........khhhhhhh",
            ".......khhhhhhhh",
            ".......khhhhhhhh",
            "......khhhhhhhhh",
            "......khhhhhhhpp", //  8 risca no meio
            "......khhkhhpppp", //  9 franja
            "......khhkpnnnpp",
            "......khhkpppppp",
            "......khhkpppppp",
            "......khhkpppppq",
            "......khhkqppppp",
            "......khhkqpppmm",
            "......khhhkqpppp",
            "......khhhhkkqpp"
        ],
        cores: {
            p: "#f0c4a0", q: "#c88a6a", f: "#f0c4a0", h: "#2a1a2e", n: "#2a1a2e",
            e: "#b03a6a", E: "#e05a8f", s: "#6e1c44", a: "#ffd23f", A: "#b8860b",
            x: "#ffd23f"
        },
        // Cabelo comprido caindo na frente dos ombros.
        espelhados: pixelsDaGrade(5, 18, [
            "khhk",
            "khhk",
            "khhk",
            "khhk",
            "khhk",
            ".kk."
        ])
    },
    raposa: {
        nome: "Raposa espírito",
        descricao: "Esperta e misteriosa",
        cabeca: [
            "................",
            "........k.......", //  1 ponta da orelha
            "........kk......",
            "........kwk.....",
            "........kwpk....",
            "........kwppkkkk",
            "........kppppppp",
            "........kppppppp",
            "........kppppppp",
            "........kppppppp",
            "........kppnnnpp",
            "........kppppppp",
            "........kppppppp",
            ".......kwwpppppk", // 13 bochechas e nariz
            "........kwwppwww", // 14 focinho branco
            "........kwwwwwmm",
            ".........kwwwwww",
            "..........kkkwww"
        ],
        cores: {
            p: "#e07a2a", q: "#a84e16", f: "#f4f0e8", h: "#a84e16", n: "#a84e16",
            e: "#3a8a8a", E: "#5ab4a8", s: "#1f5656", a: "#f4f0e8", A: "#b4b0c4",
            x: "#e07a2a"
        },
        // Cauda de ponta branca saindo atrás do corpo, à direita.
        atras: pixelsDaGrade(28, 19, [
            "...kk.",
            "..kwwk",
            "..kwwk",
            "..kpwk",
            "..kppk",
            "..kppk",
            "..kppk",
            "..kqpk",
            ".kqppk",
            ".kqpk.",
            "kqppk.",
            "kqpk..",
            "kqk..."
        ])
    }
};

// Ordem dos personagens na tela de escolha.
export const IDS_DOS_PERSONAGENS = Object.keys(PERSONAGENS);

// Camadas do rosto, iguais para todos (o rosto fica no mesmo lugar).
/** @type {Readonly<Record<OlhosDoPersonagem, PixelSolto[]>>} */
export const OLHOS_DO_PERSONAGEM = {
    abertos: [
        [11, 11, "k"], [12, 11, "b"], [11, 12, "k"], [12, 12, "k"],
        [19, 11, "k"], [20, 11, "b"], [19, 12, "k"], [20, 12, "k"]
    ],
    fechados: [[11, 12, "k"], [12, 12, "k"], [19, 12, "k"], [20, 12, "k"]],
    felizes: [
        [10, 12, "k"], [11, 11, "k"], [12, 12, "k"],
        [19, 12, "k"], [20, 11, "k"], [21, 12, "k"]
    ],
    // Pensando: só a linha de cima, como quem olha para cima.
    paraCima: [[11, 11, "k"], [12, 11, "k"], [19, 11, "k"], [20, 11, "k"]]
};

/** @type {Readonly<Record<BocaDoPersonagem, PixelSolto[]>>} */
export const BOCAS_DO_PERSONAGEM = {
    neutra: [],
    // Sorriso em "U".
    sorriso: [[14, 15, "m"], [15, 15, "f"], [16, 15, "f"], [17, 15, "m"], [15, 16, "m"], [16, 16, "m"]],
    // Susto: boca aberta em "O".
    aberta: [[14, 15, "f"], [17, 15, "f"], [15, 15, "k"], [16, 15, "k"], [15, 16, "m"], [16, 16, "m"]],
    // Triste: cantos para baixo.
    triste: [[14, 15, "f"], [17, 15, "f"], [14, 16, "m"], [17, 16, "m"]],
    // Pensando: boca pequena, de lado.
    deLado: [[14, 15, "f"], [15, 15, "f"]]
};

// Sobrancelhas levantadas no meio (susto e tristeza).
/** @type {PixelSolto[]} */
export const SOBRANCELHAS_ERGUIDAS = [[13, 9, "n"], [13, 10, "p"], [18, 9, "n"], [18, 10, "p"]];

// Só a sobrancelha esquerda erguida inteira (pensando).
/** @type {PixelSolto[]} */
export const SOBRANCELHA_DESCONFIADA = [
    [11, 9, "n"], [12, 9, "n"], [13, 9, "n"],
    [11, 10, "p"], [12, 10, "p"], [13, 10, "p"]
];

// Pose da mão no queixo: linhas que substituem o lado direito do corpo
// (colunas 16 a 31) a partir da linha 17. "." deixa o pixel como está e
// "_" apaga. O antebraço sobe do cotovelo, que fica junto da manga, e a
// mão caída daquele lado some.
/** @type {PoseDoPersonagem} */
export const POSE_MAO_NO_QUEIXO = {
    linha: 17,
    linhas: [
        "..kppk..........", // 17 mão fechada no queixo
        "..kppqk.........",
        "..kkkkk.........",
        "...keEk.........", // 20 antebraço
        "....keEk........",
        "....kseEk.......",
        ".....kseEk......",
        "......kseEk.....",
        ".......kseeE....", // 25 cotovelo, junto da manga
        "........kseee...",
        "................",
        "..........k___..", // 28 sem a mão caída
        "..........k___.."
    ]
};

// Cada expressão: olhos, boca e, se tiver, sobrancelhas e pose do braço.
/** @type {Readonly<Record<ExpressaoDoPersonagem, RostoDoPersonagem>>} */
export const EXPRESSOES_DO_PERSONAGEM = {
    neutro: { olhos: "abertos", boca: "neutra" },
    feliz: { olhos: "felizes", boca: "sorriso" },
    susto: { olhos: "abertos", boca: "aberta", sobrancelhas: SOBRANCELHAS_ERGUIDAS },
    triste: { olhos: "abertos", boca: "triste", sobrancelhas: SOBRANCELHAS_ERGUIDAS },
    pensando: { olhos: "paraCima", boca: "deLado", sobrancelhas: SOBRANCELHA_DESCONFIADA, pose: POSE_MAO_NO_QUEIXO }
};

// Balão de pensamento (desenhado num canvas à parte, em cima da cabeça):
// nuvem com 0 a 3 reticências e bolinhas descendo até a cabeça.
/**
 * @param {number} pontos
 * @returns {string[]}
 */
export function gradeDaBolha(pontos) {
    /** @param {number} n */
    const ponto = n => pontos >= n ? "k" : "w";
    return [
        "...kkkkkkkkk...",
        "..kwwwwwwwwwk..",
        ".kwwwwwwwwwwwk.",
        `.kww${ponto(1)}ww${ponto(2)}ww${ponto(3)}wwk.`,
        ".kwwwwwwwwwwwk.",
        "..kwwwwwwwwwk..",
        "...kkkkkkkkk...",
        "..kk...........",
        ".kwk...........",
        ".kk............",
        "k.............."
    ];
}

// ---------------------------------------------------------------------
// 2. Montar a grade e desenhar
// ---------------------------------------------------------------------

// Grade final (PERSONAGEM_ALTURA linhas de PERSONAGEM_LARGURA letras) de
// um personagem com a expressão pedida. "piscando" fecha os olhos.
/**
 * @param {string} id
 * @param {OpcoesDoPersonagem} [opcoes]
 * @returns {string[][]}
 */
export function gradeDoPersonagem(id, { expressao = "neutro", piscando = false } = {}) {
    const personagem = PERSONAGENS[id] ?? PERSONAGENS.espadachim;
    /** @type {string[][]} */
    const grade = Array.from({ length: PERSONAGEM_ALTURA }, () => Array(PERSONAGEM_LARGURA).fill("."));
    // Pinta um pixel do corpo (coluna 0 a 31) na grade, que tem margem.
    /** @type {(coluna: number, linha: number, letra: string, soOndeVazio?: boolean) => void} */
    const pintar = (coluna, linha, letra, soOndeVazio = false) => {
        const x = coluna + MARGEM_PERSONAGEM;
        const celula = grade[linha]?.[x];
        if (celula !== undefined && (!soOndeVazio || celula === ".")) {
            grade[linha][x] = letra;
        }
    };
    /** @param {number} coluna */
    const espelho = coluna => CORPO_LARGURA - 1 - coluna;

    [...personagem.cabeca, ...CORPO_DO_PERSONAGEM].forEach((texto, linha) => {
        [...texto].forEach((letra, coluna) => {
            if (letra !== ".") {
                pintar(coluna, linha, letra);
                pintar(espelho(coluna), linha, letra);
            }
        });
    });
    for (const [coluna, linha, letra] of personagem.espelhados ?? []) {
        pintar(coluna, linha, letra);
        pintar(espelho(coluna), linha, letra);
    }
    for (const [coluna, linha, letra] of personagem.atras ?? []) {
        pintar(coluna, linha, letra, true);
    }

    const { olhos, boca, sobrancelhas = [], pose } = EXPRESSOES_DO_PERSONAGEM[expressao] ?? EXPRESSOES_DO_PERSONAGEM.neutro;
    if (pose) pose.linhas.forEach((texto, i) => {
        [...texto].forEach((letra, j) => {
            if (letra !== ".") {
                pintar(16 + j, pose.linha + i, letra === "_" ? "." : letra);
            }
        });
    });
    for (const camada of [sobrancelhas, OLHOS_DO_PERSONAGEM[piscando ? "fechados" : olhos], BOCAS_DO_PERSONAGEM[boca]]) {
        for (const [coluna, linha, letra] of camada) {
            pintar(coluna, linha, letra);
        }
    }
    return grade;
}

// Cor de cada letra para um personagem.
/** @type {(id: string) => Record<string, string>} */
export const coresDoPersonagem = id => ({ ...CORES_COMUNS, ...(PERSONAGENS[id] ?? PERSONAGENS.espadachim).cores });

// Desenhos prontos (1 pixel por pixel de arte), guardados por combinação.
/** @type {Map<string, HTMLCanvasElement>} */
export const spritesDosPersonagens = new Map();

/**
 * @param {string} id
 * @param {OpcoesDoPersonagem} [opcoes]
 * @returns {HTMLCanvasElement}
 */
export function spriteDoPersonagem(id, opcoes = {}) {
    const chave = `${id}|${opcoes.expressao ?? "neutro"}|${opcoes.piscando === true}`;
    let sprite = spritesDosPersonagens.get(chave);
    if (sprite) {
        return sprite;
    }
    sprite = document.createElement("canvas");
    sprite.width = PERSONAGEM_LARGURA;
    sprite.height = PERSONAGEM_ALTURA;
    const pintar = pincel(contexto2d(sprite));
    const cores = coresDoPersonagem(id);
    gradeDoPersonagem(id, opcoes).forEach((linha, y) => {
        linha.forEach((letra, x) => {
            if (letra !== ".") {
                pintar(x, y, 1, 1, cores[letra]);
            }
        });
    });
    spritesDosPersonagens.set(chave, sprite);
    return sprite;
}

// Desenha o personagem num canvas da página, ampliado em pixels FÍSICOS
// inteiros (como o Mestre e o tabuleiro). "deslocamento" move o desenho
// em pixels de arte: { x } para tremer e { y } (para cima) para pular.
/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} id
 * @param {OpcoesDoPersonagem} [opcoes]
 * @param {number} [escala]
 * @param {Deslocamento} [deslocamento]
 */
export function desenharPersonagem(canvas, id, opcoes = {}, escala = 3, { x = 0, y = 0 } = {}) {
    const escalaTela = window.devicePixelRatio || 1;
    const ampliacao = Math.max(1, Math.round(escala * escalaTela));
    const largura = PERSONAGEM_LARGURA * ampliacao;
    const altura = (PERSONAGEM_ALTURA + ALTURA_DO_PULO) * ampliacao;
    if (canvas.width !== largura || canvas.height !== altura) {
        canvas.width = largura;
        canvas.height = altura;
        canvas.style.width = `${largura / escalaTela}px`;
        canvas.style.height = `${altura / escalaTela}px`;
    }
    const ctx = contexto2d(canvas);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, largura, altura);
    ctx.drawImage(spriteDoPersonagem(id, opcoes),
        x * ampliacao, (ALTURA_DO_PULO - y) * ampliacao,
        PERSONAGEM_LARGURA * ampliacao, PERSONAGEM_ALTURA * ampliacao);
}

// Desenha o balão de pensamento com "pontos" reticências (0 a 3).
/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} pontos
 * @param {number} [escala]
 */
export function desenharBolha(canvas, pontos, escala = 3) {
    const escalaTela = window.devicePixelRatio || 1;
    const ampliacao = Math.max(1, Math.round(escala * escalaTela));
    const grade = gradeDaBolha(pontos);
    canvas.width = grade[0].length * ampliacao;
    canvas.height = grade.length * ampliacao;
    canvas.style.width = `${canvas.width / escalaTela}px`;
    canvas.style.height = `${canvas.height / escalaTela}px`;
    const pintar = pincel(contexto2d(canvas));
    grade.forEach((linha, y) => {
        [...linha].forEach((letra, x) => {
            if (letra !== ".") {
                pintar(x * ampliacao, y * ampliacao, ampliacao, ampliacao, CORES_COMUNS[letra]);
            }
        });
    });
}

// ---------------------------------------------------------------------
// 3. Animação
// ---------------------------------------------------------------------

// Tempos, em milissegundos.
export const PERSONAGEM_PISCADA = 140;
export const PERSONAGEM_PISCADA_MINIMO = 1800;
export const PERSONAGEM_PISCADA_MAXIMO = 4800;
export const PERSONAGEM_QUADRO = 90; // cada quadro do pulo ou do tremor
export const PERSONAGEM_RETICENCIAS = 450; // cada pontinho do balão de pensamento

// Sequências de deslocamento (em pixels de arte) de cada reação.
export const PULOS = [1, 2, 3, 2, 1, 0];
/** @type {Readonly<Record<"pular" | "tremer", Deslocamento[]>>} */
export const MOVIMENTOS = {
    pular: PULOS.map(y => ({ y })),
    tremer: [-1, 1, -1, 1, -1, 1, 0].map(x => ({ x }))
};

// Reações: que expressão mostrar, que movimento fazer e quantas vezes.
// Depois da reação, volta para a expressão de base (veja mudar).
/** @type {Readonly<Record<TipoDeReacao, { expressao: ExpressaoDoPersonagem, movimento: keyof MOVIMENTOS, vezes: number }>>} */
export const REACOES = {
    comemorar: { expressao: "feliz", movimento: "pular", vezes: 2 },
    susto: { expressao: "susto", movimento: "tremer", vezes: 1 },
    vitoria: { expressao: "feliz", movimento: "pular", vezes: 4 },
    derrota: { expressao: "triste", movimento: "tremer", vezes: 1 },
    escolhido: { expressao: "feliz", movimento: "pular", vezes: 1 }
};

// Um personagem animado num canvas.
// Uso: const p = new Personagem(canvas, "monge", { escala: 2, bolha });
//      p.mudar({ expressao: "feliz" });  // expressão de base
//      p.reagir("comemorar");            // reação curta, depois volta
// "bolha" (opcional) é o canvas do balão de pensamento: aparece, com as
// reticências animadas, enquanto a expressão for "pensando".
export class Personagem {
    /** @type {HTMLCanvasElement} */
    #canvas;
    /** @type {HTMLCanvasElement | null} */
    #bolha;
    /** @type {string} */
    #id;
    /** @type {number} */
    #escala;
    /** @type {ExpressaoDoPersonagem} */
    #expressao;
    /** @type {{ expressao: ExpressaoDoPersonagem, quadros: Deslocamento[], indice: number } | null} */
    #reacao = null;
    #piscando = false;
    #pontos = 0;
    /** Tarefas no relógio único (relogio.js), para cancelar. */
    /** @type {{ piscada?: Cancelar, reacao?: Cancelar, bolha?: Cancelar }} */
    #relogios = {};
    #ligado = false;

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {string} id
     * @param {{ escala?: number, expressao?: ExpressaoDoPersonagem, bolha?: HTMLCanvasElement | null }} [opcoes]
     */
    constructor(canvas, id, { escala = 3, expressao = "neutro", bolha = null } = {}) {
        this.#canvas = canvas;
        this.#bolha = bolha;
        this.#id = id;
        this.#escala = escala;
        this.#expressao = expressao;
        this.#desenhar();
        this.continuar();
    }

    get id() {
        return this.#id;
    }

    // Troca o personagem, a expressão de base ou a escala.
    /** @param {{ id?: string, expressao?: ExpressaoDoPersonagem, escala?: number }} [mudanca] */
    mudar({ id = this.#id, expressao = this.#expressao, escala = this.#escala } = {}) {
        if (id === this.#id && expressao === this.#expressao && escala === this.#escala) {
            return;
        }
        this.#id = id;
        this.#expressao = expressao;
        this.#escala = escala;
        this.#desenhar();
    }

    // Faz uma reação curta (uma chave de REACOES).
    /** @param {TipoDeReacao} tipo */
    reagir(tipo) {
        const reacao = REACOES[tipo];
        if (!reacao) {
            return;
        }
        this.#relogios.reacao?.();
        const quadros = Array.from({ length: reacao.vezes }, () => MOVIMENTOS[reacao.movimento]).flat();
        const atual = { expressao: reacao.expressao, quadros, indice: 0 };
        this.#reacao = atual;
        this.#desenhar();
        this.#relogios.reacao = aCada(PERSONAGEM_QUADRO, () => {
            atual.indice++;
            if (atual.indice >= quadros.length) {
                this.#relogios.reacao?.();
                delete this.#relogios.reacao;
                this.#reacao = null;
            }
            this.#desenhar();
        });
    }

    // Para as animações (quando sai da tela).
    parar() {
        for (const cancelar of Object.values(this.#relogios)) {
            cancelar();
        }
        this.#relogios = {};
        this.#reacao = null;
        this.#piscando = false;
        this.#ligado = false;
        this.#desenhar();
    }

    // Volta a piscar (não faz nada se já está animando).
    continuar() {
        if (this.#ligado) {
            return;
        }
        this.#ligado = true;
        this.#agendarPiscada();
        this.#atualizarBolha();
    }

    #desenhar() {
        const reacao = this.#reacao;
        desenharPersonagem(this.#canvas, this.#id, {
            expressao: reacao?.expressao ?? this.#expressao,
            piscando: this.#piscando
        }, this.#escala, reacao?.quadros[reacao.indice] ?? {});
        this.#atualizarBolha();
    }

    // Mostra o balão de pensamento enquanto pensa (e não está no meio de
    // uma reação); as reticências aparecem uma a uma.
    #atualizarBolha() {
        const bolha = this.#bolha;
        if (!bolha) {
            return;
        }
        const pensando = this.#ligado && this.#reacao === null && this.#expressao === "pensando";
        bolha.hidden = !pensando;
        if (!pensando) {
            this.#relogios.bolha?.();
            delete this.#relogios.bolha;
            return;
        }
        if (this.#relogios.bolha === undefined) {
            this.#pontos = 0;
            desenharBolha(bolha, this.#pontos, this.#escala);
            this.#relogios.bolha = aCada(PERSONAGEM_RETICENCIAS, () => {
                this.#pontos = (this.#pontos + 1) % 4;
                desenharBolha(bolha, this.#pontos, this.#escala);
            });
        }
    }

    #agendarPiscada() {
        const espera = PERSONAGEM_PISCADA_MINIMO + Math.random() * (PERSONAGEM_PISCADA_MAXIMO - PERSONAGEM_PISCADA_MINIMO);
        this.#relogios.piscada = depoisDe(espera, () => {
            this.#piscando = true;
            this.#desenhar();
            this.#relogios.piscada = depoisDe(PERSONAGEM_PISCADA, () => {
                this.#piscando = false;
                this.#desenhar();
                this.#agendarPiscada();
            });
        });
    }
}

// ---------------------------------------------------------------------
// 4. Lógica pura (testada)
// ---------------------------------------------------------------------

// Tamanho máximo do nome de um jogador.
export const NOME_MAXIMO = 14;

// Escolha padrão: cada cor com um personagem diferente e sem nome.
/** @type {Readonly<Jogadores>} */
export const JOGADORES_PADRAO = {
    [PRETO]: { personagem: "espadachim", nome: "" },
    [BRANCO]: { personagem: "raposa", nome: "" }
};

// Limpa um nome digitado: sem espaços sobrando e com no máximo
// NOME_MAXIMO letras.
/** @type {(nome: unknown) => string} */
export const limparNome = nome => typeof nome === "string"
    ? [...nome.trim().replace(/\s+/g, " ")].slice(0, NOME_MAXIMO).join("")
    : "";

// Lê a escolha dos jogadores guardada (texto JSON, ou null). Qualquer
// coisa estranha volta ao padrão; se os dois estiverem com o mesmo
// personagem, o Branco fica com outro.
/**
 * @param {string | null} texto
 * @returns {Jogadores}
 */
export function lerJogadores(texto) {
    /** @type {unknown} */
    let salvo = {};
    try {
        salvo = JSON.parse(texto ?? "{}");
    } catch {
        salvo = {};
    }
    /** @type {(cor: Cor) => Jogador} */
    const ler = cor => {
        const guardado = typeof salvo === "object" && salvo !== null
            ? /** @type {Record<string, unknown>} */ (salvo)[cor]
            : undefined;
        const { personagem, nome } = typeof guardado === "object" && guardado !== null
            ? /** @type {{ personagem?: unknown, nome?: unknown }} */ (guardado)
            : {};
        return {
            personagem: typeof personagem === "string" && Object.hasOwn(PERSONAGENS, personagem) ? personagem : JOGADORES_PADRAO[cor].personagem,
            nome: limparNome(nome)
        };
    };
    /** @type {Jogadores} */
    const jogadores = { [PRETO]: ler(PRETO), [BRANCO]: ler(BRANCO) };
    if (jogadores[PRETO].personagem === jogadores[BRANCO].personagem) {
        jogadores[BRANCO].personagem = IDS_DOS_PERSONAGENS.find(id => id !== jogadores[PRETO].personagem) ?? JOGADORES_PADRAO[BRANCO].personagem;
    }
    return jogadores;
}

// Nome para os textos: o nome digitado ou, sem nome, a cor.
/** @type {(jogadores: Jogadores | null | undefined, cor: Cor) => string} */
export const nomeDoJogador = (jogadores, cor) => jogadores?.[cor]?.nome || nomeDaCor(cor);

// "Ana (Preto)" ou só "Preto".
/**
 * @param {Jogadores | null | undefined} jogadores
 * @param {Cor} cor
 * @returns {string}
 */
export function quemJoga(jogadores, cor) {
    const nome = jogadores?.[cor]?.nome;
    return nome ? `${nome} (${nomeDaCor(cor)})` : nomeDaCor(cor);
}

// Texto de quem é a vez: "Vez de Ana (Preto)" ou "Vez do Preto".
/**
 * @param {Jogadores | null | undefined} jogadores
 * @param {Cor} cor
 * @returns {string}
 */
export function textoDaVezDe(jogadores, cor) {
    const nome = jogadores?.[cor]?.nome;
    return nome ? `Vez de ${nome} (${nomeDaCor(cor)})` : `Vez do ${nomeDaCor(cor)}`;
}

// O que os personagens precisam saber do jogo para reagir.
/**
 * @param {Jogo} jogo
 * @returns {ResumoParaPersonagens}
 */
export function resumoParaPersonagens(jogo) {
    return {
        capturas: { [PRETO]: jogo.capturas[PRETO], [BRANCO]: jogo.capturas[BRANCO] },
        acabou: jogo.contagemConfirmada === true || jogo.motivoFim === "desistencia",
        vencedor: jogo.vencedor === PRETO || jogo.vencedor === BRANCO ? jogo.vencedor : null,
        // De quem é a vez, ou null quando ninguém joga (contagem e fim).
        vez: jogo.fim ? null : jogo.vez
    };
}

// Reação de cada cor a uma ação, comparando o resumo de antes e o de
// depois: { [PRETO]: tipo ou null, [BRANCO]: tipo ou null }.
// Fim da partida: vencedor "vitoria", o outro "derrota". Captura: quem
// capturou "comemorar", quem perdeu pedras "susto". Desfazer não reage.
/**
 * @param {ResumoParaPersonagens} antes
 * @param {ResumoParaPersonagens} depois
 * @returns {PorCor<TipoDeReacao | null>}
 */
export function reacoesDoLance(antes, depois) {
    /** @type {PorCor<TipoDeReacao | null>} */
    const reacoes = { [PRETO]: null, [BRANCO]: null };
    if (depois.acabou && !antes.acabou && depois.vencedor !== null) {
        reacoes[depois.vencedor] = "vitoria";
        reacoes[outraCor(depois.vencedor)] = "derrota";
        return reacoes;
    }
    for (const cor of /** @type {Cor[]} */ ([PRETO, BRANCO])) {
        if (depois.capturas[cor] > antes.capturas[cor]) {
            reacoes[cor] = "comemorar";
            reacoes[outraCor(cor)] = "susto";
        }
    }
    return reacoes;
}

// Expressão de base de cada cor: no fim, quem venceu fica feliz e quem
// perdeu fica triste; durante a partida, o da vez fica pensando e o
// outro, neutro (na contagem, os dois ficam neutros).
/**
 * @param {ResumoParaPersonagens} resumo
 * @param {Cor} cor
 * @returns {ExpressaoDoPersonagem}
 */
export function expressaoDoJogador(resumo, cor) {
    if (resumo.acabou && resumo.vencedor !== null) {
        return resumo.vencedor === cor ? "feliz" : "triste";
    }
    return resumo.vez === cor ? "pensando" : "neutro";
}
