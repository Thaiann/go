// @ts-check
// testes-etapa-19c.js - Testes da barra de quem está ganhando na revisão:
// o cálculo em Workers (js/chances.js) e a tela (js/barrachance.js). O
// testes.js importa no fim.

import { Adversario } from "../js/adversario.js";
import { caminhoPor, criarArvore } from "../js/arvore.js";
import { CHAVE_BARRA, textoDaChance, textoDoEstado, vencedorDaRevisao } from "../js/barrachance.js";
import { CalculoDeChances, PASSADAS, chanceDoPreto, posicoesDaLinha, vencedorNaContagem } from "../js/chances.js";
import { BRANCO, PRETO } from "../js/regras.js";
import { importarSgf } from "../js/sgf.js";

/** @typedef {import("../js/busca.js").ResultadoDaBusca} ResultadoDaBusca */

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
        item.textContent = "OK - [19c] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [19c] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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
 * Espera a condição valer. Cada volta pede um arquivo ao servidor, o que dá
 * tempo aos Workers e ao banco; depois de 3.000 voltas, desiste.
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

// ---------------------------------------------------------------
// As contas, sem tela
// ---------------------------------------------------------------

/** @param {[number, number][]} lances Visitas e taxa de cada um. @returns {ResultadoDaBusca} */
function resultadoDe(...lances) {
    const melhores = lances.map(([visitas, taxa]) => ({ ponto: 0, linha: 0, coluna: 0, visitas, taxa }));
    return { ponto: 0, linha: 0, coluna: 0, visitas: 0, taxa: 0, playouts: 0, nos: 0, melhores };
}

await teste("Chance: é a média dos playouts, sempre do lado do Preto", () => {
    const resultado = resultadoDe([30, 0.8], [10, 0.4]);
    igual(chanceDoPreto(resultado, PRETO)?.toFixed(3), "0.700", "vez do Preto");
    igual(chanceDoPreto(resultado, BRANCO)?.toFixed(3), "0.300", "vez do Branco");
    igual(chanceDoPreto(resultadoDe(), PRETO), null, "sem playouts");
});

await teste("Resultado do .sgf: só o da contagem diz quem ganhou no tabuleiro", () => {
    igual(vencedorNaContagem("B+3.5"), PRETO, "Preto por pontos");
    igual(vencedorNaContagem("W+12"), BRANCO, "Branco por pontos");
    for (const outro of ["B+R", "W+Resign", "B+T", "0", "Void", "?", "B+", undefined]) {
        igual(vencedorNaContagem(outro), null, String(outro));
    }
});

await teste("Posições: a vez, os lances e a chave de cada uma, com passe e comentário no meio", () => {
    const { arvore } = importarSgf("(;SZ[9];B[ee];C[só um comentário];W[];B[gg];B[cc])");
    const posicoes = posicoesDaLinha(9, caminhoPor(arvore.raiz));
    igual(posicoes.map(({ partida }) => partida.lances.length).join(" "), "0 1 1 2 3 4", "lances");
    igual(posicoes.map(({ partida }) => partida.vez === PRETO ? "P" : "B").join(""), "PBBPBB", "a vez");
    igual(posicoes[2].chave, posicoes[1].chave, "o comentário repete a posição");
    igual(new Set(posicoes.map(({ chave }) => chave)).size, 5, "as outras são diferentes");
});

await teste("Texto: quem está na frente, sem prometer 100%", () => {
    igual(textoDaChance(0.64, null), "Preto com 64% de chance.", "Preto");
    igual(textoDaChance(0.1, null), "Branco com 90% de chance.", "Branco");
    igual(textoDaChance(1, null), "Preto com 99% de chance.", "nunca 100%");
    igual(textoDaChance(0.51, null), "Partida equilibrada.", "perto da metade");
    igual(textoDaChance(null, null), "Calculando este lance...", "sem conta ainda");
    igual(textoDaChance(null, null, true), "Sem estimativa para este lance.", "a conta acabou sem chance");
    igual(textoDaChance(0.2, PRETO), "Fim da contagem: Preto venceu.", "o resultado vale mais");
});

