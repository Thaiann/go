// @ts-check
// testes-etapa-18b.js - Testes da etapa 18b: teto da árvore e pausas da
// busca (js/busca.js), pedras mortas e passe (js/mortas.js), níveis
// (js/niveis.js) e o adversário com Workers de mentira (js/adversario.js).
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// A força dos níveis é medida fora daqui, em ferramentas/partidas-entre-niveis.mjs.

import { ARQUIVOS_DO_TRABALHADOR, Adversario, resumirPartida, trabalhadoresPara } from "../js/adversario.js";
import { buscar, buscarEmPartes } from "../js/busca.js";
import { estimarPosicao, passarGanha, pedrasMortas } from "../js/mortas.js";
import { Motor, PASSE } from "../js/motor.js";
import { MAX_NOS_NO_TOTAL, NIVEIS, dividirBusca, juntarResultados } from "../js/niveis.js";
import { BRANCO, KOMI, PRETO, criarJogo, desfazer, jogar, passar } from "../js/regras.js";

/** @typedef {import("../js/regras.js").Cor} Cor */
/** @typedef {import("../js/niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("../js/adversario.js").Trabalhador} Trabalhador */
/** @typedef {import("../js/adversario.js").MensagemParaOTrabalhador} Mensagem */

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
        item.textContent = "OK - [18b] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [18b] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
    const jogo = criarJogo(linhas.length);
    linhas.forEach((texto, linha) => [...texto].forEach((letra, coluna) => {
        if (letra !== ".") {
            jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : BRANCO;
        }
    }));
    const motor = new Motor(linhas.length);
    motor.carregar(jogo.tabuleiro, vez);
    return motor;
}

/** @param {{ ponto: number, linha: number, coluna: number }} r */
const lanceEmTexto = r => r.ponto === PASSE ? "passe" : `${r.linha},${r.coluna}`;

// ---------------------------------------------------------------
// Teto da árvore e pausas
// ---------------------------------------------------------------

await teste("Busca: a árvore para de crescer no teto de nós e os playouts continuam", () => {
    const livre = buscar(new Motor(9), { playouts: 600 });
    const presa = buscar(new Motor(9), { playouts: 600, maxNos: 1000 });
    igual(livre.nos > 2000, true, `sem aperto passa de 2.000 nós (${livre.nos})`);
    // A última expansão pode passar do teto por, no máximo, um nó cheio (82 filhos).
    igual(presa.nos >= 1000 && presa.nos < 1000 + 82, true, `parou no teto (${presa.nos})`);
    igual(presa.playouts, 600, "todos os playouts foram feitos");
});

await teste("Busca em partes: pausa com o motor igual e chega ao mesmo resultado", () => {
    const motor = new Motor(9);
    motor.jogar(motor.ponto(4, 4));
    const { chave, lances, vez } = motor;
    let relogio = 0;
    const busca = buscarEmPartes(motor, { playouts: 200, semente: 7, fatia: 1, agora: () => relogio++ });
    let pausas = 0;
    let passo = busca.next();
    while (!passo.done) {
        pausas++;
        igual(motor.chave === chave && motor.lances === lances && motor.vez === vez, true, `motor igual na pausa ${pausas}`);
        passo = busca.next();
    }
    igual(pausas > 3, true, `pausou (${pausas} vezes)`);
    igual(lanceEmTexto(passo.value), lanceEmTexto(buscar(motor, { playouts: 200, semente: 7 })), "mesmo lance da busca inteira");
});

await teste("Busca: a taxa conta só playouts de verdade (sem a nota de partida)", () => {
    for (const { visitas, taxa } of buscar(new Motor(5), { playouts: 60, quantosMelhores: Infinity }).melhores) {
        const vitorias = taxa * visitas;
        igual(Math.abs(vitorias - Math.round(vitorias)) < 1e-9 && taxa >= 0 && taxa <= 1, true, `${visitas} visitas, taxa ${taxa}`);
    }
});

// ---------------------------------------------------------------
// Pedras mortas e passe
// ---------------------------------------------------------------

