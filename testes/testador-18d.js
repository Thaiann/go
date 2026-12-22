// @ts-check
// testador-18d.js - Testes da etapa 18d escritos pelo subagente testador:
// a contagem desfeita e refeita (js/contagem.js), a partida salva estragada
// (js/salvar.js), a busca com tudoVivo (js/busca.js), a dica contra a força
// bruta (js/analise.js) e a página de verdade num iframe (js/tela.js).
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// Os testes com P1, P2 ou P3 no nome são achados do testador, corrigidos na 18d.

import { dicaPara, gruposEmAtari, liberdadesEm, simularLance } from "../js/analise.js";
import { buscar } from "../js/busca.js";
import { SugestaoDeMortas, mortasDe, pedrasEmDesacordo } from "../js/contagem.js";
import { criarSorteio } from "../js/heuristicas.js";
import { Motor } from "../js/motor.js";
import { BRANCO, PRETO, avaliarJogada, criarJogo, desfazer, jogar, passar } from "../js/regras.js";
import { CHAVE_PARTIDA_SALVA, lerPartidaSalva } from "../js/salvar.js";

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
        item.textContent = "OK - [testador 18d] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 18d] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

/** @param {number} [ms] */
const respirar = (ms = 5) => new Promise(resolver => setTimeout(resolver, ms));

/**
 * Espera a condição valer. Cada volta pede um arquivo ao servidor: no Chrome
 * sem janela o relógio é virtual e só para durante um pedido de rede (com
 * setTimeout, o tempo acabaria antes de o Worker de verdade responder).
 * @param {() => boolean} condicao
 * @param {string} oQue
 */
async function esperarAte(condicao, oQue) {
    for (let i = 0; i < 3000; i++) {
        if (condicao()) {
            return;
        }
        await (await fetch(import.meta.url, { cache: "no-store" })).text();
    }
    throw new Error("não aconteceu a tempo: " + oQue);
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

/** Uma partida com o desenho, na vez do Branco. */
function naVezDoBranco() {
    const jogo = criarJogo(9);
    COM_MORTAS.forEach((linha, l) => [...linha].forEach((letra, c) => {
        jogo.tabuleiro[l][c] = letra === "X" ? PRETO : letra === "O" ? BRANCO : 0;
    }));
    jogo.vez = BRANCO;
    return jogo;
}

/** O Branco (o computador) passa e o Preto passa: contagem. */
function contagemPeloPreto() {
    const jogo = naVezDoBranco();
    passar(jogo);
    passar(jogo);
    return jogo;
}

/** Sugestão com as respostas à mão e as marcas indo para o jogo, como em tela.js. */
function montarSugestao() {
    /** @type {((marcas: string[] | null) => void)[]} */
    const pedidos = [];
    const sugestao = new SugestaoDeMortas({
        quemSugere: {
            sugerirMortas: () => new Promise(resolver => { pedidos.push(resolver); }),
            cancelar() {},
        },
        aoReceber: (jogo, marcas) => { jogo.mortas = mortasDe(marcas); },
        aoMudar() {},
    });
    return { sugestao, pedidos };
}

// ---------------------------------------------------------------
// A contagem desfeita e refeita
// ---------------------------------------------------------------

await teste("P1: outra posição com o mesmo número de lances não pode usar as marcas da contagem desfeita", async () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    jogar(jogo, 1, 1);
    passar(jogo);
    passar(jogo);
    const { sugestao, pedidos } = montarSugestao();
    sugestao.acompanhar(jogo);
    pedidos[0](["1,1"]);
    await respirar();
    // Desfaz os dois passes e a pedra (1,1), joga noutro lugar e passa de novo.
    for (let i = 0; i < 3; i++) {
        desfazer(jogo);
        sugestao.acompanhar(null);
    }
    jogar(jogo, 7, 7);
    passar(jogo);
    passar(jogo);
    sugestao.acompanhar(jogo);
    igual(pedidos.length, 2, "pedidos ao Worker (a posição é outra); marcas em uso: " + sugestao.marcas);
});