await teste("Estado: calculando, a falha e o aviso de que é estimativa", () => {
    igual(textoDoEstado({ chance: 0.5, pronta: false, falhou: false }, 9, false), "Melhorando a estimativa...", "falta refinar");
    igual(textoDoEstado({ chance: null, pronta: false, falhou: true }, 9, false), "Esconda e mostre a barra para tentar de novo.", "a falha vale mais");
    igual(textoDoEstado({ chance: 0.5, pronta: true, falhou: false }, 19, false), "Estimativa: no 19x19 erra mais.", "19x19");
    igual(textoDoEstado({ chance: null, pronta: true, falhou: false }, 9, false), "Não sobrou lance para simular.", "pronta, mas sem chance");
    igual(textoDoEstado({ chance: null, pronta: false, falhou: false }, 9, true), "Nos outros lances, é estimativa.", "no resultado, não importa a conta");
});

await teste("Resultado da partida: da aberta, da guardada e do arquivo; na desistência, a estimativa", () => {
    const contada = { contagemConfirmada: true, resultado: { vencedor: BRANCO } };
    const desistida = { contagemConfirmada: false, resultado: { vencedor: PRETO, desistencia: true } };
    const { arvore } = importarSgf("(;SZ[9]RE[B+2.5];B[ee])");
    /** @param {object} partes */
    const vencedor = partes => vencedorDaRevisao(/** @type {any} */ ({ arvore, guardada: null, jogoAntes: null, ...partes }));
    igual(vencedor({ origem: "partida", jogoAntes: contada }), BRANCO, "a partida aberta");
    igual(vencedor({ origem: "partida", jogoAntes: desistida }), null, "a aberta, com desistência");
    igual(vencedor({ origem: "biblioteca", guardada: { jogo: contada }, jogoAntes: desistida }), BRANCO, "a guardada, e não a aberta");
    igual(vencedor({ origem: "biblioteca", guardada: { jogo: desistida }, jogoAntes: contada }), null, "a guardada, com desistência");
    igual(vencedor({ origem: "arquivo", jogoAntes: contada }), PRETO, "o arquivo, e não a aberta");
});

// ---------------------------------------------------------------
// A fila de cálculos, com um avaliador de mentira
// ---------------------------------------------------------------

/** Um avaliador que só responde quando o teste manda. */
function avaliadorDeMentira() {
    /** @type {{ lances: number, playouts: number, responder: (resultado: ResultadoDaBusca | null) => void, falhar: () => void }[]} */
    const pedidos = [];
    const estado = { pedidos, encerrados: 0 };
    const criar = () => ({
        /** @type {Adversario["avaliar"]} */
        avaliar: (jogo, { playouts }) => new Promise((resolver, rejeitar) => {
            pedidos.push({ lances: jogo.lances.length, playouts, responder: resolver, falhar: () => rejeitar(new Error("quebrou")) });
        }),
        encerrar: () => void estado.encerrados++
    });
    return { ...estado, estado, criar };
}

/** Deixa as promessas andarem. */
const respirar = () => new Promise(resolver => setTimeout(resolver, 0));

const TRES = caminhoPor(criarArvore(9, [
    { cor: PRETO, linha: 4, coluna: 4 }, { cor: BRANCO, linha: 2, coluna: 2 }
]).raiz);

await teste("Fila: o lance mostrado primeiro, depois os vizinhos, e nada se repete", async () => {
    const { pedidos, criar } = avaliadorDeMentira();
    let avisos = 0;
    const calculo = new CalculoDeChances(() => avisos++, { buscas: 1, criar });
    calculo.acompanhar(9, TRES, 1);
    calculo.acompanhar(9, TRES, 1);
    igual(pedidos.length, 1, "uma busca por vez");
    igual(calculo.chance, null, "nada pronto");
    for (let i = 0; i < pedidos.length; i++) {
        pedidos[i].responder(resultadoDe([10, 0.7]));
        await respirar();
        igual(calculo.pronta, i >= 1, `pronta depois de ${i + 1}`);
    }
    igual(pedidos.map(({ lances }) => lances).join(""), "112020", "a ordem");
    igual(pedidos.map(({ playouts }) => PASSADAS.findIndex(passada => passada.playouts === playouts)).join(""), "010011", "as passadas");
    igual(calculo.chance?.toFixed(1), "0.3", "a chance do Preto, na vez do Branco");
    igual(avisos, 6, "um aviso por conta");
    calculo.acompanhar(9, TRES.slice(), 2);
    igual(calculo.chance?.toFixed(1), "0.7", "o vizinho já estava pronto");
    igual(pedidos.length, 6, "o mesmo caminho em outra lista não recalcula");
});

