// @ts-check
// testes-etapa-18.js - Testes da etapa 18a: heurísticas de Go
// (js/heuristicas.js), busca MCTS com RAVE (js/busca.js) e as leituras
// novas do motor (liberdadesEm, pedrasEm, raizDe, saldoDeArea).
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// Com ?pesado, as 11 posições de teste rodam com 1.500 playouts e 3
// sementes, e a página mostra os playouts por segundo; sem ?pesado, uma
// amostra com 300 playouts e 1 semente (a página continua rápida).

import { PRIORS, buscar, notaDePartida } from "../js/busca.js";
import { PADROES_3X3, codigo3x3, combinaComPadrao, criarSorteio, ehAutoAtari, ehOlhoVerdadeiro, lanceDoPlayout, lancesDeAtari, montarTabelaDePadroes } from "../js/heuristicas.js";
import { BORDA, Motor, PASSE } from "../js/motor.js";
import { BRANCO, PRETO, VAZIO, criarJogo } from "../js/regras.js";

/** @typedef {import("../js/regras.js").Cor} Cor */

const PESADO = new URLSearchParams(location.search).has("pesado");

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void} funcao
 */
function teste(nome, funcao) {
    // Progresso para o rodar-testes.ps1 (lê o console do Chrome): se a
    // página travar, ele diz em qual teste parou.
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    try {
        funcao();
        item.className = "passou";
        item.textContent = "OK - [18a] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [18a] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
 * Motor com a posição desenhada: X = preto, O = branco, "." vazio. O
 * tamanho é o número de linhas.
 * @param {string[]} linhas
 * @param {Cor} vez
 */
function motorCom(linhas, vez) {
    const tamanho = linhas.length;
    const jogo = criarJogo(tamanho);
    linhas.forEach((texto, linha) => {
        [...texto].forEach((letra, coluna) => {
            if (letra === "X" || letra === "O") {
                jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : BRANCO;
            }
        });
    });
    const motor = new Motor(tamanho);
    motor.carregar(jogo.tabuleiro, vez);
    return motor;
}

/**
 * Os pontos de uma lista do motor, como "linha,coluna" em ordem (para comparar).
 * @param {Motor} motor
 * @param {Int32Array} lista
 * @param {number} quantos
 */
function pontosEmTexto(motor, lista, quantos) {
    const textos = new Set();
    for (let i = 0; i < quantos; i++) {
        textos.add(`${motor.linhaDe(lista[i])},${motor.colunaDe(lista[i])}`);
    }
    return [...textos].sort().join(" ");
}

// ---------------------------------------------------------------
// Leituras novas do motor
// ---------------------------------------------------------------

teste("Motor: liberdadesEm conta sem repetir e para no máximo", () => {
    const motor = motorCom([
        ".........",
        ".XX......",
        ".X.......",
        ".........", ".........", ".........", ".........", ".........", ".........",
    ], PRETO);
    const saida = new Int32Array(16);
    const grupo = motor.ponto(1, 1);
    igual(motor.liberdadesEm(grupo, saida, 16), motor.liberdadesDe(grupo), "igual a liberdadesDe");
    igual(motor.liberdadesEm(grupo, saida, 16), 7, "7 liberdades");
    igual(motor.liberdadesEm(grupo, saida, 2), 2, "para em 2");
    igual(motor.liberdadesEm(motor.ponto(5, 5), saida, 4), 0, "ponto vazio: 0");
});

teste("Motor: pedrasEm e raizDe acham o grupo inteiro", () => {
    const motor = motorCom([".........", ".XX......", ".X.......", "....O....", ".........", ".........", ".........", ".........", "........."], PRETO);
    const saida = new Int32Array(motor.total);
    igual(motor.pedrasEm(motor.ponto(2, 1), saida), 3, "3 pedras");
    igual(motor.raizDe(motor.ponto(1, 1)), motor.raizDe(motor.ponto(1, 2)), "mesma raiz no mesmo grupo");
    igual(motor.raizDe(motor.ponto(1, 1)) === motor.raizDe(motor.ponto(3, 4)), false, "raízes diferentes em grupos diferentes");
    igual(motor.direcoes.length, 4, "4 direções");
});

teste("Motor: saldoDeArea é a área do preto menos a do branco", () => {
    const sortear = criarSorteio(5);
    for (let partida = 0; partida < 20; partida++) {
        const motor = new Motor(9);
        while (!motor.fim && motor.lances < 200) {
            lanceDoPlayout(motor, sortear);
        }
        const { area } = motor.contarArea();
        igual(motor.saldoDeArea(), area[PRETO] - area[BRANCO], `partida ${partida}`);
    }
});

// ---------------------------------------------------------------
// Padrões 3x3
// ---------------------------------------------------------------

teste("Padrões: o hane vale girado, espelhado e com as cores trocadas", () => {
    // "XO." / "..." / "?.?" (hane sem corte), com o lance no centro (1,1)+deslocamento.
    const formas = [
        ["XO.", "...", "..."], // original
        ["..X", "..O", "..."], // girado 90°
        [".OX", "...", "..."], // espelhado
        ["OX.", "...", "..."], // cores trocadas
        ["...", "...", ".OX"], // girado 180° e espelhado
    ];
    for (const forma of formas) {
        const linhas = ["........."];
        for (const texto of forma) {
            linhas.push("...." + texto + "..");
        }
        while (linhas.length < 9) {
            linhas.push(".........");
        }
        const motor = motorCom(linhas, PRETO);
        igual(combinaComPadrao(motor, motor.ponto(2, 5)), true, forma.join("/"));
    }
});

teste("Padrões: sem pedras em volta não combina; ponto ocupado não combina", () => {
    const motor = motorCom([".........", ".........", ".........", "....X....", ".........", ".........", ".........", ".........", "........."], PRETO);
    igual(combinaComPadrao(motor, motor.ponto(6, 6)), false, "longe de tudo");
    igual(combinaComPadrao(motor, motor.ponto(3, 4)), false, "ocupado");
    igual(codigo3x3(motor, motor.ponto(6, 6)), 0, "código 0 = 8 casas vazias");
});

teste("Padrões: os de borda só valem na beira do tabuleiro", () => {
    // Só o padrão "perseguir na borda" ("X.?" / "O.?" / "###"), numa tabela à parte
    // (a mesma forma longe da beira combina com outros padrões, como o hane).
    const soDaBorda = montarTabelaDePadroes(["X.?" + "O.?" + "###"]);
    const naBeira = motorCom([".........", ".........", ".........", ".........", ".........", ".........", ".........", "...X.....", "...O....."], PRETO);
    igual(soDaBorda[codigo3x3(naBeira, naBeira.ponto(8, 4))], 1, "na beira");
    // Com uma linha a mais embaixo, a mesma forma não é o padrão de borda.
    const longe = motorCom([".........", ".........", ".........", ".........", ".........", ".........", "...X.....", "...O.....", "........."], PRETO);
    igual(soDaBorda[codigo3x3(longe, longe.ponto(7, 4))], 0, "longe da beira");
    igual(combinaComPadrao(naBeira, naBeira.ponto(8, 4)), true, "a tabela completa também tem o padrão de borda");
});

teste("Padrões: a tabela tem os 14 padrões e um só padrão já dá várias formas", () => {
    igual(PADROES_3X3.length, 14, "14 padrões");
    const umSo = montarTabelaDePadroes(["XOX" + "..." + "..."]);
    // 4 giros x (com e sem espelho, que aqui coincidem) x 2 cores = 8 códigos.
    igual(umSo.reduce((soma, bit) => soma + bit, 0), 8, "8 códigos");
    igual(BORDA, 3, "a borda é o 3 nos 2 bits de cada casa");
});

// ---------------------------------------------------------------
// Olhos e auto-atari
// ---------------------------------------------------------------

teste("Olho verdadeiro: no meio, uma diagonal do adversário ainda é olho; duas não", () => {
    const umaDiagonal = motorCom([".........", ".........", "...OX....", "...X.X...", "....X....", ".........", ".........", ".........", "........."], PRETO);
    igual(ehOlhoVerdadeiro(umaDiagonal, umaDiagonal.ponto(3, 4), PRETO), true, "1 diagonal branca");
    const duas = motorCom([".........", ".........", "...OX....", "...X.X...", "....XO...", ".........", ".........", ".........", "........."], PRETO);
    igual(ehOlhoVerdadeiro(duas, duas.ponto(3, 4), PRETO), false, "2 diagonais brancas: olho falso");
    igual(ehOlhoVerdadeiro(duas, duas.ponto(3, 4), BRANCO), false, "não é olho do branco");
});

teste("Olho verdadeiro: na beira e no canto, uma diagonal do adversário já estraga", () => {
    const beira = motorCom(["...X.X...", "..O.X....", ".........", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    // (0,4): vizinhos (0,3), (0,5) e (1,4) pretos; as diagonais (1,3) e (1,5) vazias.
    igual(ehOlhoVerdadeiro(beira, beira.ponto(0, 4), PRETO), true, "beira sem diagonal branca");
    const beiraFalsa = motorCom(["...X.X...", "...OX....", ".........", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    igual(ehOlhoVerdadeiro(beiraFalsa, beiraFalsa.ponto(0, 4), PRETO), false, "beira com 1 diagonal branca");
    const canto = motorCom([".X.......", "XO.......", ".........", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    igual(ehOlhoVerdadeiro(canto, canto.ponto(0, 0), PRETO), false, "canto com a diagonal branca");
});

teste("Auto-atari: pôr o grupo em atari conta; capturar não; proibido conta", () => {
    const motor = motorCom([
        "OX.......",
        ".OO......",
        "OX.......",
        ".OO......",
        ".........", ".........", ".........", ".........", ".........",
    ], PRETO);
    const lances = motor.lances;
    const chave = motor.chave;
    // Preto em (2,2): o grupo (2,1),(2,2) fica só com (2,3) e não captura nada.
    igual(ehAutoAtari(motor, motor.ponto(2, 2)), true, "(2,2) é auto-atari");
    igual(ehAutoAtari(motor, motor.ponto(2, 2), 3), false, "com tamanho mínimo 3, o grupo de 2 não conta");
    // Preto em (1,0): fica com 1 liberdade, mas captura a pedra branca do canto.
    igual(ehAutoAtari(motor, motor.ponto(1, 0)), false, "(1,0) captura: não conta");
    igual(ehAutoAtari(motor, motor.ponto(6, 6)), false, "lance comum");
    igual(ehAutoAtari(motor, motor.ponto(1, 1)), true, "ponto ocupado conta como ruim");
    igual(motor.lances === lances && motor.chave === chave, true, "o motor não mudou");
});

// ---------------------------------------------------------------
// Atari: capturar e salvar
// ---------------------------------------------------------------

teste("Atari: acha a captura do grupo em atari encostado no último lance", () => {
    const motor = motorCom([".........", "...X.....", "..XO.....", "...X.....", ".........", ".........", ".........", ".........", "........."], BRANCO);
    motor.jogar(motor.ponto(8, 8)); // branco joga longe
    const saida = new Int32Array(32);
    const quantos = lancesDeAtari(motor, motor.ponto(2, 3), saida);
    igual(pontosEmTexto(motor, saida, quantos), "2,4", "captura em (2,4)");
});

teste("Atari: salvar fugindo só quando a fuga dá 2 ou mais liberdades", () => {
    // Pedra preta (2,3) em atari; fugir para (2,4) dá 3 liberdades.
    const foge = motorCom([".........", "...O.....", "..OX.....", "...O.....", ".........", ".........", ".........", ".........", "........."], PRETO);
    const saida = new Int32Array(32);
    igual(pontosEmTexto(foge, saida, lancesDeAtari(foge, foge.ponto(2, 3), saida)), "2,4", "foge em (2,4)");
    // Com (1,4), (3,4) e (2,5) brancos, fugir para (2,4) seria suicídio: não é oferecido.
    const presa = motorCom([".........", "...OO....", "..OX.O...", "...OO....", ".........", ".........", ".........", ".........", "........."], PRETO);
    igual(lancesDeAtari(presa, presa.ponto(2, 3), saida), 0, "nenhum lance");
});

teste("Atari: salvar capturando a pedra que ameaça (contra-captura)", () => {
    // O branco acabou de jogar (1,0). As pedras pretas (0,0) e (1,1) estão
    // em atari na mesma liberdade (0,1), e fugir por ela não dá 2
    // liberdades. A pedra branca (1,2) não encosta em (1,0), mas está em
    // atari (liberdade (0,2)) e encosta em (1,1): capturá-la salva.
    const motor = motorCom(["X........", "OXOX.....", "OOXO.....", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    const saida = new Int32Array(32);
    igual(pontosEmTexto(motor, saida, lancesDeAtari(motor, motor.ponto(1, 0), saida)), "0,2", "só a contra-captura em (0,2)");
});

// ---------------------------------------------------------------
// Política do playout
// ---------------------------------------------------------------

teste("Playout: termina com dois passes e nunca tapa o próprio olho verdadeiro", () => {
    const sortear = criarSorteio(11);
    for (let partida = 0; partida < (PESADO ? 200 : 20); partida++) {
        const motor = new Motor(9);
        while (!motor.fim && motor.lances < 3 * 81) {
            const cor = motor.vez;
            // Os olhos verdadeiros da cor da vez, antes do lance.
            const olhos = new Set();
            for (let ponto = 0; ponto < motor.total; ponto++) {
                if (motor.cor(ponto) === VAZIO && ehOlhoVerdadeiro(motor, ponto, cor)) {
                    olhos.add(ponto);
                }
            }
            const jogado = lanceDoPlayout(motor, sortear);
            if (jogado !== PASSE && olhos.has(jogado)) {
                throw new Error(`partida ${partida}: tapou o próprio olho no lance ${motor.lances}`);
            }
        }
        igual(motor.fim, true, `partida ${partida} acabou com 2 passes`);
    }
});

teste("Playout: com o último lance pondo em atari, captura (sorteio sempre 0)", () => {
    const motor = motorCom([".........", "...X.....", "..X......", "...X.....", ".........", ".........", ".........", ".........", "........."], BRANCO);
    motor.jogar(motor.ponto(2, 3)); // o branco se põe em atari (liberdade (2,4))
    const jogado = lanceDoPlayout(motor, () => 0);
    igual(`${motor.linhaDe(jogado)},${motor.colunaDe(jogado)}`, "2,4", "capturou");
});

// ---------------------------------------------------------------
// Busca (MCTS com RAVE)
// ---------------------------------------------------------------

/** Base das posições: preto com as colunas 0-4 (45 pontos), branco com 5-8 (36): preto ganha por 1,5. */
const BASE_9 = Array(9).fill("....XO...");

/**
 * A base com as casas trocadas.
 * @param {string[]} base
 * @param {[number, number, string][]} mudancas
 */
function comMudancas(base, mudancas) {
    const grade = base.map(texto => [...texto]);
    for (const [linha, coluna, letra] of mudancas) {
        grade[linha][coluna] = letra;
    }
    return grade.map(letras => letras.join(""));
}

/** Três pedras brancas presas no território preto, com a última liberdade em (4,4). @type {[number, number, string][]} */
const PRESAS = [[4, 4, "."], [3, 3, "O"], [4, 3, "O"], [5, 3, "O"], [2, 3, "X"], [6, 3, "X"], [3, 2, "X"], [4, 2, "X"], [5, 2, "X"]];
/** Grupo branco com espaço de olho de 3 em linha no canto: o ponto vital é (0,1). @type {[number, number, string][]} */
const TRES_EM_LINHA = [[0, 3, "O"], [1, 0, "O"], [1, 1, "O"], [1, 2, "O"], [1, 3, "O"], [2, 0, "X"], [2, 1, "X"], [2, 2, "X"], [2, 3, "X"]];
const BASE_13 = Array(13).fill("......XO.....");

/**
 * @typedef {object} PosicaoDeTeste
 * @property {string} nome
 * @property {string[]} linhas
 * @property {Cor} vez
 * @property {string[]} [certos] Lances certos ("linha,coluna"; "passe").
 * @property {string[]} [errados] Lances proibidos para a busca (o resto vale, se a taxa ficar acima de 50%).
 * @property {boolean} leve Entra na amostra da página normal.
 */

/** @type {PosicaoDeTeste[]} */
const POSICOES = [
    { nome: "capturar as 3 pedras em atari", linhas: comMudancas(BASE_9, PRESAS), vez: PRETO, certos: ["4,4"], leve: true },
    { nome: "salvar o grupo ligando ao muro", linhas: comMudancas(BASE_9, PRESAS), vez: BRANCO, certos: ["4,4"], leve: true },
    { nome: "capturar o grupo maior, não a pedra solta", linhas: comMudancas(BASE_9, [...PRESAS, [7, 1, "O"], [6, 1, "X"], [7, 0, "X"], [7, 2, "X"]]), vez: PRETO, certos: ["4,4"], leve: false },
    { nome: "salvar capturando (contra-captura)", linhas: comMudancas(BASE_9, [...PRESAS, [4, 5, "."], [4, 6, "O"], [1, 3, "O"], [2, 2, "O"], [2, 4, "."]]), vez: BRANCO, certos: ["2,4"], leve: true },
    { nome: "matar no ponto vital (3 em linha)", linhas: comMudancas(BASE_9, TRES_EM_LINHA), vez: PRETO, certos: ["0,1"], leve: false },
    { nome: "viver no ponto vital (3 em linha)", linhas: comMudancas(BASE_9, TRES_EM_LINHA), vez: BRANCO, certos: ["0,1"], leve: false },
    {
        nome: "não tapar os próprios olhos",
        linhas: comMudancas(BASE_9, [[0, 7, "X"], [1, 7, "X"], [1, 8, "X"], [2, 7, "X"], [3, 7, "X"], [3, 8, "X"], [0, 6, "O"], [1, 6, "O"], [2, 6, "O"], [3, 6, "O"], [4, 7, "O"], [4, 8, "O"]]),
        vez: PRETO,
        errados: ["0,8", "2,8"],
        leve: true,
    },
    { nome: "só os próprios olhos: passa", linhas: [".XO.O", "XXOOO", ".XO.O", "XXOOO", "XXO.O"], vez: PRETO, certos: ["passe"], leve: true },
    { nome: "capturar no 13x13", linhas: comMudancas(BASE_13, PRESAS.map(([l, c, letra]) => /** @type {[number, number, string]} */ ([l + 2, c + 2, letra]))), vez: PRETO, certos: ["6,6"], leve: false },
    { nome: "matar no ponto vital no 13x13", linhas: comMudancas(BASE_13, TRES_EM_LINHA), vez: PRETO, certos: ["0,1"], leve: false },
    {
        nome: "capturar a pedra que corta e salva o vizinho",
        linhas: comMudancas(BASE_9, [...PRESAS, [4, 5, "."], [4, 6, "O"], [1, 3, "O"], [2, 2, "O"], [2, 4, "."]]),
        vez: PRETO,
        certos: ["4,4", "2,4"],
        leve: false,
    },
];

/**
 * O lance da busca como texto ("linha,coluna" ou "passe").
 * @param {{ ponto: number, linha: number, coluna: number }} resultado
 */
const lanceEmTexto = resultado => resultado.ponto === PASSE ? "passe" : `${resultado.linha},${resultado.coluna}`;

for (const posicao of POSICOES.filter(p => PESADO || p.leve)) {
    teste(`Busca: ${posicao.nome}`, () => {
        for (const semente of PESADO ? [1, 2, 3] : [1]) {
            const motor = motorCom(posicao.linhas, posicao.vez);
            const resultado = buscar(motor, { playouts: PESADO ? 1500 : 300, semente });
            const lance = lanceEmTexto(resultado);
            const resumo = `semente ${semente}: ${lance} (${resultado.melhores.map(m => `${lanceEmTexto(m)} ${m.visitas}`).join(", ")})`;
            if (posicao.certos && !posicao.certos.includes(lance)) {
                throw new Error(`esperado ${posicao.certos.join(" ou ")}; ${resumo}`);
            }
            if (posicao.errados && (posicao.errados.includes(lance) || resultado.taxa <= 0.5)) {
                throw new Error(`lance ruim; ${resumo}`);
            }
        }
    });
}

teste("Busca: o motor volta como estava e a mesma semente dá o mesmo lance", () => {
    const motor = motorCom(comMudancas(BASE_9, PRESAS), PRETO);
    motor.jogar(motor.ponto(0, 0));
    motor.desfazer();
    const antes = { chave: motor.chave, lances: motor.lances, vez: motor.vez, ultimo: motor.ultimo };
    const primeira = buscar(motor, { playouts: 200, semente: 9 });
    igual(motor.chave, antes.chave, "hash");
    igual(motor.lances, antes.lances, "lances na pilha");
    igual(motor.vez, antes.vez, "vez");
    igual(motor.ultimo, antes.ultimo, "último lance");
    const segunda = buscar(motor, { playouts: 200, semente: 9 });
    igual(lanceEmTexto(segunda), lanceEmTexto(primeira), "mesmo lance");
    igual(segunda.melhores.map(m => m.visitas).join(), primeira.melhores.map(m => m.visitas).join(), "mesmas visitas");
    igual(primeira.playouts, 200, "200 playouts");
});

teste("Busca: o limite de tempo para a busca (relógio de mentira)", () => {
    let relogio = 0;
    // Cada leitura do relógio anda 1 ms; a busca lê a cada 16 playouts.
    const resultado = buscar(new Motor(9), { playouts: 100000, milissegundos: 3, agora: () => relogio++ });
    igual(resultado.playouts > 0 && resultado.playouts <= 64, true, `parou cedo (${resultado.playouts} playouts)`);
});

teste("Busca: respeita o superko (não escolhe lance que repete posição)", () => {
    // Ko: o branco acabou de capturar em (1,2); o preto não pode retomar em (1,1) na hora.
    const motor = motorCom([".XO......", "X.XO.....", ".XO......", ".........", ".........", ".........", ".........", ".........", "........."], BRANCO);
    igual(motor.jogar(motor.ponto(1, 1)), true, "branco captura no ko");
    igual(motor.podeJogar(motor.ponto(1, 2)), false, "retomar é proibido");
    const resultado = buscar(motor, { playouts: 200 });
    igual(resultado.melhores.some(m => lanceEmTexto(m) === "1,2"), false, "a retomada nem aparece");
});

teste("Busca: notas de partida (captura sobe, auto-atari desce)", () => {
    const motor = motorCom(comMudancas(BASE_9, PRESAS), PRETO);
    const captura = notaDePartida(motor, motor.ponto(4, 4));
    const comum = notaDePartida(motor, motor.ponto(1, 1));
    if (!captura || !comum) {
        throw new Error("lances permitidos sem nota");
    }
    igual(captura.vitorias / captura.visitas > comum.vitorias / comum.visitas, true, "capturar começa melhor");
    const atari = motorCom([".........", "...O.....", "..O.O....", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    const autoAtari = notaDePartida(atari, atari.ponto(2, 3));
    igual(autoAtari?.vitorias, PRIORS.igual / 2, "auto-atari: só as vitórias da nota igual");
    igual((autoAtari?.visitas ?? 0) >= PRIORS.igual + PRIORS.autoAtari, true, "e derrotas a mais");
    igual(notaDePartida(motor, motor.ponto(0, 4)), null, "ponto ocupado: sem nota");
});

if (PESADO) {
    // Medida: playouts por segundo com as heurísticas, no 9x9 e no 19x19.
    // Número fixo de playouts, e não "até passar 1 segundo": no Chrome sem
    // janela do rodar-testes.ps1 (--virtual-time-budget) o relógio da
    // página pode parar, e o laço por tempo nunca terminaria (etapa 18a).
    const medir = (/** @type {number} */ tamanho, /** @type {number} */ quantos) => {
        const motor = new Motor(tamanho);
        const sortear = criarSorteio(3);
        const inicio = performance.now();
        for (let feitos = 0; feitos < quantos; feitos++) {
            const antes = motor.lances;
            while (!motor.fim && motor.lances - antes < 3 * tamanho * tamanho) {
                lanceDoPlayout(motor, sortear);
            }
            motor.saldoDeArea();
            while (motor.lances > antes) {
                motor.desfazer();
            }
        }
        const segundos = (performance.now() - inicio) / 1000;
        return segundos > 0 ? `≈${Math.round(quantos / segundos).toLocaleString("pt-BR")}/s` : "(relógio parado, sem medida)";
    };
    const medida = document.createElement("li");
    medida.className = "medida";
    medida.id = "velocidadeDaBusca";
    medida.textContent = `Playouts com heurísticas: ${medir(9, 4000)} no 9x9 e ${medir(19, 1000)} no 19x19.`;
    document.getElementById("lista")?.appendChild(medida);
}

export const resultado = { passou, falhou };
