// @ts-check
// paginamestre.js - Página de teste do sprite do Mestre (mestre.html).

import { elemento } from "./dom.js";
import { iniciarFundo } from "./fundo.js";
import { BalaoDeFala, COR_MESTRE, Mestre, desenharMestre } from "./mestre.js";
import { iniciarMusica } from "./musica.js";
import { iniciarSons } from "./sons.js";

/** @typedef {import("./mestre.js").Fala} Fala */
/** @typedef {import("./mestre.js").OpcoesDoMestre} OpcoesDoMestre */
/** @typedef {import("./mestre.js").OpcoesDoDesenho} OpcoesDoDesenho */

// Cria um <figure> com um canvas e uma legenda dentro de "lugar".
/** @type {(lugar: string, legenda: string) => HTMLCanvasElement} */
const novaFigura = (lugar, legenda) => {
    const figura = document.createElement("figure");
    const canvas = document.createElement("canvas");
    canvas.className = "mestre";
    const texto = document.createElement("figcaption");
    texto.textContent = legenda;
    figura.append(canvas, texto);
    elemento(lugar).append(figura);
    return canvas;
};

// 1. Conversa: o Mestre muda de pose e expressão a cada fala.
/** @type {Fala[]} */
const falasDeBoasVindas = [
    { texto: "Nǐ hǎo! Seja bem-vindo. Eu sou o Mestre, o Shīfu, e vou acompanhar você no caminho do Go.", expressao: "feliz" },
    { texto: "O Go, o wéiqí, tem poucas regras: cada jogador coloca uma pedra por vez e tenta cercar mais área do tabuleiro.", pose: "explicando" },
    { texto: "Se for sua primeira vez, comece pelo tabuleiro 9x9. É pequeno e a partida é rápida.", pose: "apontando" },
    { texto: "Ficou com dúvida? As regras estão no botão \"Regras do Go\". Vamos para a partida?", expressao: "feliz" }
];
const mestreConversa = new Mestre(elemento("mestreConversa", HTMLCanvasElement), { escala: 4 });
const balao = new BalaoDeFala(elemento("balao"), { mestre: mestreConversa });
balao.abrir(falasDeBoasVindas);
elemento("botaoRecomecar").addEventListener("click", () => balao.abrir(falasDeBoasVindas));

// 2. Três tamanhos animados e botões para trocar pose e expressão.
const animados = [2, 4, 6].map(escala => new Mestre(novaFigura("tamanhos", `${escala}x`), { escala }));
/** @type {[nome: string, opcoes: OpcoesDoMestre][]} */
const opcoesDosBotoes = [
    ["Mãos nas mangas", { pose: "maos" }],
    ["Explicando", { pose: "explicando" }],
    ["Apontando", { pose: "apontando", espelhar: false }],
    ["Apontando (outro lado)", { pose: "apontando", espelhar: true }],
    ["Neutro", { expressao: "neutro" }],
    ["Feliz", { expressao: "feliz" }],
    ["Preocupado", { expressao: "preocupado" }]
];
for (const [nome, opcoes] of opcoesDosBotoes) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = nome;
    botao.addEventListener("click", () => animados.forEach(mestre => mestre.mudar({ espelhar: false, ...opcoes })));
    elemento("controles").append(botao);
}
let falandoAgora = false;
const botaoFalar = document.createElement("button");
botaoFalar.type = "button";
botaoFalar.textContent = "Falar: não";
botaoFalar.addEventListener("click", () => {
    falandoAgora = !falandoAgora;
    animados.forEach(mestre => mestre.falar(falandoAgora));
    botaoFalar.textContent = `Falar: ${falandoAgora ? "sim" : "não"}`;
});
elemento("controles").append(botaoFalar);

// 3. Cada quadro parado, para conferir pixel por pixel.
/** @type {[nome: string, opcoes: OpcoesDoDesenho][]} */
const quadrosParados = [
    ["Parado", {}],
    ["Piscando", { piscando: true }],
    ["Barba balançando", { barba: true }],
    ["Falando", { falando: true }],
    ["Feliz", { expressao: "feliz" }],
    ["Preocupado", { expressao: "preocupado" }],
    ["Explicando", { pose: "explicando" }],
    ["Apontando", { pose: "apontando" }]
];
for (const [nome, opcoes] of quadrosParados) {
    desenharMestre(novaFigura("quadros", nome), opcoes, 3);
}

// 4. Amostras das cores do Mestre.
const nomesDasCores = { p: "pele", q: "sombra da pele", w: "barba", c: "sombra da barba", r: "túnica", R: "túnica clara", s: "túnica escura", y: "dourado", Y: "dourado escuro", m: "boca" };
elemento("paleta").innerHTML = Object.entries(nomesDasCores)
    .map(([letra, nome]) => `<span class="amostra" style="background:${COR_MESTRE[/** @type {keyof COR_MESTRE} */ (letra)]}"></span>${nome}`)
    .join(" ");

// Fundo, botão de efeitos e música, como nas outras páginas.
addEventListener("load", () => {
    iniciarFundo();
    iniciarSons();
    iniciarMusica();
}, { once: true });