await teste("Fila: longe do lance mostrado não se calcula, e o novo lance passa na frente", async () => {
    const { pedidos, criar } = avaliadorDeMentira();
    const { arvore } = importarSgf("(;SZ[9];B[aa];W[ba];B[ca];W[da];B[ea];W[fa];B[ga])");
    const calculo = new CalculoDeChances(() => {}, { buscas: 1, criar });
    const linha = caminhoPor(arvore.raiz);
    calculo.acompanhar(9, linha, 0);
    calculo.acompanhar(9, linha, 6);
    for (let i = 0; i < pedidos.length; i++) {
        pedidos[i].responder(resultadoDe([10, 0.5]));
        await respirar();
    }
    igual(pedidos.map(({ lances }) => lances).join(""), "0667575", "só o que estava em conta e os de perto");
});

await teste("Fila: sair desliga os Workers, e a resposta atrasada não conta", async () => {
    const { pedidos, estado, criar } = avaliadorDeMentira();
    let avisos = 0;
    const calculo = new CalculoDeChances(() => avisos++, { buscas: 2, criar });
    calculo.acompanhar(9, TRES, 0);
    calculo.parar();
    igual(estado.encerrados, 2, "os dois desligados");
    pedidos.forEach(({ responder }) => responder(null));
    await respirar();
    igual(pedidos.length, 2, "nenhum pedido novo");
    igual(avisos, 0, "nem aviso");
    calculo.acompanhar(9, TRES, 0);
    igual(pedidos.length, 4, "voltar recomeça");
    igual(calculo.falhou, false, "parar não é falha");
});

await teste("Fila: com várias buscas e respostas fora de ordem, nenhum Worker recebe dois pedidos juntos", async () => {
    /** @type {(() => void)[]} */
    const pendentes = [];
    let criados = 0;
    let atropelos = 0;
    const criar = () => {
        criados++;
        let ocupado = false;
        return {
            /** @type {Adversario["avaliar"]} */
            avaliar: () => new Promise(resolver => {
                atropelos += ocupado ? 1 : 0;
                ocupado = true;
                pendentes.push(() => {
                    ocupado = false;
                    resolver(resultadoDe([10, 0.5]));
                });
            }),
            encerrar: () => {}
        };
    };
    const linha = caminhoPor(importarSgf("(;SZ[9];B[aa];W[ba];B[ca];W[da];B[ea];W[fa];B[ga])").arvore.raiz);
    const calculo = new CalculoDeChances(() => {}, { buscas: 3, criar });
    calculo.acompanhar(9, linha, 1);
    igual(pendentes.length, 3, "três ao mesmo tempo");
    // O primeiro pedido fica preso; os outros dois acabam a fila e param.
    while (pendentes.length > 1) {
        pendentes.pop()?.();
        await respirar();
    }
    calculo.acompanhar(9, linha, 6);
    igual(pendentes.length, 3, "os dois parados voltam ao trabalho");
    while (pendentes.length > 0) {
        pendentes.pop()?.();
        await respirar();
    }
    igual(calculo.pronta, true, "o lance mostrado ficou pronto");
    igual(calculo.falhou, false, "sem falha");
    igual(criados, 3, "os mesmos Workers, reaproveitados");
    igual(atropelos, 0, "um pedido por vez em cada um");
});

