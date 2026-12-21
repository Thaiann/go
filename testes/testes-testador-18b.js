// @ts-check
// testes-testador-18b.js - Testes da etapa 18b escritos pelo subagente
// testador: o passe com a partida "ganha" (js/mortas.js), as pausas da busca
// (js/busca.js) e as corridas do adversário (js/adversario.js).
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// Os testes com P1, P2 ou P3 no nome são achados do testador.

import { Adversario } from "../js/adversario.js";
import { buscar, buscarEmPartes } from "../js/busca.js";
import { Motor, PASSE } from "../js/motor.js";
import { NIVEIS } from "../js/niveis.js";
import { BRANCO, PRETO, continuarJogando, criarJogo, jogar, passar } from "../js/regras.js";

/** @typedef {import("../js/regras.js").Cor} Cor */
/** @typedef {import("../js/adversario.js").Trabalhador} Trabalhador */

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void | Promise<void>} funcao
 */
async function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [testador 18b] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 18b] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
 * Motor com a posição desenhada (X = preto, O = branco, "." vazio), em que o
 * adversário de `cor` acabou de passar: a vez é de `cor`.
 * @param {string[]} linhas
 * @param {Cor} cor
 */
function depoisDoPasse(linhas, cor) {
    const jogo = criarJogo(linhas.length);
    linhas.forEach((texto, linha) => [...texto].forEach((letra, coluna) => {
        if (letra !== ".") {
            jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : BRANCO;
        }
    }));
    const motor = new Motor(linhas.length);
    motor.carregar(jogo.tabuleiro, cor === PRETO ? BRANCO : PRETO);
    motor.passar();
    return motor;
}

/** @param {{ ponto: number, linha: number, coluna: number }} r */
const lanceEmTexto = r => r.ponto === PASSE ? "passe" : `${r.linha},${r.coluna}`;

/** Tudo o que se vê de fora do motor. @param {Motor} motor */
const retrato = motor => [motor.chave, motor.vez, motor.passesSeguidos, motor.lances, motor.ultimo, ...motor.capturas].join();

// ---------------------------------------------------------------
// Passe com um grupo próprio que ainda morre
// ---------------------------------------------------------------
// Dois passes levam à contagem; com "Continuar jogando" a vez é de quem
// passou primeiro. Se ele mata um grupo jogando primeiro, passar joga fora a
// partida que um lance de defesa ganhava.

await teste("P1 Passe: não passa com um grupo de 5 casas (bulky five) que o adversário mata em (0,1)", () => {
    // Preto em (0,1): vive e ganha por 13,5. Branco em (0,1): mata e ganha por 8,5.
    const motor = depoisDoPasse(["...XO.O.O", "..XXOOOOO", "XXXOOOOOO", "OOOOOOOOO", "OOOOOXXXX", "XXXXXX...", ".........", ".........", "........."], PRETO);
    igual(lanceEmTexto(buscar(motor, { playouts: 300 })), "0,1", "o preto tem que defender o grupo do canto");
});

await teste("P1 Passe: posição de partida, o branco tem que jogar (4,7) antes de dar a partida por ganha", () => {
    // Branco em (4,7): ganha por 24,5. Preto em (4,7): ganha o preto, por 1,5.
    const motor = depoisDoPasse(["OX....X..", "OX....X.X", "OX.O..XXO", "OXX.XXXOO", "OOXXXOO..", "O.OOO..OX", ".OOOOOOX.", "O.O.O.OX.", "O.OOOOXX."], BRANCO);
    igual(lanceEmTexto(buscar(motor, { playouts: 300 })), "4,7", "passar deixa o preto matar o grupo da direita");
});

await teste("P1 Passe: posição de partida, o branco não pode passar com o canto de cima em aberto", () => {
    // Branco joga primeiro: ganha por 20,5. Preto joga primeiro, em (0,2): ganha o preto, por 8,5 a 10,5.
    const motor = depoisDoPasse(["...OOOX.X", "OO.XX.XXX", "..OOOXXOO", "OOXO.OO..", ".OXOOOXOO", "XXXOXXXO.", "..XX.XOOX", "XX...XOX.", ".X.XX.XX."], BRANCO);
    igual(lanceEmTexto(buscar(motor, { playouts: 300 })) === "passe", false, "passou");
});

// ---------------------------------------------------------------
// Teto de tempo e pausas
// ---------------------------------------------------------------

await teste("P2 Busca: a estimativa das mortas não pode gastar o tempo todo e deixar a busca sem nenhum playout", () => {
    const motor = new Motor(9);
    motor.jogar(motor.ponto(4, 4));
    motor.jogar(motor.ponto(2, 2));
    motor.passar();
    // Relógio de mentira de um aparelho lento: a 1ª leitura é o começo; a 2ª, já depois da estimativa.
    let leituras = 0;
    const r = buscar(motor, { ...NIVEIS[1], agora: () => leituras++ === 0 ? 0 : NIVEIS[1].milissegundos + 1 });
    igual(r.playouts > 0, true, `escolheu ${lanceEmTexto(r)} com ${r.playouts} playouts`);
});