await teste("P1: desfazer o passe e passar de novo não pode virar discordância", async () => {
    const jogo = contagemPeloPreto();
    const { sugestao, pedidos } = montarSugestao();
    sugestao.acompanhar(jogo);
    pedidos[0](["1,1", "7,7"]);
    await respirar();
    igual(pedrasEmDesacordo(jogo.mortas, sugestao.marcas ?? []).length, 0, "na 1ª contagem, acordo");
    desfazer(jogo);
    sugestao.acompanhar(null);
    passar(jogo);
    sugestao.acompanhar(jogo);
    pedidos[1]?.(["1,1", "7,7"]);
    await respirar();
    igual(pedrasEmDesacordo(jogo.mortas, sugestao.marcas ?? []).join(" "), "", "pedras em desacordo sem ninguém ter mexido nas marcas");
});

await teste("Sugestão: trocar de partida no meio da conta ignora a resposta da partida velha", async () => {
    const velha = contagemPeloPreto();
    const nova = contagemPeloPreto();
    const { sugestao, pedidos } = montarSugestao();
    sugestao.acompanhar(velha);
    sugestao.acompanhar(nova);
    pedidos[0](["1,1"]);
    await respirar();
    igual(Object.keys(velha.mortas).length + Object.keys(nova.mortas).length, 0, "nenhuma marca");
    igual(sugestao.calculando, true, "a nova continua calculando");
    pedidos[1](["7,7"]);
    await respirar();
    igual(Object.keys(nova.mortas).join(), "7,7", "a resposta da nova");
});

// ---------------------------------------------------------------
// A partida salva estragada
// ---------------------------------------------------------------

await teste("P3: partida salva com o jogo estragado é recusada, em vez de quebrar a tela", () => {
    const antes = localStorage.getItem(CHAVE_PARTIDA_SALVA);
    const bom = criarJogo(9);
    jogar(bom, 4, 4);
    /** @type {[string, object][]} */
    const estragos = [
        ["tabuleiro {}", { tabuleiro: {} }],
        ["tabuleiro sem linhas", { tabuleiro: [] }],
        ["tamanho ausente", { tamanho: undefined }],
        ["tamanho 9 com lances em texto", { lances: "abc" }],
        ["historico {}", { historico: {} }],
        ["mortas ausente", { mortas: undefined }],
        ["capturas ausente", { capturas: undefined }],
        ["vez 7", { vez: 7 }],
    ];
    try {
        const aceitos = estragos.filter(([, estrago]) => {
            localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo: { ...bom, ...estrago } }));
            return lerPartidaSalva() !== null;
        }).map(([nome]) => nome);
        igual(aceitos.join(", "), "", "estragos aceitos como partida válida");
    } finally {
        antes === null ? localStorage.removeItem(CHAVE_PARTIDA_SALVA) : localStorage.setItem(CHAVE_PARTIDA_SALVA, antes);
    }
});

// ---------------------------------------------------------------
// Partidas ao acaso: tudoVivo e a dica
// ---------------------------------------------------------------

/**
 * Uma partida ao acaso com as regras de verdade.
 * @param {number} semente
 * @param {number} lances
 */
function aoAcaso(semente, lances) {
    const sortear = criarSorteio(semente);
    const jogo = criarJogo(9);
    for (let tentativa = 0; jogo.lances.length < lances && tentativa < 2000; tentativa++) {
        jogar(jogo, Math.floor(sortear() * 9), Math.floor(sortear() * 9));
    }
    return jogo;
}

await teste("tudoVivo: lance permitido e motor de volta como estava, com e sem o passe do adversário", () => {
    for (let semente = 1; semente <= 12; semente++) {
        const jogo = aoAcaso(semente, 10 + semente * 7);
        if (semente % 2 === 0) {
            passar(jogo);
        }
        const motor = Motor.doJogo(jogo);
        const retrato = () => [motor.chave, motor.vez, motor.passesSeguidos, motor.lances].join();
        const antes = retrato();
        const { linha, coluna } = buscar(motor, { playouts: 100, semente, tudoVivo: true });
        igual(retrato(), antes, "motor na semente " + semente);
        igual(linha < 0 ? "" : avaliarJogada(jogo, linha, coluna).motivo, "", "lance na semente " + semente);
    }
});