await teste("Fila: Worker que não responde vira aviso, e outro caminho tenta de novo", async () => {
    const { pedidos, criar } = avaliadorDeMentira();
    const calculo = new CalculoDeChances(() => {}, { buscas: 1, criar });
    calculo.acompanhar(9, TRES, 0);
    pedidos[0].falhar();
    await respirar();
    igual(calculo.falhou, true, "falhou");
    igual(pedidos.length, 1, "não insiste sem fim");
    calculo.acompanhar(9, TRES, 0);
    igual(pedidos.length, 1, "nem redesenhando");
    calculo.acompanhar(9, TRES.slice(0, 2), 0);
    igual(calculo.falhou, false, "caminho novo");
    igual(pedidos.length, 2, "tenta");
});

await teste("Worker de verdade: a posição ganha aparece como ganha para os dois lados", async () => {
    // O Preto tem uma parede viva e quase o tabuleiro todo; o Branco, duas pedras soltas.
    const pretas = ["da", "db", "dc", "dd", "de", "df", "dg", "dh", "di", "fe", "ff", "ce"];
    const brancas = ["aa", "ia"];
    const sgf = pretas.map(p => `;B[${p}]`).join("") + brancas.map(b => `;W[${b}]`).join("");
    const linha = caminhoPor(importarSgf(`(;SZ[9]${sgf})`).arvore.raiz);
    const adversario = new Adversario({ maximo: 1 });
    try {
        const posicoes = posicoesDaLinha(9, linha);
        for (const indice of [12, 14]) {
            const { partida } = posicoes[indice];
            const resultado = await adversario.avaliar(partida, PASSADAS[0]);
            const chance = resultado && chanceDoPreto(resultado, partida.vez);
            igual(chance !== null && chance > 0.8, true, `Preto na frente no lance ${indice} (${chance})`);
        }
    } finally {
        adversario.encerrar();
    }
});

// ---------------------------------------------------------------
// A página de verdade, num iframe
// ---------------------------------------------------------------

/**
 * @typedef {object} Pagina
 * @property {any} app
 * @property {any} revisao O módulo js/revisao.js da página.
 * @property {(id: string) => any} pegar
 * @property {(id: string) => string} texto
 * @property {(id: string) => void} clicar
 * @property {(seletor: string) => void} opcao Clica num botão da tela "Quem vai jogar?".
 * @property {(tecla: string, id?: string) => boolean} tecla Devolve true se o jogo usou a tecla.
 */

/**
 * Abre o index.html com o localStorage como está.
 * @param {(pagina: Pagina) => void | Promise<void>} funcao
 */
