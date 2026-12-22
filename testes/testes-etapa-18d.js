// @ts-check
// testes-etapa-18d.js - Testes da partida salva contra o computador, da
// escolha guardada e das pedras mortas na contagem (js/salvar.js,
// js/escolha.js, js/contagem.js, js/mortas.js). O testes.js importa no fim.

import { Adversario } from "../js/adversario.js";
import { app } from "../js/app.js";
import { buscar } from "../js/busca.js";
import { comReserva } from "../js/computador.js";
import { SugestaoDeMortas, anotarDiscordancia, esquecerDiscordancia, fecharContagem, mortasDe, pedrasEmDesacordo } from "../js/contagem.js";
import { escolhaEmTexto, lerEscolha, rascunhoAtual, trocarModo, trocarSuaCor } from "../js/escolha.js";
import { chavesMortas } from "../js/mortas.js";
import { Motor } from "../js/motor.js";
import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO, continuarJogando, criarJogo, desfazer, jogar, marcarGrupoMorto, passar, vidaGarantida } from "../js/regras.js";
import { CHAVE_PARTIDA_SALVA, lerPartidaSalva, salvarPartida } from "../js/salvar.js";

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
        item.textContent = "OK - [18d] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [18d] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

/** Deixa as promessas pendentes andarem. */
const respirar = () => new Promise(resolver => setTimeout(resolver, 5));

const dupla = () => lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana", personagem: "raposa" }, [BRANCO]: { nome: "Beto", personagem: "monge" } }));

/**
 * Uma partida 9x9 com as pedras do desenho (X preto, O branco) já postas.
 * @param {string[]} desenho
 */
function posicao(desenho) {
    const jogo = criarJogo(9);
    desenho.forEach((linha, l) => [...linha].forEach((letra, c) => {
        jogo.tabuleiro[l][c] = letra === "X" ? PRETO : letra === "O" ? BRANCO : 0;
    }));
    return jogo;
}

/** Preto à esquerda e branco à direita, com uma branca presa (1,1) e uma preta presa (7,7). */
const COM_MORTAS = [
    "...XO....",
    ".O.XO....",
    "...XO....",
    "XXXXO....",
    "...XOOOOO",
    "...XO....",
    "...XO....",
    "...XO..X.",
    "...XO....",
];

/** @param {string[]} desenho */
function naContagem(desenho) {
    const jogo = posicao(desenho);
    passar(jogo);
    passar(jogo);
    return jogo;
}

/** Roda com o localStorage e o app como estavam no fim. @param {() => void} funcao */
function comPartidaSalva(funcao) {
    const antes = localStorage.getItem(CHAVE_PARTIDA_SALVA);
    const { jogo, computador } = app;
    try {
        funcao();
    } finally {
        Object.assign(app, { jogo, computador });
        antes === null ? localStorage.removeItem(CHAVE_PARTIDA_SALVA) : localStorage.setItem(CHAVE_PARTIDA_SALVA, antes);
    }
}

// ---------------------------------------------------------------
// Partida salva
// ---------------------------------------------------------------

await teste("Partida salva: volta com o mesmo adversário, cor, nível e nomes", () => comPartidaSalva(() => {
    app.jogo = criarJogo(13);
    jogar(app.jogo, 3, 3);
    app.computador = { cor: BRANCO, nivel: 4, jogadores: dupla(), discordou: true };
    salvarPartida();
    const salva = lerPartidaSalva();
    igual(salva?.jogo.lances.length, 1, "lances");
    igual(salva?.jogo.vez, BRANCO, "na vez do computador");
    igual(JSON.stringify(salva?.computador), JSON.stringify(app.computador), "o adversário inteiro");
}));

await teste("Partida salva: a de antes da 18d e a de dois jogadores abrem sem computador", () => comPartidaSalva(() => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo }));
    igual(lerPartidaSalva()?.computador, null, "sem o campo");
    igual(lerPartidaSalva()?.jogo.lances.length, 1, "a partida abre");
    app.jogo = jogo;
    app.computador = null;
    salvarPartida();
    igual(lerPartidaSalva()?.computador, null, "dois jogadores");
}));

