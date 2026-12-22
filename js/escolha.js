// @ts-check
// =====================================================================
// escolha.js - O que está sendo escolhido na tela "Quem vai jogar?", sem
// tela (testado): contra quem, a cor, o nível, os nomes e os personagens.
// Cada modo tem o seu rascunho: a cor escolhida contra o computador troca
// os nomes de lugar só no rascunho dele, nunca no de dois jogadores.
// A tela fica em js/jogadores.js.
// =====================================================================

import { trocarCores } from "./computador.js";
import { NIVEIS } from "./niveis.js";
import { lerJogadores } from "./personagens.js";
import { BRANCO, PRETO } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */

/**
 * @typedef {object} Escolha
 * @property {boolean} contraComputador
 * @property {Cor} suaCor A cor da pessoa contra o computador.
 * @property {NumeroDoNivel} nivel
 * @property {{ dois: Jogadores, computador: Jogadores }} rascunhos Nomes e personagens de cada modo; só valem quando a partida começa.
 */

/** @type {(valor: unknown) => valor is Cor} */
export const ehCor = valor => valor === PRETO || valor === BRANCO;

/** @type {(valor: unknown) => valor is NumeroDoNivel} */
export const ehNivel = valor => typeof valor === "number" && Object.hasOwn(NIVEIS, valor);

/**
 * A escolha guardada na última partida; o que faltar ou estiver estragado
 * volta ao padrão.
 * @param {string | null} texto O que estava no localStorage.
 * @param {Jogadores} jogadores Os da partida entre dois jogadores (copiados).
 * @returns {Escolha}
 */
export function lerEscolha(texto, jogadores) {
    /** @type {{ contraComputador?: unknown, suaCor?: unknown, nivel?: unknown, jogadores?: unknown }} */
    let guardada = {};
    try {
        guardada = JSON.parse(texto ?? "{}") ?? {};
    } catch {
        // Texto estragado: vale o padrão.
    }
    return {
        contraComputador: guardada.contraComputador === true,
        suaCor: ehCor(guardada.suaCor) ? guardada.suaCor : PRETO,
        nivel: ehNivel(guardada.nivel) ? guardada.nivel : 1,
        rascunhos: {
            dois: structuredClone(jogadores),
            computador: guardada.jogadores ? lerJogadores(JSON.stringify(guardada.jogadores)) : structuredClone(jogadores),
        },
    };
}

/**
 * O texto para guardar (os nomes de dois jogadores têm a gaveta deles).
 * @param {Escolha} escolha
 */
export const escolhaEmTexto = ({ contraComputador, suaCor, nivel, rascunhos }) =>
    JSON.stringify({ contraComputador, suaCor, nivel, jogadores: rascunhos.computador });

/**
 * O rascunho do modo escolhido agora.
 * @param {Escolha} escolha
 */
export const rascunhoAtual = ({ contraComputador, rascunhos }) => contraComputador ? rascunhos.computador : rascunhos.dois;

/**
 * Troca entre dois jogadores e contra o computador. Se ainda não há nome
 * contra o computador, vale o que já foi digitado no outro modo.
 * @param {Escolha} escolha Muda.
 * @param {boolean} contraComputador
 */
export function trocarModo(escolha, contraComputador) {
    escolha.contraComputador = contraComputador;
    const { rascunhos: { dois, computador }, suaCor } = escolha;
    if (contraComputador) {
        computador[suaCor].nome ||= dois[suaCor].nome || dois[PRETO].nome;
    }
}

/**
 * Muda a cor da pessoa contra o computador: o nome e o personagem dela
 * vão junto para a cor nova.
 * @param {Escolha} escolha Muda.
 * @param {Cor} cor
 */
export function trocarSuaCor(escolha, cor) {
    if (cor !== escolha.suaCor) {
        escolha.suaCor = cor;
        escolha.rascunhos.computador = trocarCores(escolha.rascunhos.computador);
    }
}