async function naPagina(funcao) {
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    quadro.src = new URL("../index.html", import.meta.url).href;
    /** @type {string[]} */
    const erros = [];
    try {
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const [{ app }, revisao] = await Promise.all(["app", "revisao"].map(nome => import(`./js/${nome}.js`))); window.doTeste = { app, revisao };';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        /** @type {Pagina["tecla"]} */
        const tecla = (key, id) => !(id ? pegar(id) : janela.document).dispatchEvent(new janela.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        tecla("Enter"); // a 1ª só fecha a abertura
        await funcao({
            ...janela.doTeste, pegar, tecla,
            texto: id => pegar(id).textContent,
            clicar: id => pegar(id).click(),
            opcao: seletor => pegar("telaJogadores").querySelector(seletor).click()
        });
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        quadro.remove();
    }
}

/** Um teste com o localStorage vazio, devolvido no fim. @param {string} nome @param {() => Promise<void>} funcao */
const testeLimpo = (nome, funcao) => teste(nome, async () => {
    const antes = Object.entries(localStorage);
    localStorage.clear();
    try {
        await funcao();
    } finally {
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
    }
});

/** @param {Pagina} pagina */
const terminou = ({ texto }) => esperarAte(() => texto("estadoChance") === "É uma estimativa: pode errar.", "o cálculo acabar");

/** Quanto da barra é do Preto, em porcento. @param {Pagina} pagina */
const parteDoPreto = ({ pegar }) => parseFloat(pegar("barraChance").style.getPropertyValue("--chance-preto"));

await testeLimpo("Página: começa desligada; ligar mostra a barra ao lado do tabuleiro e guarda a escolha", () =>
    naPagina(async pagina => {
        const { app, clicar, pegar, revisao, texto } = pagina;
        revisao.abrirRevisaoDeTexto("(;SZ[9]KM[7.5]RE[W+4.5];B[ee];W[cc];B[gg];W[];B[])");
        const barra = pegar("barraChance");
        igual(barra.hidden, true, "desligada");
        const antes = pegar("tabuleiro").getBoundingClientRect();
        clicar("botaoChance");
        igual(barra.hidden, false, "ligada");
        igual(pegar("botaoChance").getAttribute("aria-expanded"), "true", "também para o leitor de tela");
        igual(localStorage.getItem(CHAVE_BARRA), "ligado", "escolha guardada");
        const tabuleiro = pegar("tabuleiro").getBoundingClientRect();
        const { height, right } = barra.getBoundingClientRect();
        igual(Math.round(height), Math.round(tabuleiro.height), "da altura do tabuleiro");
        igual(right <= tabuleiro.left, true, "à esquerda dele");
        igual(Math.round(tabuleiro.left + tabuleiro.width / 2), Math.round(antes.left + antes.width / 2), "que fica no centro");
        await terminou(pagina);
        igual(barra.getAttribute("aria-valuetext"), texto("textoChance"), "o texto no leitor de tela");
        clicar("botaoRevisaoFim");
        igual(texto("textoChance"), "Fim da contagem: Branco venceu.", "o resultado do arquivo");
        igual(parteDoPreto(pagina), 0, "a barra toda do Branco");
        clicar("botaoRevisaoVoltar");
        igual(texto("textoChance").includes("Fim da contagem"), false, "só no último lance");
        await terminou(pagina);
        igual(parteDoPreto(pagina) > 0, true, "volta a dividir");
        clicar("botaoSairRevisao");
        igual(app.revisao, null, "sai");
        igual(barra.hidden, true, "e a barra some");
    }));

await testeLimpo("Página: a barra segue a variação, sem o resultado da partida nela", () =>
    naPagina(async pagina => {
        const { app, clicar, revisao, tecla, texto } = pagina;
        revisao.abrirRevisaoDeTexto("(;SZ[9]KM[7.5]RE[B+2.5];B[ee](;W[cc];B[gg])(;W[cg];B[gc];W[aa]))");
        clicar("botaoChance");
        clicar("botaoRevisaoFim");
        igual(texto("textoChance"), "Fim da contagem: Preto venceu.", "a partida");
        igual(parteDoPreto(pagina), 100, "a barra toda do Preto");
        clicar("botaoRevisaoInicio");
        clicar("botaoRevisaoAvancar");
        tecla("ArrowDown");
        clicar("botaoRevisaoFim");
        igual(app.revisao.linha.length, 5, "na variação");
        await terminou(pagina);
        igual(texto("textoChance").includes("Fim da contagem"), false, "sem resultado");
        igual(texto("textoChance").includes("Calculando"), false, "e com a conta dela");
    }));

await testeLimpo("Página: quando só resta passar, diz que não há estimativa em vez de calcular para sempre", () =>
    naPagina(async pagina => {
        const { clicar, revisao, texto } = pagina;
        // O Preto preenche tudo menos dois olhos: para o Branco, só resta passar.
        const letras = [..."abcdefghi"];
        const casas = letras.flatMap(l => letras.map(c => c + l)).filter(casa => casa !== "aa" && casa !== "ii");
        revisao.abrirRevisaoDeTexto(`(;SZ[9]KM[7.5]${casas.map(casa => `;B[${casa}]`).join(";W[]")})`);
        clicar("botaoChance");
        clicar("botaoRevisaoFim");
        await esperarAte(() => texto("textoChance") === "Sem estimativa para este lance.", "o aviso");
        igual(texto("estadoChance"), "Não sobrou lance para simular.", "o motivo");
        igual(parteDoPreto(pagina), 50, "a barra no meio");
    }));

export const resultado = { passou, falhou };
