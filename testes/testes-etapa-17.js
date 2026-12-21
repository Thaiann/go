// @ts-check
// testes-etapa-17.js - Testes da etapa 17 escritos pelo subagente testador
// (dados antigos com repetição de posição, superko em regras.js, motor
// rápido em js/motor.js). O testes.js importa este arquivo no fim e soma
// o resultado no resumo dele.

import { Motor } from "../js/motor.js";
import { BRANCO, PRETO, VAZIO, avaliarJogada, calcularPontos, continuarJogando, criarJogo, desfazer, fazerLance, jogar, passar, refazerLances, tabuleiroEmTexto, temJogadaPermitida } from "../js/regras.js";
import { gerarSgf, importarSgf } from "../js/sgf.js";

/** @typedef {import("../js/regras.js").Cor} Cor */
/** @typedef {import("../js/regras.js").Jogo} Jogo */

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
        item.textContent = "OK - [testador] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
 * X = preto, O = branco, . = vazio.
 * @param {string[]} linhas
 * @param {Cor} vez
 * @param {number} [tamanho]
 * @returns {Jogo}
 */
function montarPosicao(linhas, vez, tamanho = 9) {
    const jogo = criarJogo(tamanho);
    linhas.forEach((texto, linha) => {
        [...texto].forEach((letra, coluna) => {
            if (letra === "X" || letra === "O") {
                jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : BRANCO;
            }
        });
    });
    jogo.vez = vez;
    return jogo;
}

/**
 * O tabuleiro do motor em texto, no mesmo formato de tabuleiroEmTexto.
 * @param {Motor} motor
 */
function textoDoMotor(motor) {
    /** @type {number[][]} */
    const linhas = [];
    for (let linha = 0; linha < motor.tamanho; linha++) {
        linhas.push([]);
        for (let coluna = 0; coluna < motor.tamanho; coluna++) {
            linhas[linha].push(motor.cor(motor.ponto(linha, coluna)));
        }
    }
    return linhas.map(linha => linha.join("")).join("/");
}

// ---------------------------------------------------------------
// Dados antigos: partida salva ANTES da etapa 17 (só ko simples).
// Do tabuleiro vazio: as pedras do ko triplo postas uma a uma (com um
// passe do preto para acertar a vez), o ciclo de 5 capturas e o 6º lance,
// que o ko simples deixava e o superko proíbe. Depois, mais um lance.
// ---------------------------------------------------------------

/** @returns {Jogo} A partida como o localStorage da versão antiga guardou. */
function partidaSalvaAntigaComCiclo() {
    const pretas = [[1, 1], [1, 6], [2, 0], [2, 5], [2, 7], [3, 1], [3, 6], [5, 1], [6, 0], [7, 1]];
    const brancas = [[1, 2], [1, 7], [2, 1], [2, 3], [2, 8], [3, 2], [3, 7], [5, 2], [6, 1], [6, 3], [7, 2]];
    const jogo = criarJogo(9);
    pretas.forEach(([linha, coluna], i) => {
        igual(jogar(jogo, linha, coluna), "", `montagem: preta ${i + 1}`);
        igual(jogar(jogo, brancas[i][0], brancas[i][1]), "", `montagem: branca ${i + 1}`);
    });
    igual(passar(jogo), "", "montagem: preto passa");
    igual(jogar(jogo, 7, 2), "", "montagem: última branca");
    for (const [linha, coluna] of [[2, 2], [2, 6], [6, 2], [2, 1], [2, 7]]) {
        igual(jogar(jogo, linha, coluna), "", `ciclo ${linha},${coluna}`);
    }
    // A versão antiga só olhava o ko simples (posicaoAnterior): sem o
    // histórico, o jogar de hoje faz exatamente isso.
    const historico = jogo.historico;
    jogo.historico = [];
    igual(jogar(jogo, 6, 1), "", "6º lance do ciclo, permitido na versão antiga");
    jogo.historico = [...historico, ...jogo.historico];
    igual(jogar(jogo, 8, 8), "", "lance depois do ciclo");
    // Como volta do localStorage (JSON).
    return JSON.parse(JSON.stringify(jogo));
}

teste("Dados antigos: a revisão (refazerLances) refaz uma partida salva antes do superko", () => {
    const salvo = partidaSalvaAntigaComCiclo();
    igual(salvo.lances.length, 29, "a partida salva tem 29 lances");
    const { jogo, motivo } = refazerLances(9, salvo.lances, salvo.lances.length);
    igual(motivo, "", "refazerLances não deveria parar no meio da partida salva");
    igual(tabuleiroEmTexto(jogo.tabuleiro), tabuleiroEmTexto(salvo.tabuleiro), "o último lance da revisão mostra o tabuleiro salvo");
});

