// @ts-check
// =====================================================================
// barrachance.js - A barra de quem está ganhando, ao lado do tabuleiro na
// revisão de lances, como a do xadrez: preto em cima, branco embaixo, e
// cada cor ocupa a chance de vitória dela no lance mostrado (a conta é de
// js/chances.js).
// Começa desligada (o botão liga, e a escolha fica salva): calcular gasta
// bateria e, numa partida em andamento, conta quem está na frente.
// Quem manda atualizar é a barra da revisão (js/revisao.js).
// =====================================================================

import { app } from "./app.js";
import { caminhoPor } from "./arvore.js";
import { CalculoDeChances, vencedorNaContagem } from "./chances.js";
import { elemento } from "./dom.js";
import { BRANCO, PRETO, nomeDaCor } from "./regras.js";
import { reencaixarTabuleiro } from "./tela.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./revisao.js").Revisao} Revisao */

/** Gaveta do localStorage com a escolha de mostrar a barra. */
export const CHAVE_BARRA = "jogoDeGo.quemEstaGanhando";

/** Perto da metade, ninguém está na frente de verdade. */
const EQUILIBRIO = 0.03;

let ligada = lerLigada();

const calculo = new CalculoDeChances(() => mostrarBarraChance());

function lerLigada() {
    try {
        return localStorage.getItem(CHAVE_BARRA) === "ligado";
    } catch {
        return false; // armazenamento bloqueado: vale só nesta visita
    }
}

/**
 * Quem ganhou a contagem no fim da partida revisada, se ela foi contada
 * até o fim. Na desistência, o último lance fica com a estimativa.
 * @param {Revisao} revisao
 * @returns {Cor | null}
 */
export function vencedorDaRevisao({ origem, arvore, guardada, jogoAntes }) {
    if (origem === "arquivo") {
        return vencedorNaContagem(arvore.raiz.propriedades.RE?.[0]);
    }
    const jogo = origem === "partida" ? jogoAntes : guardada?.jogo;
    return jogo?.contagemConfirmada ? jogo.resultado?.vencedor ?? null : null;
}

/**
 * A chance de quem está na frente, em porcento. Nunca 100: é uma estimativa.
 * @param {number} chance Do Preto, de 0 a 1.
 */
export const porcentoDaFrente = chance => Math.min(99, Math.round(100 * Math.max(chance, 1 - chance)));

/**
 * O que se diz do lance mostrado.
 * @param {number | null} chance Do Preto, de 0 a 1.
 * @param {Cor | null} vencedor De quem foi a vitória, no fim da partida contada.
 * @param {boolean} [semEstimativa] A conta acabou, ou falhou: sem chance, não virá outra.
 */
export function textoDaChance(chance, vencedor, semEstimativa = false) {
    if (vencedor !== null) {
        return `Fim da contagem: ${nomeDaCor(vencedor)} venceu.`;
    }
    if (chance === null) {
        return semEstimativa ? "Sem estimativa para este lance." : "Calculando este lance...";
    }
    if (Math.abs(chance - 0.5) < EQUILIBRIO) {
        return "Partida equilibrada.";
    }
    return `${nomeDaCor(chance > 0.5 ? PRETO : BRANCO)} com ${porcentoDaFrente(chance)}% de chance.`;
}

/**
 * A linha pequena: se ainda está calculando ou, pronto, que é só uma estimativa.
 * @param {Pick<CalculoDeChances, "chance" | "pronta" | "falhou">} calculo
 * @param {number} tamanho
 * @param {boolean} noFimContado O lance mostrado traz o resultado da contagem.
 */
export function textoDoEstado({ chance, pronta, falhou }, tamanho, noFimContado) {
    if (noFimContado) {
        return "Nos outros lances, é estimativa.";
    }
    if (falhou) {
        return "Esconda e mostre a barra para tentar de novo.";
    }
    if (!pronta) {
        return "Melhorando a estimativa...";
    }
    if (chance === null) {
        return "Não sobrou lance para simular."; // só restava passar
    }
    return tamanho === 19 ? "Estimativa: no 19x19 erra mais." : "É uma estimativa: pode errar.";
}

/**
 * Pinta a barra: a parte do Preto, em cima, com a altura da chance dele.
 * @param {number} chance Do Preto, de 0 a 1.
 * @param {string} numero O que se escreve na ponta de quem está na frente.
 */
function pintarBarra(chance, numero) {
    const barra = elemento("barraChance");
    barra.style.setProperty("--chance-preto", `${100 * chance}%`);
    barra.setAttribute("aria-valuenow", String(Math.round(100 * chance)));
    elemento("numeroPreto").textContent = chance >= 0.5 ? numero : "";
    elemento("numeroBranco").textContent = chance < 0.5 ? numero : "";
}

/** Atualiza a barra e os textos, com o caminho e o lance da revisão. */
export function mostrarBarraChance() {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    elemento("barraChance").hidden = elemento("textosChance").hidden = !ligada;
    const botao = elemento("botaoChance");
    botao.textContent = ligada ? "Esconder a barra" : "Mostrar quem está ganhando";
    botao.setAttribute("aria-expanded", String(ligada));
    if (!ligada) {
        return;
    }
    const { arvore, linha, posicao } = revisao;
    calculo.acompanhar(arvore.tamanho, linha, posicao);
    // O fim da partida de verdade, se foi contada, não é estimativa. Só ele:
    // uma variação que acaba noutro lance não tem resultado.
    const noFim = posicao === linha.length - 1 && linha.at(-1) === caminhoPor(arvore.raiz).at(-1);
    const vencedor = noFim ? vencedorDaRevisao(revisao) : null;
    const { chance, falhou, pronta } = calculo;
    const semEstimativa = falhou || pronta;
    const texto = textoDaChance(chance, vencedor, semEstimativa);
    // Sem conta ainda, a barra fica onde estava, para não pular a cada lance.
    if (vencedor !== null) {
        pintarBarra(vencedor === PRETO ? 1 : 0, "");
    } else if (chance !== null) {
        pintarBarra(chance, `${porcentoDaFrente(chance)}%`);
    } else if (semEstimativa) {
        pintarBarra(0.5, "");
    }
    elemento("barraChance").setAttribute("aria-valuetext", texto);
    elemento("textoChance").textContent = texto;
    elemento("estadoChance").textContent = textoDoEstado(calculo, arvore.tamanho, vencedor !== null);
}

/** Ao sair da revisão: some a barra, para o cálculo e desliga os Workers. */
export function pararBarraChance() {
    calculo.parar();
    elemento("barraChance").hidden = true;
    pintarBarra(0.5, "");
}

function aoTrocarBarra() {
    ligada = !ligada;
    try {
        localStorage.setItem(CHAVE_BARRA, ligada ? "ligado" : "desligado");
    } catch {
        // Armazenamento bloqueado: a escolha vale só nesta visita.
    }
    if (!ligada) {
        pararBarraChance();
    }
    mostrarBarraChance();
    reencaixarTabuleiro();
}

/** Liga o botão. */
export function iniciarBarraChance() {
    elemento("botaoChance").addEventListener("click", aoTrocarBarra);
    // As variações ficam logo abaixo do painel, em tela larga (css/estilo.css).
    const painel = elemento("painelChance");
    new ResizeObserver(() => elemento("barraRevisao").style.setProperty("--altura-chance", `${painel.offsetHeight}px`)).observe(painel);
}