await teste("Partida salva: adversário estragado não impede de abrir a partida", () => comPartidaSalva(() => {
    const jogo = criarJogo(9);
    for (const computador of [7, "x", {}, { cor: 3, nivel: 1 }, { cor: 1, nivel: 9 }, { cor: 1, nivel: "2" }]) {
        localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo, computador }));
        igual(lerPartidaSalva()?.computador, null, JSON.stringify(computador));
    }
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo, computador: { cor: 1, nivel: 2 } }));
    igual(lerPartidaSalva()?.computador?.jogadores[PRETO].nome, "", "sem jogadores, valem os padrões");
}));

// ---------------------------------------------------------------
// Escolha na tela "Quem vai jogar?"
// ---------------------------------------------------------------

await teste("Escolha: Branco contra o computador e voltar para dois jogadores não troca os nomes", () => {
    const escolha = lerEscolha(null, dupla());
    trocarModo(escolha, true);
    trocarSuaCor(escolha, BRANCO);
    igual(rascunhoAtual(escolha)[BRANCO].nome, "Ana", "o nome foi para o Branco");
    igual(rascunhoAtual(escolha)[BRANCO].personagem, "raposa", "o personagem também");
    trocarModo(escolha, false);
    igual(JSON.stringify(rascunhoAtual(escolha)), JSON.stringify(dupla()), "dois jogadores como antes");
    trocarModo(escolha, true);
    igual(rascunhoAtual(escolha)[BRANCO].nome, "Ana", "e o do computador continua com a cor escolhida");
});

await teste("Escolha: a cor, depois Voltar e entrar de novo, sem trocar nada", () => {
    // "Voltar" só fecha a tela: a escolha é o mesmo objeto. Escolher a
    // mesma cor de novo não pode trocar os nomes outra vez.
    const escolha = lerEscolha(null, dupla());
    trocarModo(escolha, true);
    trocarSuaCor(escolha, BRANCO);
    const antes = JSON.stringify(escolha);
    trocarSuaCor(escolha, BRANCO);
    trocarModo(escolha, true);
    igual(JSON.stringify(escolha), antes, "nada mudou");
});

await teste("Escolha: o nome digitado antes de escolher o computador vai junto", () => {
    const escolha = lerEscolha(null, lerJogadores(null));
    rascunhoAtual(escolha)[PRETO].nome = "Ana";
    trocarModo(escolha, true);
    igual(rascunhoAtual(escolha)[PRETO].nome, "Ana", "copiado");
});

await teste("Escolha: guarda modo, cor, nível e nomes; o estragado volta ao padrão", () => {
    const escolha = lerEscolha(null, dupla());
    trocarModo(escolha, true);
    trocarSuaCor(escolha, BRANCO);
    escolha.nivel = 5;
    igual(JSON.stringify(lerEscolha(escolhaEmTexto(escolha), dupla())), JSON.stringify(escolha), "ida e volta");
    for (const texto of ["", "{", "null", "7", "[]", JSON.stringify({ suaCor: 5, nivel: 0, contraComputador: "sim", jogadores: 3 })]) {
        const { contraComputador, suaCor, nivel } = lerEscolha(texto, dupla());
        igual(`${contraComputador} ${suaCor} ${nivel}`, `false ${PRETO} 1`, "padrão para " + texto);
    }
});

// ---------------------------------------------------------------
// Pedras mortas
// ---------------------------------------------------------------

await teste("Pedras mortas: acha as presas nos dois lados e nunca marca vida garantida", () => {
    const jogo = naContagem(COM_MORTAS);
    const chaves = chavesMortas(Motor.doJogo({ ...jogo, historico: [], lances: [] }));
    igual(chaves.join(" "), "1,1 7,7", "uma de cada cor");
    const vivas = { ...vidaGarantida(jogo, PRETO), ...vidaGarantida(jogo, BRANCO) };
    igual(chaves.some(chave => vivas[chave]), false, "nenhuma com vida garantida");
});

await teste("Pedras mortas: o que um só marcou é o desacordo", () => {
    igual(pedrasEmDesacordo(mortasDe(["1,1", "2,2"]), ["2,2", "3,3"]).sort().join(" "), "1,1 3,3", "diferença dos dois lados");
    igual(pedrasEmDesacordo({}, []).length, 0, "nada marcado");
});