/** Partida fechada: o preto ganha por 1,5 com a branca (5,3) morta; na contagem crua, ela dá a vitória ao branco. */
const FECHADA = ["..X.XO...", ".X.XXO.O.", "X.X.XOO..", ".XX.XO.O.", "..XXXOO..", "XX.OXO.O.", ".XXXXOO..", "X.X.XO.OO", ".X.XXOO.."];
/** Posição aberta com uma pedra branca solta no lado preto, que engana a contagem crua. */
const ABERTA = Array(9).fill("......XO.").with(4, "..O...XO.");
const SEKI = [".XXO.", "XXXOO", "XX.OO", "XXXOO", "XXXOO"];

await teste("Pedras mortas: acha o grupo sem vida e poupa os vivos e o seki", () => {
    const motor = motorCom([".X.OX....", "XXOOX....", "OOOXX....", "XXXX.....", ".........", ".........", ".........", "OOOOOOOOO", "........."], PRETO);
    const { chave, vez, passesSeguidos } = motor;
    const mortas = pedrasMortas(motor);
    igual(mortas[motor.ponto(1, 2)], BRANCO, "o grupo branco preso está morto");
    igual(mortas[motor.ponto(0, 1)] + mortas[motor.ponto(3, 0)] + mortas[motor.ponto(7, 4)], 0, "os outros estão vivos");
    igual(motor.chave === chave && motor.vez === vez && motor.passesSeguidos === passesSeguidos && motor.lances === 0, true, "motor igual");
    igual(pedrasMortas(motorCom(SEKI, PRETO)).some(cor => cor !== 0), false, "seki: ninguém morto");
    igual(pedrasMortas(motorCom(SEKI, PRETO), PRETO).some(cor => cor !== 0), false, "seki na contagem prudente: ninguém morto");
});

await teste("Contagem sem as pedras mortas: a pedra morta vira território e o tabuleiro não muda", () => {
    const motor = motorCom(FECHADA, PRETO);
    const mortas = new Uint8Array(motor.total);
    mortas[motor.ponto(5, 3)] = BRANCO;
    const cru = motor.saldoDeArea();
    igual(cru - KOMI < 0, true, "a contagem crua dá o branco");
    igual(motor.saldoDeArea(mortas) - KOMI > 0, true, "sem a pedra morta, dá o preto");
    igual(motor.cor(motor.ponto(5, 3)), BRANCO, "a pedra continua lá");
    igual(motor.saldoDeArea(), cru, "a contagem crua não mudou");
    // Ponto marcado que agora tem outra cor não conta como morto.
    mortas[motor.ponto(5, 3)] = PRETO;
    igual(motor.saldoDeArea(mortas), cru, "cor diferente: ignora");
});

await teste("Passe: com a partida ganha e fechada, o computador passa mesmo com pedra morta", () => {
    const motor = motorCom(FECHADA, BRANCO);
    motor.passar();
    igual(lanceEmTexto(buscar(motor, { playouts: 200 })), "passe", "preto passa e ganha");
    igual(passarGanha(motor, BRANCO, KOMI, estimarPosicao(motor)), false, "para o branco, passar não ganha");
});

await teste("Passe: a conferência também pausa com o motor igual, e sem tempo o computador não dá a partida por ganha", () => {
    const motor = motorCom(FECHADA, BRANCO);
    motor.passar();
    const retrato = () => `${motor.chave} ${motor.vez} ${motor.passesSeguidos} ${motor.lances} ${motor.ultimo}`;
    const antes = retrato();
    let relogio = 0;
    const busca = buscarEmPartes(motor, { playouts: 100, fatia: 1, agora: () => relogio++ });
    let pausas = 0;
    let passo = busca.next();
    for (; !passo.done; passo = busca.next()) {
        pausas++;
        igual(retrato(), antes, `motor igual na pausa ${pausas}`);
    }
    igual(`${lanceEmTexto(passo.value)} ${passo.value.nos}`, "passe 0", "passou pela conferência");
    igual(pausas > 5, true, `pausou (${pausas} vezes)`);
    igual(retrato(), antes, "motor igual no fim");
    // Relógio que estoura logo: sem conferência, é a busca comum que escolhe (nos > 0).
    relogio = 0;
    igual(buscar(motor, { playouts: 100, milissegundos: 8, agora: () => relogio++ }).nos > 0, true, "sem tempo, não passa direto");
});