teste("Dados antigos: Motor.doJogo abre uma partida salva antes do superko", () => {
    const salvo = partidaSalvaAntigaComCiclo();
    /** @type {Motor | null} */
    let motor = null;
    try {
        motor = Motor.doJogo(salvo);
    } catch (erro) {
        throw new Error("Motor.doJogo lançou: " + (erro instanceof Error ? erro.message : String(erro)));
    }
    igual(textoDoMotor(motor), tabuleiroEmTexto(salvo.tabuleiro), "o motor tem as pedras da partida salva");
    igual(motor.vez, salvo.vez, "vez");
});

teste("Dados antigos: o .sgf exportado de uma partida salva antes do superko abre de novo", () => {
    const salvo = partidaSalvaAntigaComCiclo();
    /** @type {string} */
    let erro = "";
    try {
        const { jogo } = importarSgf(gerarSgf(salvo));
        igual(jogo.lances.length, salvo.lances.length, "todos os lances");
    } catch (e) {
        erro = e instanceof Error ? e.message : String(e);
    }
    igual(erro, "", "importarSgf(gerarSgf(partida salva))");
});

// ---------------------------------------------------------------
// Casos que passaram, mas não tinham teste
// ---------------------------------------------------------------

teste("Superko: temJogadaPermitida é false quando só o superko impede (2x2)", () => {
    // B a1, W b1, B a2, W b2 (captura as pretas), B a1, W a2 (captura a preta):
    // o único ponto vazio (0,0) recriaria a posição depois do 1º lance.
    const jogo = criarJogo(2);
    for (const [linha, coluna] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 0], [1, 0]]) {
        igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`);
    }
    igual(avaliarJogada(jogo, 0, 0).motivo.startsWith("Superko"), true, "(0,0) só é proibido pelo superko");
    igual(temJogadaPermitida(jogo), false, "nenhuma jogada permitida: o preto tem que passar");
    igual(avaliarJogada({ ...jogo, historico: [] }, 0, 0).motivo, "", "sem a memória da partida, (0,0) seria permitido");
    const motor = Motor.doJogo(jogo);
    igual(motor.podeJogar(motor.ponto(0, 0)), false, "o motor concorda");
});

teste("Motor: carregar de novo depois de lances é igual a um motor novo", () => {
    const motor = new Motor(9);
    for (const [linha, coluna] of [[2, 2], [3, 3], [2, 3], [3, 2], [4, 4], [0, 0]]) {
        motor.jogar(motor.ponto(linha, coluna));
    }
    const posicao = montarPosicao(["", ".XO......", "XO.O.....", ".XO......"], PRETO);
    motor.carregar(posicao.tabuleiro, PRETO);
    motor.carregar(posicao.tabuleiro, PRETO);
    const novo = new Motor(9);
    novo.carregar(posicao.tabuleiro, PRETO);
    igual(motor.chave, novo.chave, "mesmo hash");
    igual(motor.lances, 0, "sem lances para desfazer");
    igual(motor.desfazer(), false, "desfazer não volta para antes do carregar");
    igual(motor.liberdadesDe(motor.ponto(2, 1)), 1, "a branca do ko com 1 liberdade");
    igual(motor.jogar(motor.ponto(2, 2)), true, "preto toma o ko");
    igual(motor.jogar(motor.ponto(2, 1)), false, "branco não retoma na hora");
    igual(motor.desfazer(), true, "desfaz a tomada");
    igual(motor.chave, novo.chave, "hash do carregar");
});

teste("Motor.doJogo: cores repetidas, passes, contagem retomada e desfazer", () => {
    const jogo = criarJogo(9);
    igual(fazerLance(jogo, { cor: PRETO, linha: 0, coluna: 0 }), "", "preto");
    igual(fazerLance(jogo, { cor: PRETO, linha: 0, coluna: 1 }), "", "preto de novo (.sgf)");
    igual(fazerLance(jogo, { cor: BRANCO, passe: true }), "", "branco passa");
    igual(fazerLance(jogo, { cor: PRETO, passe: true }), "", "preto passa: contagem");
    igual(continuarJogando(jogo), "", "continuar jogando");
    igual(jogar(jogo, 1, 0), "", "branco joga");
    igual(jogar(jogo, 4, 4), "", "preto joga");
    igual(desfazer(jogo), "", "desfaz o preto");
    const motor = Motor.doJogo(jogo);
    igual(motor.lances, jogo.lances.length, "um lance do motor por lance do jogo");
    igual(textoDoMotor(motor), tabuleiroEmTexto(jogo.tabuleiro), "mesmas pedras");
    igual(motor.vez, jogo.vez, "mesma vez");
    igual(motor.passesSeguidos, 0, "passes zerados pela pedra depois da contagem");
    for (let linha = 0; linha < 9; linha++) {
        for (let coluna = 0; coluna < 9; coluna++) {
            const ponto = motor.ponto(linha, coluna);
            const noMotor = motor.cor(ponto) === VAZIO && motor.podeJogar(ponto);
            igual(noMotor, avaliarJogada(jogo, linha, coluna).motivo === "", `ponto ${linha},${coluna}`);
        }
    }
});

teste("Motor.doJogo: histórico salvo por versão antiga (cópias com historico/lances null)", () => {
    const jogo = criarJogo(9);
    igual(jogar(jogo, 4, 4), "", "preto");
    igual(jogar(jogo, 3, 3), "", "branco");
    const salvo = JSON.parse(JSON.stringify(jogo));
    for (const copia of salvo.historico) {
        copia.historico = null;
        copia.lances = null;
    }
    const motor = Motor.doJogo(salvo);
    igual(motor.lances, 2, "dois lances");
    igual(textoDoMotor(motor), tabuleiroEmTexto(salvo.tabuleiro), "mesmas pedras");
});

teste("Motor: liberdadesDe e ehOlhoDe na borda, no canto e fora do tabuleiro", () => {
    const motor = new Motor(9);
    motor.carregar(montarPosicao([".X.......", "X........"], PRETO).tabuleiro, PRETO);
    igual(motor.ehOlhoDe(motor.ponto(0, 0), PRETO), true, "canto cercado pelo preto é olho do preto");
    igual(motor.ehOlhoDe(motor.ponto(0, 0), BRANCO), false, "e não é do branco");
    igual(motor.ehOlhoDe(motor.ponto(8, 8), PRETO), false, "canto vazio sem pedras não é olho");
    igual(motor.ehOlhoDe(0, PRETO), false, "a borda não é olho");
    igual(motor.liberdadesDe(motor.ponto(0, 1)), 3, "pedra da borda: 3 liberdades");
    igual(motor.liberdadesDe(0), 0, "borda: 0");
    igual(motor.liberdadesDe(-1), 0, "fora do array: 0");
    igual(motor.jogar(-1), false, "PASSE não é ponto");
    igual(motor.jogar(motor.total + 3), false, "fora do array");
    igual(motor.jogar(0), false, "na borda");
    igual(motor.lances, 0, "nada mudou");
});

teste("Motor: contarArea com seki e região neutra igual a calcularPontos", () => {
    const jogo = montarPosicao([
        ".XO.O....",
        "XXOOO....",
        "OOO......",
        "........."
    ], PRETO);
    const motor = new Motor(9);
    motor.carregar(jogo.tabuleiro, PRETO);
    const { area } = motor.contarArea();
    const pontos = calcularPontos({ ...jogo, mortas: {} });
    igual(area[PRETO], pontos.total[PRETO], "preto");
    igual(area[BRANCO] + 7.5, pontos.total[BRANCO], "branco");
    const vazio = new Motor(9).contarArea();
    igual(vazio.area[PRETO] + vazio.area[BRANCO], 0, "tabuleiro vazio: ninguém tem área");
});

teste("Motor: partida longa no 19x19 (20.000 lances) desfaz tudo e volta ao hash 0", () => {
    const motor = new Motor(19);
    let estado = 7;
    const sortear = () => (estado = (Math.imul(estado, 1103515245) + 12345) >>> 0) / 2 ** 32;
    while (motor.lances < 20000) {
        const ponto = motor.ponto(Math.floor(sortear() * 19), Math.floor(sortear() * 19));
        if (motor.ehOlhoDe(ponto, motor.vez) || !motor.jogar(ponto)) {
            if (sortear() < 0.01) {
                motor.passar();
            }
        }
    }
    let desfeitos = 0;
    while (motor.desfazer()) {
        desfeitos++;
    }
    igual(desfeitos, 20000, "desfez todos");
    igual(motor.chave, 0, "hash do tabuleiro vazio");
    const { pedras } = motor.contarArea();
    igual(pedras[PRETO] + pedras[BRANCO], 0, "tabuleiro vazio");
});

// Quantos passaram e falharam: o testes.js importa este arquivo no fim
// e soma no resumo dele. (Se este arquivo não carregar, o testes.js não
// chega ao resumo, e o rodar-testes.ps1 acusa a página quebrada.)
export const resultado = { passou, falhou };