await teste("Contagem: marcas iguais encerram; diferentes, o computador discorda e nada muda", () => {
    const jogo = naContagem(COM_MORTAS);
    const marcas = ["1,1", "7,7"];
    marcarGrupoMorto(jogo, 1, 1);
    igual(fecharContagem(jogo, BRANCO, marcas, false).discorda, true, "falta uma marca");
    igual(jogo.contagemConfirmada, false, "a contagem segue aberta");
    igual(jogo.acordo[PRETO] || jogo.acordo[BRANCO], false, "ninguém concordou");
    igual(continuarJogando(jogo), "", "dá para continuar jogando");

    const outra = naContagem(COM_MORTAS);
    outra.mortas = mortasDe(marcas);
    igual(JSON.stringify(fecharContagem(outra, BRANCO, marcas, false)), JSON.stringify({ motivo: "", discorda: false }), "concordou");
    igual(outra.contagemConfirmada, true, "encerrou");
});

await teste("Contagem: depois de continuar, só saem as pedras que os dois marcaram", () => {
    const jogo = naContagem(COM_MORTAS);
    // O jogador (Preto) marca a parede branca inteira além da presa: não vale.
    jogo.mortas = mortasDe(["1,1", "0,4", "1,4"]);
    igual(fecharContagem(jogo, BRANCO, ["1,1", "7,7"], true).discorda, false, "não há terceiro impasse");
    igual(Object.keys(jogo.mortas).join(), "1,1", "só a que os dois marcaram");
    igual(jogo.contagemConfirmada, true, "encerrou");
});

await teste("Discordância: voltar para antes dela apaga; depois dela, continua valendo", () => {
    const jogo = naContagem(COM_MORTAS);
    /** @type {import("../js/contagem.js").Discordancia} */
    const partida = {};
    anotarDiscordancia(partida, jogo);
    esquecerDiscordancia(partida, jogo);
    igual(partida.discordou, true, "no mesmo lance, vale");
    // Uma segunda discordância, com mais lances, não troca o lance da primeira.
    continuarJogando(jogo);
    passar(jogo);
    passar(jogo);
    anotarDiscordancia(partida, jogo);
    desfazer(jogo);
    esquecerDiscordancia(partida, jogo);
    igual(partida.discordou, true, "entre as duas, a primeira vale");
    desfazer(jogo);
    desfazer(jogo);
    esquecerDiscordancia(partida, jogo);
    igual(partida.discordou, false, "desfeito o passe, não aconteceu");
    esquecerDiscordancia(null, jogo); // entre dois jogadores, nada a fazer
});

await teste("Contagem: se a conta falhou, vale a marcação do jogador; fora da contagem, nada", () => {
    const jogo = naContagem(COM_MORTAS);
    marcarGrupoMorto(jogo, 1, 1);
    fecharContagem(jogo, BRANCO, null, false);
    igual(jogo.contagemConfirmada && Object.keys(jogo.mortas).join() === "1,1", true, "aceitou");
    igual(fecharContagem(criarJogo(9), BRANCO, [], false).motivo !== "", true, "sem contagem, dá o motivo");
});

/** Uma sugestão com respostas à mão. */
function montarSugestao() {
    /** @type {{ resolve: (m: string[] | null) => void, reject: (e: Error) => void }[]} */
    const pedidos = [];
    /** @type {string[]} */
    const eventos = [];
    const sugestao = new SugestaoDeMortas({
        quemSugere: {
            sugerirMortas: () => new Promise((resolve, reject) => { pedidos.push({ resolve, reject }); }),
            cancelar: () => { eventos.push("cancelou"); },
        },
        aoReceber: (_, marcas) => { eventos.push("recebeu " + marcas.join()); },
        aoMudar: () => { eventos.push("mudou"); },
    });
    return { sugestao, pedidos, eventos };
}

await teste("Sugestão: um pedido por contagem, e sair da tela e voltar não refaz a conta", async () => {
    const jogo = naContagem(COM_MORTAS);
    const { sugestao, pedidos, eventos } = montarSugestao();
    sugestao.acompanhar(jogo);
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 1, "um pedido");
    igual(sugestao.calculando, true, "calculando");
    pedidos[0].resolve(["1,1"]);
    await respirar();
    igual(eventos.join(" | "), "recebeu 1,1 | mudou", "avisou a tela");
    sugestao.acompanhar(null);
    igual(sugestao.marcas, null, "fora da contagem, sem marcas");
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 1, "não refez");
    igual(sugestao.marcas?.join(), "1,1", "as mesmas marcas");
});