await teste("Dica: ponto, pedras destacadas e aviso conferem com a força bruta em posições ao acaso", () => {
    const vistos = new Set();
    let avisos = 0;
    let multiplos = 0;
    for (let semente = 1; semente <= 150; semente++) {
        const jogo = aoAcaso(semente, 8 + semente % 60);
        const cor = jogo.vez;
        const dica = dicaPara(jogo);
        const onde = "na semente " + semente;
        if (dica === null) {
            throw new Error("sem dica " + onde);
        }
        vistos.add(dica.tipo);
        // Pedras próprias em atari que nenhum lance do tabuleiro deixa com 2 liberdades.
        let perdidas = 0;
        for (const { pedras } of gruposEmAtari(jogo, cor)) {
            let salva = false;
            for (let ponto = 0; ponto < 81 && !salva; ponto++) {
                const lance = simularLance(jogo, cor, Math.floor(ponto / 9), ponto % 9);
                salva = lance !== null && liberdadesEm(lance.jogo, ...pedras[0]) >= 2;
            }
            perdidas += salva ? 0 : pedras.length;
        }
        igual(dica.aviso !== null, perdidas > 0, "aviso " + onde);
        avisos += perdidas > 0 ? 1 : 0;
        if (dica.aviso !== null && perdidas > 1) {
            igual(dica.aviso.texto.includes(`suas ${perdidas} pedras`), true, "quantas no aviso " + onde);
        }
        if (dica.ponto !== null) {
            const jogada = avaliarJogada(jogo, ...dica.ponto);
            igual(jogada.motivo, "", "ponto permitido " + onde);
            if (dica.tipo === "capturar") {
                igual(dica.pedras.length, jogada.capturadas, "destaca tudo o que sai " + onde);
                igual(dica.pedras.every(([l, c]) => jogada.tabuleiro?.[l][c] === 0), true, "e só o que sai " + onde);
                multiplos += dica.falaOndeOlhar?.texto.includes("estes grupos") ? 1 : 0;
            }
        }
    }
    igual(vistos.has("capturar") && vistos.has("salvar") && avisos > 0 && multiplos > 0, true, "as posições cobrem os casos");
});

// ---------------------------------------------------------------
// A página de verdade, num iframe
// ---------------------------------------------------------------

/**
 * Abre o index.html com esta partida salva e clica em "Continuar".
 * @param {Jogo} jogo
 * @param {object | null} computador
 * @param {(pagina: { app: any, tela: any, revisao: any, texto: (id: string) => string, clicar: (id: string) => void }) => Promise<void> | void} funcao
 */
async function naPagina(jogo, computador, funcao) {
    // O jogo grava no localStorage, que é o mesmo desta página: devolve tudo no fim.
    const antes = Object.entries(localStorage);
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo, computador }));
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    quadro.src = new URL("../index.html", import.meta.url).href;
    try {
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        // Um script de lá dentro: assim o import map é o da página.
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const [{ app }, tela, revisao] = await Promise.all(["app", "tela", "revisao"].map(nome => import(`./js/${nome}.js`))); window.doTeste = { app, tela, revisao };';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        const { app, tela, revisao } = janela.doTeste;
        /** @param {string} id */
        const pegar = id => {
            const achado = janela.document.getElementById(id);
            if (achado === null) {
                throw new Error("sem #" + id);
            }
            return achado;
        };
        await esperarAte(() => !pegar("avisoPartidaSalva").hidden, "o aviso da partida salva");
        pegar("botaoContinuarSalva").click();
        await funcao({ app, tela, revisao, texto: id => pegar(id).textContent, clicar: id => pegar(id).click() });
    } finally {
        quadro.remove();
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
}

/** @param {boolean} discordou */
const oComputador = discordou => ({ cor: BRANCO, nivel: 1, jogadores: {}, discordou });

await teste("P1 (página): Desfazer na contagem e Passar de novo não pode dizer que o computador discorda", () =>
    naPagina(contagemPeloPreto(), oComputador(false), async ({ app, tela, texto, clicar }) => {
        await esperarAte(() => tela.sugestaoDeMortas.marcas !== null || tela.sugestaoDeMortas.falhou, "as marcas do Worker");
        igual(Object.keys(app.jogo.mortas).sort().join(" "), "1,1 7,7", "marcas do Worker na 1ª contagem");
        clicar("botaoDesfazer");
        igual(app.jogo.fim, false, "voltou à partida");
        clicar("botaoPassar");
        igual(app.jogo.fim, true, "contagem de novo");
        await esperarAte(() => !tela.sugestaoDeMortas.calculando, "a 2ª conta");
        igual(texto("resultado").includes("discorda"), false, "texto da contagem: " + texto("resultado"));
    }));

