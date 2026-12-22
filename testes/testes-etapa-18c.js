// @ts-check
// testes-etapa-18c.js - Testes da partida contra o computador
// (js/computador.js), com um adversário de mentira que responde quando o
// teste manda. O testes.js importa este arquivo no fim.

import { DESCRICAO_DO_NIVEL, TurnoDoComputador, comOComputador, podeDesfazerContraOComputador, trocarCores } from "../js/computador.js";
import { NIVEIS } from "../js/niveis.js";
import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO, criarJogo, desfazer, desistir, jogar } from "../js/regras.js";

/** @typedef {import("../js/busca.js").ResultadoDaBusca} ResultadoDaBusca */
/** @typedef {import("../js/regras.js").Jogo} Jogo */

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
        item.textContent = "OK - [18c] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [18c] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

/** @type {(linha: number, coluna: number) => ResultadoDaBusca} */
const lance = (linha, coluna) => ({ ponto: 0, linha, coluna, visitas: 1, taxa: 0.5, playouts: 1, nos: 1, melhores: [] });

/** Deixa as promessas pendentes andarem. */
const respirar = () => new Promise(resolver => setTimeout(resolver, 5));

/**
 * Um turno com adversário de mentira. De propósito, cancelar NÃO solta a
 * resposta: assim os testes provam que uma resposta atrasada é ignorada.
 * @param {Jogo} jogo
 */
function montar(jogo) {
    /** @type {{ resolve: (r: ResultadoDaBusca | null) => void, reject: (e: Error) => void }[]} */
    const pedidos = [];
    const conta = { cancelados: 0, mudancas: 0 };
    const turno = new TurnoDoComputador({
        quemPensa: {
            pensar: () => new Promise((resolve, reject) => { pedidos.push({ resolve, reject }); }),
            cancelar: () => { conta.cancelados++; },
        },
        jogar: ({ linha, coluna }) => jogar(jogo, linha, coluna),
        aoMudar: () => { conta.mudancas++; },
        pausa: 0,
    });
    return { turno, pedidos, conta };
}

await teste("Um pedido por posição, e o lance entra no tabuleiro", async () => {
    const jogo = criarJogo(9);
    const { turno, pedidos, conta } = montar(jogo);
    turno.acompanhar(jogo, 1);
    turno.acompanhar(jogo, 1);
    igual(pedidos.length, 1, "redesenhar não pede de novo");
    pedidos[0].resolve(lance(4, 4));
    await respirar();
    igual(jogo.tabuleiro[4][4], PRETO, "a pedra foi posta");
    igual(conta.mudancas, 1, "a tela foi avisada");
    igual(turno.falhou, false, "sem falha");
});

await teste("Desfazer enquanto ele pensa: a resposta atrasada não vira lance fantasma", async () => {
    const jogo = criarJogo(9);
    jogar(jogo, 2, 2);
    const { turno, pedidos, conta } = montar(jogo);
    turno.acompanhar(jogo, 1);
    desfazer(jogo);
    turno.acompanhar(null, 1);
    igual(conta.cancelados, 1, "cancelou");
    // O jogador joga em outro ponto: mesmo número de lances, pedido novo.
    jogar(jogo, 6, 6);
    turno.acompanhar(jogo, 1);
    pedidos[0].resolve(lance(4, 4));
    await respirar();
    igual(jogo.lances.length, 1, "a resposta velha foi ignorada");
    pedidos[1].resolve(lance(3, 3));
    await respirar();
    igual(jogo.tabuleiro[3][3], BRANCO, "a resposta nova vale");
});

await teste("Desistir ou trocar de partida enquanto ele pensa não deixa lance", async () => {
    const jogo = criarJogo(9);
    const { turno, pedidos } = montar(jogo);
    turno.acompanhar(jogo, 1);
    desistir(jogo, BRANCO);
    turno.acompanhar(null, 1);
    pedidos[0].resolve(lance(4, 4));
    await respirar();
    igual(jogo.lances.length, 0, "nenhum lance na partida acabada");

    const outra = criarJogo(9);
    const segundo = montar(outra);
    segundo.turno.acompanhar(jogo, 1);
    segundo.turno.acompanhar(outra, 1);
    segundo.pedidos[0].resolve(lance(4, 4));
    await respirar();
    igual(outra.lances.length, 0, "a resposta da partida velha não entra na nova");
});

await teste("Falha: avisa uma vez, não insiste sozinho e tenta de novo a pedido", async () => {
    const jogo = criarJogo(9);
    const { turno, pedidos, conta } = montar(jogo);
    turno.acompanhar(jogo, 1);
    pedidos[0].reject(new Error("de propósito"));
    await respirar();
    igual(turno.falhou, true, "falhou");
    igual(conta.mudancas, 1, "a tela foi avisada");
    turno.acompanhar(jogo, 1);
    igual(pedidos.length, 1, "não pede de novo sozinho");
    turno.tentarDeNovo();
    turno.acompanhar(jogo, 1);
    igual(pedidos.length, 2, "pede de novo");
    pedidos[1].resolve(lance(4, 4));
    await respirar();
    igual(turno.falhou, false, "recuperou");
    igual(jogo.lances.length, 1, "jogou");
});

await teste("Lance recusado pelas regras conta como falha", async () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    const { turno, pedidos } = montar(jogo);
    turno.acompanhar(jogo, 1);
    pedidos[0].resolve(lance(4, 4));
    await respirar();
    igual(turno.falhou, true, "ponto ocupado");
    igual(jogo.lances.length, 1, "nada mudou");
});

await teste("Desfazer contra o computador só com lance do jogador", () => {
    const jogo = criarJogo(9);
    igual(podeDesfazerContraOComputador(jogo, PRETO), false, "partida vazia");
    jogar(jogo, 4, 4);
    igual(podeDesfazerContraOComputador(jogo, PRETO), false, "só a abertura do computador");
    igual(podeDesfazerContraOComputador(jogo, BRANCO), true, "lance do jogador de Preto");
    jogar(jogo, 2, 2);
    igual(podeDesfazerContraOComputador(jogo, PRETO), true, "o jogador de Branco já jogou");
});

await teste("O nome Computador entra só na cor dele, sem mudar o que está guardado", () => {
    const jogadores = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana" }, [BRANCO]: { nome: "Beto" } }));
    const naPartida = comOComputador(jogadores, BRANCO);
    igual(naPartida[BRANCO].nome, "Computador", "cor do computador");
    igual(naPartida[BRANCO].personagem, jogadores[BRANCO].personagem, "o personagem fica");
    igual(naPartida[PRETO].nome, "Ana", "o jogador");
    igual(jogadores[BRANCO].nome, "Beto", "o guardado não muda");
});

await teste("Trocar de cor não mexe nos jogadores de uma partida aberta ou salva", () => {
    const daPartida = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana" }, [BRANCO]: { nome: "Beto" } }));
    const antes = JSON.stringify(daPartida);
    const trocados = trocarCores(daPartida);
    igual(trocados[BRANCO].nome, "Ana", "o nome vai junto");
    igual(trocados[BRANCO].personagem, daPartida[PRETO].personagem, "o personagem vai junto");
    trocados[BRANCO].nome = "Outra";
    trocados[PRETO].personagem = "outro";
    igual(JSON.stringify(daPartida), antes, "é uma cópia");
});

await teste("Todo nível tem descrição", () => {
    igual(Object.keys(DESCRICAO_DO_NIVEL).join(), Object.keys(NIVEIS).join(), "mesmos níveis");
});

export const resultado = { passou, falhou };