await teste("Passe: não passa contando com uma pedra própria duvidosa (posição aberta)", () => {
    const motor = motorCom(ABERTA, PRETO);
    motor.passar();
    igual(motor.saldoDeArea() - KOMI < 0, true, "a contagem crua diria que o branco já ganhou");
    for (const semente of [1, 2]) {
        igual(lanceEmTexto(buscar(motor, { playouts: 300, semente })) === "passe", false, `semente ${semente}: joga`);
    }
});

// ---------------------------------------------------------------
// Níveis
// ---------------------------------------------------------------

await teste("Níveis: cada um com mais playouts que o anterior, dentro dos tetos de tempo", () => {
    const numeros = /** @type {NumeroDoNivel[]} */ ([1, 2, 3, 4, 5]);
    for (const n of numeros.slice(1)) {
        igual(NIVEIS[n].playouts > NIVEIS[/** @type {NumeroDoNivel} */ (n - 1)].playouts, true, `nível ${n}`);
    }
    igual(NIVEIS[1].milissegundos < 1000 && NIVEIS[5].milissegundos < 5000, true, "1 s no nível 1 e 5 s no nível 5");
});

await teste("Níveis: a busca se divide sem perder playouts, com sementes diferentes e o teto de nós repartido", () => {
    for (const maximo of [1, 3, 8, 100]) {
        for (const nivel of /** @type {NumeroDoNivel[]} */ ([1, 2, 3, 4, 5])) {
            const partes = dividirBusca(nivel, maximo, 42);
            const total = partes.reduce((soma, parte) => soma + parte.playouts, 0);
            igual(partes.length >= 1 && partes.length <= maximo, true, `nível ${nivel}, até ${maximo}: ${partes.length} partes`);
            igual(total >= NIVEIS[nivel].playouts && total < NIVEIS[nivel].playouts + partes.length, true, `nível ${nivel}: ${total} playouts`);
            igual(new Set(partes.map(parte => parte.semente)).size, partes.length, "sementes diferentes");
            igual(partes.reduce((soma, parte) => soma + parte.maxNos, 0) <= MAX_NOS_NO_TOTAL, true, "teto de nós");
        }
    }
    igual(dividirBusca(1, 8, 1).length, 1, "o nível 1 usa um Worker só");
});

await teste("Níveis: juntar soma as visitas, pesa as taxas e escolhe o mais visitado", () => {
    const lance = (/** @type {number} */ coluna, /** @type {number} */ visitas, /** @type {number} */ taxa) => ({ ponto: 12 + coluna, linha: 0, coluna, visitas, taxa });
    const um = { ...lance(0, 60, 0.5), playouts: 100, nos: 10, melhores: [lance(0, 60, 0.5), lance(1, 40, 0.75)] };
    const dois = { ...lance(1, 80, 0.25), playouts: 100, nos: 20, melhores: [lance(1, 80, 0.25), lance(2, 20, 1)] };
    const junto = juntarResultados([um, dois]);
    igual(junto.coluna, 1, "a coluna 1 tem 120 visitas");
    igual(junto.visitas, 120, "visitas somadas");
    igual(Math.abs(junto.taxa - 50 / 120) < 1e-9, true, "taxa pesada pelas visitas");
    igual(`${junto.playouts} ${junto.nos} ${junto.melhores.length}`, "200 30 3", "totais");
});

// ---------------------------------------------------------------
// Adversário (Workers de mentira)
// ---------------------------------------------------------------

/** Um Worker de mentira: guarda as mensagens; o teste responde quando quer. */
class TrabalhadorFalso {
    /** @type {Mensagem[]} */
    recebidas = [];
    desligado = false;
    /** @type {Trabalhador["onmessage"]} */
    onmessage = null;
    /** @type {Trabalhador["onerror"]} */
    onerror = null;

    /** @param {Mensagem} mensagem */
    postMessage(mensagem) {
        this.recebidas.push(structuredClone(mensagem));
    }

    terminate() {
        this.desligado = true;
    }

    /** O último pedido recebido. */
    get pedido() {
        const pedido = this.recebidas.findLast(mensagem => mensagem.tipo === "pensar");
        if (!pedido || pedido.tipo !== "pensar") {
            throw new Error("nenhum pedido chegou ao Worker");
        }
        return pedido;
    }

