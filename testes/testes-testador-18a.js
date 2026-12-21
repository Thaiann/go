// @ts-check
// testes-testador-18a.js - Testes da etapa 18a escritos pelo subagente
// testador: casos-limite e achados da busca (js/busca.js), das
// heurísticas (js/heuristicas.js) e do motor (js/motor.js).
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// Cada teste com P1, P2 ou P3 no nome foi um achado do testador, já corrigido: ficam como testes de regressão.

import { buscar } from "../js/busca.js";
import { criarSorteio, ehAutoAtari, ehOlhoVerdadeiro, lanceDoPlayout, lancesDeAtari } from "../js/heuristicas.js";
import { Motor, PASSE } from "../js/motor.js";
import { BRANCO, PRETO, VAZIO, continuarJogando, criarJogo, fazerLance, jogar, passar } from "../js/regras.js";

/** @typedef {import("../js/regras.js").Cor} Cor */

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void} funcao
 */
function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    try {
        funcao();
        item.className = "passou";
        item.textContent = "OK - [testador 18a] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 18a] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
 * Motor com a posição desenhada: X = preto, O = branco, "." vazio.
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
 * Tudo o que dá para ler do motor de fora, como texto: casas, hash,
 * pilha, vez, passes, capturas, último lance, quais pontos a vez pode
 * jogar (memória do superko) e as liberdades de cada pedra.
 * @param {Motor} motor
 */
function retrato(motor) {
    /** @type {(number | string)[]} */
    const partes = [motor.chave, motor.lances, motor.vez, motor.passesSeguidos, motor.capturas[PRETO], motor.capturas[BRANCO], motor.ultimo];
    for (let ponto = 0; ponto < motor.total; ponto++) {
        const casa = motor.cor(ponto);
        if (casa === VAZIO) {
            partes.push(motor.podeJogar(ponto) ? "p" : "n");
        } else if (casa === PRETO || casa === BRANCO) {
            partes.push(`${casa}:${motor.liberdadesDe(ponto)}:${motor.tamanhoDoGrupo(ponto)}`);
        }
    }
    return partes.join(",");
}

/** @param {{ ponto: number, linha: number, coluna: number }} r */
const lanceEmTexto = r => r.ponto === PASSE ? "passe" : `${r.linha},${r.coluna}`;

// ---------------------------------------------------------------
// Achados do testador (já corrigidos; testes de regressão)
// ---------------------------------------------------------------

teste("P1 Busca: em seki, passa em vez de encher a liberdade comum (a árvore nunca oferece o passe)", () => {
    // Seki no 5x5: o grupo preto tem um olho em (0,0) e o branco um em (0,4);
    // os dois dividem a liberdade (2,2). Se o preto enche (2,2), fica só com
    // o olho e o branco captura as 14 pedras jogando em (0,0). O certo é
    // passar (preto 14 x branco 10 sem komi). O único lance do preto que
    // não é o próprio olho é (2,2), e a expansão só cria o passe quando
    // não há nenhum outro lance.
    const motor = motorCom([".XXO.", "XXXOO", "XX.OO", "XXXOO", "XXXOO"], PRETO);
    const resultado = buscar(motor, { playouts: 300, komi: 0 });
    igual(lanceEmTexto(resultado), "passe", `lance escolhido (taxa ${resultado.taxa.toFixed(2)})`);
});

teste("P1 Motor.doJogo: depois de \"continuar jogando\" a partida não está no fim e a busca trabalha", () => {
    // Dois passes levam à contagem; "continuar jogando" zera os passes no
    // jogo. O motor refaz os dois passes e fica com passesSeguidos = 2:
    // motor.fim é true e a busca não desce na árvore (0 visitas por lance).
    const jogo = criarJogo(9);
    igual(jogar(jogo, 4, 4), "", "preto joga");
    igual(jogar(jogo, 2, 2), "", "branco joga");
    igual(passar(jogo), "", "preto passa");
    igual(passar(jogo), "", "branco passa: contagem");
    igual(continuarJogando(jogo), "", "continuar jogando");
    const motor = Motor.doJogo(jogo);
    igual(motor.passesSeguidos, jogo.passesSeguidos, "passes seguidos iguais aos do jogo");
    igual(motor.fim, false, "o motor não acha que a partida acabou");
    const resultado = buscar(motor, { playouts: 100 });
    igual(resultado.visitas > 0, true, `o lance escolhido teve playouts de verdade (${lanceEmTexto(resultado)}, ${resultado.visitas} visitas)`);
});

teste("P2 Playout: o lance ao acaso não favorece as casas logo depois da borda (canto 0,0)", () => {
    // No tabuleiro vazio o lance do playout é o passo 3 (ao acaso): começa
    // num índice sorteado do array com borda e anda até a 1ª casa vazia.
    // Assim (0,0) recebe os índices de borda antes dele e, dando a volta,
    // os do fim do array (25/121); a coluna 0 recebe 3/121, contra 1/121
    // das outras casas. O RAVE herda o
    // viés (as casas da 2ª linha/coluna de cima e da esquerda ficam com
    // taxa AMAF maior), e a busca no 9x9 vazio escolhe a 2ª linha.
    const sortear = criarSorteio(4);
    const motor = new Motor(9);
    const contagem = new Map();
    for (let vez = 0; vez < 8100; vez++) {
        const ponto = lanceDoPlayout(motor, sortear);
        contagem.set(ponto, (contagem.get(ponto) ?? 0) + 1);
        motor.desfazer();
    }
    const canto = contagem.get(motor.ponto(0, 0)) ?? 0;
    const outroCanto = contagem.get(motor.ponto(8, 8)) ?? 0;
    const meio = contagem.get(motor.ponto(4, 4)) ?? 0;
    // Uniforme: cerca de 100 cada (8.100 / 81).
    igual(canto < 2 * Math.max(outroCanto, meio, 1), true, `(0,0) ${canto} vezes, (8,8) ${outroCanto}, (4,4) ${meio}`);
});

teste("P2 Busca: no 9x9 vazio não abre na 1ª nem na 2ª linha (semente 1, 1.000 playouts)", () => {
    const resultado = buscar(new Motor(9), { playouts: 1000, semente: 1 });
    const distancia = Math.min(resultado.linha, resultado.coluna, 8 - resultado.linha, 8 - resultado.coluna);
    const resumo = resultado.melhores.map(m => `${lanceEmTexto(m)} ${m.visitas}`).join(", ");
    igual(distancia >= 2, true, `abertura ${lanceEmTexto(resultado)} (${resumo})`);
});

teste("P3 Busca: com a partida no fim (dois passes) devolve o passe sem playouts", () => {
    const motor = new Motor(9);
    motor.jogar(motor.ponto(4, 4));
    motor.passar();
    motor.passar();
    const resultado = buscar(motor, { playouts: 50 });
    igual(lanceEmTexto(resultado), "passe", "lance");
    igual(resultado.playouts, 0, "playouts");
});

// ---------------------------------------------------------------
// O motor volta exatamente como estava (casos sem teste antes)
// ---------------------------------------------------------------

teste("Busca devolve o motor igual: partida do Motor.doJogo com capturas, ko e passes", () => {
    const jogo = criarJogo(9);
    // Ko em volta de (1,1)/(1,2), com um passe no meio e uma cor repetida (.sgf).
    for (const [linha, coluna] of [[0, 1], [0, 2], [1, 0], [1, 3], [2, 1], [2, 2], [1, 2]]) {
        igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`);
    }
    igual(jogar(jogo, 1, 1), "", "branco captura no ko");
    igual(passar(jogo), "", "preto passa");
    igual(fazerLance(jogo, { cor: BRANCO, linha: 6, coluna: 6 }), "", "branco");
    igual(fazerLance(jogo, { cor: BRANCO, linha: 6, coluna: 7 }), "", "branco de novo");
    const motor = Motor.doJogo(jogo);
    const antes = retrato(motor);
    const primeira = buscar(motor, { playouts: 150, semente: 3 });
    igual(retrato(motor), antes, "motor igual depois da busca");
    const segunda = buscar(motor, { playouts: 150, semente: 3 });
    igual(lanceEmTexto(segunda), lanceEmTexto(primeira), "mesma semente, mesmo lance");
});

teste("Busca devolve o motor igual: o adversário acabou de passar (passesSeguidos = 1)", () => {
    const motor = motorCom([".XO......", "X.XO.....", ".XO......", ".........", ".........", ".........", ".........", ".........", "........."], BRANCO);
    motor.jogar(motor.ponto(1, 1));
    motor.passar();
    const antes = retrato(motor);
    buscar(motor, { playouts: 150 });
    igual(retrato(motor), antes, "motor igual");
});

teste("Busca devolve o motor igual e não quebra no 2x2, 3x3 e 19x19", () => {
    for (const [tamanho, playouts] of [[2, 400], [3, 400], [19, 40]]) {
        const motor = new Motor(tamanho);
        motor.jogar(motor.ponto(0, 0));
        const antes = retrato(motor);
        const resultado = buscar(motor, { playouts });
        igual(retrato(motor), antes, `${tamanho}x${tamanho}: motor igual`);
        igual(resultado.ponto === PASSE || motor.podeJogar(resultado.ponto), true, `${tamanho}x${tamanho}: lance permitido`);
    }
});

teste("Busca: a mesma semente dá o mesmo lance mesmo depois de buscar em outro tamanho", () => {
    // Os arrays de trabalho do heuristicas.js são do módulo e mudam de
    // tamanho com o motor: não podem vazar de uma busca para outra.
    const motor = motorCom([".........", "...X.....", "..XO.....", "...X.....", ".........", ".........", ".........", ".........", "........."], BRANCO);
    const primeira = buscar(motor, { playouts: 200, semente: 5 });
    buscar(new Motor(13), { playouts: 30 });
    buscar(new Motor(19), { playouts: 10 });
    const depois = buscar(motor, { playouts: 200, semente: 5 });
    igual(depois.melhores.map(m => `${lanceEmTexto(m)}:${m.visitas}`).join(" "), primeira.melhores.map(m => `${lanceEmTexto(m)}:${m.visitas}`).join(" "), "mesmos lances e visitas");
});

// ---------------------------------------------------------------
// Heurísticas em bordas, cantos e tabuleiros pequenos
// ---------------------------------------------------------------

teste("Atari no canto e na beira: captura na última liberdade", () => {
    // Branca no canto (0,0) em atari pela preta (0,1): o preto captura em (1,0).
    const canto = motorCom(["OX.......", ".........", ".........", ".........", ".........", ".........", ".........", ".........", "........."], PRETO);
    const saida = new Int32Array(64);
    const quantos = lancesDeAtari(canto, canto.ponto(0, 1), saida);
    igual(quantos >= 1 && [...saida.subarray(0, quantos)].every(p => p === canto.ponto(1, 0)), true, "só (1,0)");
    // Grupo branco grande na beira de baixo (8,0)-(8,5) com a última liberdade em (8,6).
    const beira = motorCom([".........", ".........", ".........", ".........", ".........", ".........", ".........", "XXXXXX...", "OOOOOO..."], BRANCO);
    beira.jogar(beira.ponto(0, 0)); // branco longe
    beira.jogar(beira.ponto(7, 6)); // preto (7,6): o branco fica só com (8,6)
    // Fugir para (8,6) dá só a liberdade (8,7), e nada preto encostado está em atari.
    igual(lancesDeAtari(beira, beira.ponto(7, 6), saida), 0, "grupo grande sem fuga: nada");
});

teste("Atari na beira: fugir pela beira que só dá 1 liberdade não é oferecido; grupo grande foge", () => {
    // Pretas (8,0)-(8,3) em atari (liberdade (8,4)); jogar em (8,4) seria suicídio.
    const presa = motorCom([".........", ".........", ".........", ".........", ".........", ".........", ".........", "OOOOO....", "XXXX.O..."], PRETO);
    const saida = new Int32Array(64);
    igual(lancesDeAtari(presa, presa.ponto(8, 0), saida), 0, "sem fuga");
    // Com (7,4) vazio, fugir para (8,4) dá a liberdade (7,4) só: 1 → também não.
    const umaSo = motorCom([".........", ".........", ".........", ".........", ".........", ".........", ".........", "OOOO.O...", "XXXX.O..."], PRETO);
    igual(lancesDeAtari(umaSo, umaSo.ponto(8, 0), saida), 0, "fuga para 1 liberdade");
    // Sem a branca (8,5), a fuga para (8,4) dá (7,4) e (8,5): oferecida.
    const livre = motorCom([".........", ".........", ".........", ".........", ".........", ".........", ".........", "OOOO.....", "XXXX....."], PRETO);
    const n = lancesDeAtari(livre, livre.ponto(8, 0), saida);
    igual(n >= 1 && [...saida.subarray(0, n)].every(p => p === livre.ponto(8, 4)), true, "foge em (8,4)");
});

teste("Olho verdadeiro e auto-atari no 2x2 e no 3x3", () => {
    const dois = motorCom([".X", "X."], PRETO);
    igual(ehOlhoVerdadeiro(dois, dois.ponto(0, 0), PRETO), true, "2x2: (0,0) olho preto");
    igual(ehOlhoVerdadeiro(dois, dois.ponto(1, 1), PRETO), true, "2x2: (1,1) olho preto");
    igual(ehOlhoVerdadeiro(dois, dois.ponto(0, 0), BRANCO), false, "não é olho do branco");
    // Branco em (0,0) seria suicídio: conta como ruim.
    const brancoDaVez = motorCom([".X", "X."], BRANCO);
    igual(ehAutoAtari(brancoDaVez, brancoDaVez.ponto(0, 0)), true, "2x2: suicídio conta como ruim");
    const tres = motorCom([".X.", "XXX", ".X."], PRETO);
    for (const [l, c] of [[0, 0], [0, 2], [2, 0], [2, 2]]) {
        igual(ehOlhoVerdadeiro(tres, tres.ponto(l, c), PRETO), true, `3x3: canto ${l},${c}`);
    }
});

teste("saldoDeArea = contarArea no 2x2, 13x13 e 19x19 (partidas do playout)", () => {
    const sortear = criarSorteio(17);
    for (const tamanho of [2, 3, 13, 19]) {
        for (let partida = 0; partida < 3; partida++) {
            const motor = new Motor(tamanho);
            while (!motor.fim && motor.lances < 3 * tamanho * tamanho) {
                lanceDoPlayout(motor, sortear);
            }
            const { area } = motor.contarArea();
            igual(motor.saldoDeArea(), area[PRETO] - area[BRANCO], `${tamanho}x${tamanho} partida ${partida}`);
        }
    }
});

export const resultado = { passou, falhou };