await teste("Sugestão: continuar jogando no meio da conta cancela, e a resposta atrasada é ignorada", async () => {
    const jogo = naContagem(COM_MORTAS);
    const { sugestao, pedidos, eventos } = montarSugestao();
    sugestao.acompanhar(jogo);
    sugestao.acompanhar(null);
    pedidos[0].resolve(["1,1"]);
    await respirar();
    igual(eventos.join(), "cancelou", "nada chegou à tela");
    // A mesma partida em outra contagem, com mais lances: conta nova.
    jogo.lances.push({ cor: PRETO, passe: true });
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 2, "pediu de novo");
});

await teste("Sugestão: a falha aparece uma vez, sem insistir; esquecer deixa pedir de novo", async () => {
    const jogo = naContagem(COM_MORTAS);
    const { sugestao, pedidos, eventos } = montarSugestao();
    sugestao.acompanhar(jogo);
    pedidos[0].reject(new Error("de propósito"));
    await respirar();
    igual(sugestao.falhou, true, "falhou");
    igual(eventos.join(), "mudou", "avisou a tela");
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 1, "não insiste");
    sugestao.esquecer(jogo);
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 2, "a pedido, tenta de novo");
});

await teste("Adversário: as pedras mortas vêm de um Worker, e cancelar devolve null", async () => {
    /** @type {any[]} */
    const recebidas = [];
    /** @type {any} */
    const falso = { postMessage: (/** @type {any} */ m) => recebidas.push(m), terminate() {}, onmessage: null, onerror: null };
    const adversario = new Adversario({ maximo: 4, criar: () => falso, preparar: async () => {} });
    const jogo = naContagem(COM_MORTAS);
    const promessa = adversario.sugerirMortas(jogo);
    await respirar();
    igual(recebidas.map(m => m.tipo).join(), "mortas", "um pedido só");
    falso.onmessage({ data: { tipo: "resultado", id: recebidas[0].id, resultado: ["1,1"] } });
    igual((await promessa)?.join(), "1,1", "a lista");
    const outra = adversario.sugerirMortas(jogo);
    adversario.cancelar();
    igual(await outra, null, "cancelado");
});

// ---------------------------------------------------------------
// Depois da discordância, e a reserva do Mestre
// ---------------------------------------------------------------

await teste("Depois da discordância, o computador não passa se precisa capturar as mortas para ganhar", () => {
    // Branco (o computador) só ganha se as pretas presas saírem do tabuleiro.
    const jogo = posicao([
        "...XO....",
        "...XO....",
        "...XO....",
        "...XO....",
        "...XOOOOO",
        "...XO....",
        "...XO.OO.",
        "...XO.OX.",
        "...XO....",
    ]);
    passar(jogo); // Preto passa; é a vez do Branco
    const motor = Motor.doJogo({ ...jogo, historico: [{ tabuleiro: jogo.tabuleiro, vez: PRETO }] });
    const komi = 0;
    igual(buscar(motor, { playouts: 300, semente: 1, komi }).linha, -1, "com acordo, passa: já ganhou");
    igual(buscar(motor, { playouts: 300, semente: 1, komi, tudoVivo: true }).linha >= 0, true, "sem acordo, joga para capturar");
});

await teste("Reserva: só entra se o motor falhar, e fica até o fim da partida", async () => {
    let chamadas = 0;
    let quebrado = false;
    const quemPensa = comReserva({
        pensar: async () => {
            chamadas++;
            if (quebrado) {
                throw new Error("de propósito");
            }
            return { linha: 1, coluna: 1 };
        },
        cancelar() {},
    }, () => null);
    const jogo = criarJogo(9);
    igual((await quemPensa.pensar(jogo, 1))?.linha, 1, "motor");
    quebrado = true;
    igual((await quemPensa.pensar(jogo, 1))?.linha, -1, "a reserva passou");
    await quemPensa.pensar(jogo, 1);
    igual(chamadas, 2, "não espera o motor quebrado de novo");
    quebrado = false;
    igual((await quemPensa.pensar(criarJogo(9), 1))?.linha, 1, "partida nova tenta o motor");
});

await teste("Desfazer na contagem volta à partida e apaga as marcas", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    passar(jogo);
    jogo.mortas = mortasDe(["4,4"]);
    desfazer(jogo);
    igual(`${jogo.fim} ${Object.keys(jogo.mortas).length}`, "false 0", "sem marcas");
});

export const resultado = { passou, falhou };