    /**
     * Responde a um pedido com um lance na linha 0.
     * @param {number} id
     * @param {number} coluna
     */
    responder(id, coluna) {
        const lance = { ponto: 12 + coluna, linha: 0, coluna, visitas: 10, taxa: 0.5 };
        this.onmessage?.(new MessageEvent("message", { data: { tipo: "resultado", id, resultado: { ...lance, playouts: 10, nos: 1, melhores: [lance] } } }));
    }
}

/**
 * Um adversário com Workers de mentira.
 * @param {number} maximo
 * @param {number} [folga]
 */
function montar(maximo, folga) {
    /** @type {TrabalhadorFalso[]} */
    const criados = [];
    const adversario = new Adversario({
        maximo,
        folga,
        preparar: async () => {},
        criar: () => {
            const novo = new TrabalhadorFalso();
            criados.push(novo);
            return novo;
        },
    });
    return { adversario, criados };
}

/** Deixa as promessas pendentes andarem. */
const esperar = () => new Promise(resolver => setTimeout(resolver, 0));

await teste("Adversário: divide entre os Workers, junta as respostas e reaproveita os Workers", async () => {
    const { adversario, criados } = montar(3);
    const jogo = criarJogo(9);
    const promessa = adversario.pensar(jogo, 5, 1);
    await esperar();
    igual(criados.length, 3, "3 Workers");
    igual(adversario.pensando, true, "pensando");
    criados[0].responder(criados[0].pedido.id, 1);
    criados[1].responder(criados[1].pedido.id, 2);
    criados[2].responder(criados[2].pedido.id, 2);
    igual((await promessa)?.coluna, 2, "o lance mais visitado");
    igual(adversario.pensando, false, "terminou");
    const outra = adversario.pensar(jogo, 1, 1);
    await esperar();
    criados[0].responder(criados[0].pedido.id, 4);
    igual((await outra)?.coluna, 4, "segundo pedido");
    igual(criados.length, 3, "nenhum Worker novo");
});

await teste("Adversário: cancelar no meio devolve null e a resposta atrasada não vira lance", async () => {
    const { adversario, criados } = montar(1);
    const jogo = criarJogo(9);
    const primeira = adversario.pensar(jogo, 1, 1);
    await esperar();
    const idVelho = criados[0].pedido.id;
    adversario.cancelar();
    igual(await primeira, null, "cancelado");
    igual(criados[0].recebidas.at(-1)?.tipo, "cancelar", "o Worker foi avisado");
    igual(adversario.pensando, false, "não está pensando");
    // Outro pedido em andamento: a resposta do velho chega e é ignorada.
    const segunda = adversario.pensar(jogo, 1, 1);
    await esperar();
    criados[0].responder(idVelho, 7);
    await esperar();
    igual(adversario.pensando, true, "ainda espera a resposta certa");
    criados[0].responder(criados[0].pedido.id, 3);
    igual((await segunda)?.coluna, 3, "só vale a resposta do pedido atual");
});

await teste("Adversário: cancelar com a resposta já entregue também não deixa lance fantasma", async () => {
    const { adversario, criados } = montar(1);
    const promessa = adversario.pensar(criarJogo(9), 1, 1);
    await esperar();
    criados[0].responder(criados[0].pedido.id, 5);
    adversario.cancelar(); // antes de a promessa andar
    igual(await promessa, null, "vale o cancelamento");
});

await teste("Adversário: pedido novo cancela o anterior, e cancelar antes de criar os Workers também vale", async () => {
    const { adversario, criados } = montar(1);
    const jogo = criarJogo(9);
    const primeira = adversario.pensar(jogo, 1, 1);
    const segunda = adversario.pensar(jogo, 1, 1);
    igual(await primeira, null, "o anterior caiu");
    await esperar();
    igual(criados[0].recebidas.filter(m => m.tipo === "pensar").length, 1, "só um pedido chegou ao Worker");
    criados[0].responder(criados[0].pedido.id, 6);
    igual((await segunda)?.coluna, 6, "o segundo vale");
});