await teste("P2 (página): jogar a partir de um lance de antes da discordância deve esquecer a discordância", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    jogar(jogo, 2, 2);
    jogar(jogo, 6, 6);
    jogar(jogo, 2, 6);
    return naPagina(jogo, oComputador(true), ({ app, revisao, clicar }) => {
        igual(app.computador.discordou, true, "recarregar mantém a discordância");
        clicar("botaoRevisar");
        revisao.irParaLance(0);
        revisao.jogarDaPosicaoRevisada();
        igual(app.jogo.lances.length, 0, "tabuleiro vazio de novo");
        igual(app.computador.discordou === true, false, "discordou, com a partida recomeçada do lance 0");
    });
});

await teste("P3 (página): sair no meio da sugestão e voltar não pode deixar \"Calculando...\" na tela", () =>
    naPagina(contagemPeloPreto(), null, ({ tela, texto, clicar }) => {
        clicar("botaoSugerirMortas");
        igual(tela.sugestaoDeMortas.calculando, true, "calculando");
        clicar("botaoNovoJogo");
        clicar("botaoCancelarNovoJogo");
        igual(tela.sugestaoDeMortas.calculando, false, "a conta foi cancelada");
        igual(texto("mensagem"), "", "mensagem que ficou na tela");
    }));

// Achado do juiz: a lista de lições abria sem cancelar o lance do Mestre.
await teste("Página: Voltar às lições enquanto o Mestre pensa cancela o lance dele", () =>
    naPagina(criarJogo(9), null, ({ app, tela, clicar }) => {
        app.partidaDoMestre = { cor: BRANCO, nivel: "aprendiz" };
        app.jogo.vez = BRANCO;
        let cancelou = 0;
        tela.adversario.pensar = () => new Promise(() => {});
        tela.adversario.cancelar = () => { cancelou++; };
        tela.atualizarTudo();
        igual(cancelou, 0, "pensando");
        clicar("botaoNovoJogo"); // contra o Mestre, é o "Voltar às lições"
        igual(cancelou, 1, "cancelou ao abrir a lista");
    }));

await teste("Página: quem tirou todas as marcas e recarregou continua sem marcas", () =>
    naPagina(contagemPeloPreto(), { ...oComputador(false), marcou: true }, async ({ app, tela, texto }) => {
        await esperarAte(() => tela.sugestaoDeMortas.marcas !== null || tela.sugestaoDeMortas.falhou, "as marcas do Worker");
        igual(Object.keys(app.jogo.mortas).length, 0, "as marcas do jogador ficaram como estavam");
        igual(texto("resultado").includes("discorda"), true, "e o computador discorda");
    }));

// Achado do juiz: voltar um lance na revisão fazia as marcas dele voltarem ao recarregar.
await teste("Página: as marcas tiradas sobrevivem à revisão; desfazer e passar marca de novo", () =>
    naPagina(contagemPeloPreto(), oComputador(false), async ({ app, tela, revisao, clicar }) => {
        const salvo = () => JSON.parse(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "{}");
        await esperarAte(() => tela.sugestaoDeMortas.marcas !== null, "as marcas do Worker");
        igual(app.computador.marcou, true, "anotou que já marcou");
        app.jogo.mortas = {};
        tela.atualizarTudo();
        clicar("botaoRevisar");
        revisao.irParaLance(0);
        clicar("botaoSairRevisao");
        igual(Object.keys(salvo().jogo.mortas).length, 0, "sem marcas na partida salva");
        igual(salvo().computador.marcou, true, "e salvou que ele já marcou");
        clicar("botaoDesfazer");
        igual(app.computador.marcou === true, false, "fora da contagem, esquece");
        clicar("botaoPassar");
        await esperarAte(() => Object.keys(app.jogo.mortas).length > 0, "ele marca na contagem nova");
    }));

export const resultado = { passou, falhou };