await teste("Busca em partes depois de um passe: motor igual em toda pausa e o mesmo resultado da busca inteira (9, 13 e 19)", () => {
    for (const tamanho of [9, 13, 19]) {
        const motor = new Motor(tamanho);
        motor.jogar(motor.ponto(2, 2));
        motor.jogar(motor.ponto(6, 6));
        motor.passar();
        const antes = retrato(motor);
        const playouts = tamanho === 19 ? 32 : 64;
        let relogio = 0;
        const busca = buscarEmPartes(motor, { playouts, semente: 3, fatia: 1, agora: () => relogio++ });
        let pausas = 0;
        let passo = busca.next();
        while (!passo.done) {
            pausas++;
            igual(retrato(motor), antes, `${tamanho}x${tamanho}, pausa ${pausas}`);
            passo = busca.next();
        }
        igual(pausas > 0, true, `${tamanho}x${tamanho}: pausou`);
        igual(retrato(motor), antes, `${tamanho}x${tamanho}, no fim`);
        igual(JSON.stringify(passo.value), JSON.stringify(buscar(motor, { playouts, semente: 3 })), `${tamanho}x${tamanho}: mesmo resultado`);
    }
});

await teste("Continuar jogando depois de dois passes: a busca joga, e um passe novo conta como o primeiro", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    passar(jogo);
    igual(buscar(Motor.doJogo(jogo), { playouts: 20 }).playouts, 0, "na contagem não há o que procurar");
    continuarJogando(jogo);
    const motor = Motor.doJogo(jogo);
    igual(`${motor.fim} ${motor.passesSeguidos}`, "false 0", "a partida continua");
    igual(buscar(motor, { playouts: 20 }).playouts, 20, "a busca roda");
    passar(jogo);
    igual(Motor.doJogo(jogo).passesSeguidos, 1, "um passe só");
});

// ---------------------------------------------------------------
// Adversário: ordens estranhas
// ---------------------------------------------------------------

/** Um Worker de mentira que responde sozinho, com um lance na linha 0. @returns {Trabalhador} */
function trabalhadorPronto() {
    /** @type {Trabalhador} */
    const trabalhador = {
        onmessage: null,
        onerror: null,
        terminate() {},
        postMessage(mensagem) {
            if (mensagem.tipo === "pensar") {
                const lance = { ponto: 12, linha: 0, coluna: 0, visitas: 1, taxa: 1 };
                const resultado = { ...lance, playouts: 1, nos: 1, melhores: [lance] };
                queueMicrotask(() => trabalhador.onmessage?.(new MessageEvent("message", { data: { tipo: "resultado", id: mensagem.id, resultado } })));
            }
        },
    };
    return trabalhador;
}

await teste("Adversário: encerrar durante o preparar não cria Worker, e só o último pedido responde", async () => {
    let criados = 0;
    let soltar = () => {};
    const adversario = new Adversario({
        maximo: 1,
        criar: () => (criados++, trabalhadorPronto()),
        preparar: () => new Promise(resolver => { soltar = () => resolver(undefined); }),
    });
    const primeiro = adversario.pensar(criarJogo(9), 1, 1);
    adversario.encerrar();
    const segundo = adversario.pensar(criarJogo(9), 1, 1);
    adversario.encerrar();
    const terceiro = adversario.pensar(criarJogo(9), 1, 1);
    soltar();
    igual(await primeiro, null, "o 1º caiu");
    igual(await segundo, null, "o 2º caiu");
    igual((await terceiro)?.coluna, 0, "o 3º vale");
    igual(criados, 1, "um Worker só");
    adversario.encerrar();
    adversario.encerrar();
    igual(adversario.pensando, false, "encerrar duas vezes não quebra");
});

await teste("Adversário: se criar o Worker der erro, o pedido falha e o próximo funciona", async () => {
    let tentativas = 0;
    const adversario = new Adversario({
        maximo: 1,
        preparar: async () => {},
        criar: () => {
            if (tentativas++ === 0) {
                throw new Error("sem Worker");
            }
            return trabalhadorPronto();
        },
    });
    let mensagem = "";
    await adversario.pensar(criarJogo(9), 1, 1).catch(erro => { mensagem = String(erro); });
    igual(mensagem.includes("sem Worker") && !adversario.pensando, true, "erro repassado e parou de pensar");
    igual((await adversario.pensar(criarJogo(9), 1, 1))?.coluna, 0, "o próximo pedido");
});

await teste("P3 Adversário: preparar preso (rede que não responde) não deixa o computador pensando para sempre", async () => {
    // Prazo já vencido (folga negativa), como no teste do Worker mudo.
    const adversario = new Adversario({ maximo: 1, folga: -NIVEIS[1].milissegundos, criar: trabalhadorPronto, preparar: () => new Promise(() => {}) });
    const pedido = adversario.pensar(criarJogo(9), 1, 1).then(() => "terminou", () => "terminou");
    const espera = new Promise(resolver => setTimeout(() => resolver("continua pensando"), 100));
    const fim = await Promise.race([pedido, espera]);
    adversario.encerrar();
    igual(fim, "terminou", "depois do prazo");
});

export const resultado = { passou, falhou };