await teste("Adversário: desfazer depois do pedido não muda a partida que o Worker recebeu", async () => {
    const { adversario, criados } = montar(1);
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    const promessa = adversario.pensar(jogo, 1, 1);
    desfazer(jogo);
    await esperar();
    igual(criados[0].pedido.partida.lances.length, 1, "a partida foi copiada na hora");
    adversario.encerrar();
    igual(await promessa, null, "encerrar cancela");
    igual(criados[0].desligado, true, "Worker desligado");
});

await teste("Adversário: Worker que quebra fica de fora; se todos quebram, dá erro; o próximo pedido cria outros", async () => {
    const { adversario, criados } = montar(2);
    const jogo = criarJogo(9);
    const primeira = adversario.pensar(jogo, 5, 1);
    await esperar();
    criados[0].onerror?.(new ErrorEvent("error"));
    criados[1].responder(criados[1].pedido.id, 2);
    igual((await primeira)?.coluna, 2, "vale a resposta do que sobrou");
    igual(criados[0].desligado, true, "o quebrado foi desligado");

    const segunda = adversario.pensar(jogo, 1, 1);
    await esperar();
    criados[1].onerror?.(new ErrorEvent("error"));
    let mensagem = "";
    await segunda.catch(erro => { mensagem = String(erro); });
    igual(mensagem.includes("nenhum Worker respondeu"), true, "erro claro");
    igual(adversario.pensando, false, "não fica pensando para sempre");

    const terceira = adversario.pensar(jogo, 1, 1);
    await esperar();
    igual(criados.length, 3, "Worker novo");
    criados[2].responder(criados[2].pedido.id, 8);
    igual((await terceira)?.coluna, 8, "volta a funcionar");
});

await teste("Adversário: Worker mudo é descartado no prazo", async () => {
    // Prazo já vencido (folga negativa), para o teste não esperar.
    const { adversario, criados } = montar(1, -NIVEIS[1].milissegundos);
    let deuErro = false;
    await adversario.pensar(criarJogo(9), 1, 1).catch(() => { deuErro = true; });
    igual(deuErro && criados[0].desligado, true, "erro e Worker desligado");
});

await teste("Adversário: a partida resumida leva o motor à mesma posição, com passes e superko", () => {
    const jogo = criarJogo(9);
    for (const [linha, coluna] of [[0, 1], [0, 2], [1, 0], [1, 3], [2, 1], [2, 2], [1, 2], [1, 1]]) {
        igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`);
    }
    for (const passe of [false, true]) {
        if (passe) {
            passar(jogo);
        }
        const inteiro = Motor.doJogo(jogo);
        const resumido = Motor.doJogo(resumirPartida(jogo));
        igual(resumido.chave, inteiro.chave, "mesma posição");
        igual(`${resumido.vez} ${resumido.passesSeguidos} ${resumido.lances}`, `${inteiro.vez} ${inteiro.passesSeguidos} ${inteiro.lances}`, "vez, passes e lances");
        igual(resumido.podeJogar(resumido.ponto(1, 2)), inteiro.podeJogar(inteiro.ponto(1, 2)), "mesmo ko");
    }
    igual(resumirPartida(jogo).historico.length, 1, "só a primeira posição do histórico");
});

await teste("Adversário: quantos Workers para cada aparelho", () => {
    igual([1, 2, 4, 9, 32].map(nucleos => trabalhadoresPara(nucleos)).join(), "1,1,3,8,8", "um núcleo livre para a tela, no máximo 8");
});

await teste("Adversário: a lista de arquivos do Worker bate com os import de verdade", async () => {
    const vistos = new Set();
    const fila = ["trabalhador.js"];
    for (let nome = fila.pop(); nome; nome = fila.pop()) {
        if (vistos.has(nome)) {
            continue;
        }
        vistos.add(nome);
        const texto = await (await fetch(new URL(`../js/${nome}`, import.meta.url), { cache: "no-cache" })).text();
        fila.push(...[...texto.matchAll(/^import .* from "\.\/(.+?)";/gm)].map(achado => achado[1]));
    }
    igual([...vistos].sort().join(), [...ARQUIVOS_DO_TRABALHADOR].sort().join(), "mesmos arquivos");
});

export const resultado = { passou, falhou };
