// @ts-check
// =====================================================================
// niveis.js - Os 5 níveis do adversário computador e a conta de como
// dividir uma busca entre vários Workers e juntar as respostas.
// A força do nível é a quantidade de playouts: assim ele joga parecido num
// computador rápido e num celular; o tempo é só um teto.
// Vários Workers = "root parallelism": cada um monta a própria árvore, com
// outra semente, e no fim as visitas de cada lance são somadas (sem memória
// compartilhada, que exigiria cabeçalhos especiais do servidor).
// Puro: sem tela e sem Worker (quem usa é js/adversario.js).
// =====================================================================

import { PASSE } from "./motor.js";

/** @typedef {import("./busca.js").LanceAvaliado} LanceAvaliado */
/** @typedef {import("./busca.js").ResultadoDaBusca} ResultadoDaBusca */
/** @typedef {1 | 2 | 3 | 4 | 5} NumeroDoNivel */

/**
 * @typedef {object} Nivel
 * @property {number} playouts Total, somando todos os Workers.
 * @property {number} milissegundos Teto de tempo da busca.
 */

/** @type {Readonly<Record<NumeroDoNivel, Readonly<Nivel>>>} */
export const NIVEIS = Object.freeze({
    1: Object.freeze({ playouts: 30, milissegundos: 700 }),
    2: Object.freeze({ playouts: 120, milissegundos: 1000 }),
    3: Object.freeze({ playouts: 500, milissegundos: 2000 }),
    4: Object.freeze({ playouts: 1500, milissegundos: 3000 }),
    5: Object.freeze({ playouts: 16000, milissegundos: 4300 }),
});

/** Menos que isto por Worker não compensa dividir: cada árvore ficaria rasa demais. */
export const MINIMO_POR_TRABALHADOR = 1000;

/** Teto de nós de todas as árvores juntas (dividido entre os Workers). */
export const MAX_NOS_NO_TOTAL = 1_200_000;

/**
 * A parte da busca de um Worker (as opções de `buscar`).
 * @typedef {{ playouts: number, milissegundos: number, semente: number, maxNos: number }} ParteDaBusca
 */

/**
 * Divide a busca de um nível entre até `maximo` Workers.
 * @param {NumeroDoNivel} nivel
 * @param {number} maximo Workers disponíveis (pelo menos 1).
 * @param {number} semente
 * @returns {ParteDaBusca[]} Uma por Worker.
 */
export function dividirBusca(nivel, maximo, semente) {
    const { playouts, milissegundos } = NIVEIS[nivel];
    const quantos = Math.max(1, Math.min(Math.floor(maximo), Math.floor(playouts / MINIMO_POR_TRABALHADOR)));
    return Array.from({ length: quantos }, (_, i) => ({
        playouts: Math.ceil(playouts / quantos),
        milissegundos,
        semente: (semente + i * 7919) >>> 0,
        maxNos: Math.floor(MAX_NOS_NO_TOTAL / quantos),
    }));
}

/**
 * Junta as respostas dos Workers: soma as visitas de cada lance e fica com
 * o mais visitado (empate: o de maior taxa).
 * @param {ResultadoDaBusca[]} resultados Pelo menos um, da mesma posição.
 * @returns {ResultadoDaBusca}
 */
export function juntarResultados(resultados) {
    /** @type {Map<number, { lance: LanceAvaliado, visitas: number, vitorias: number }>} */
    const porPonto = new Map();
    for (const { melhores } of resultados) {
        for (const lance of melhores) {
            const soma = porPonto.get(lance.ponto) ?? { lance, visitas: 0, vitorias: 0 };
            soma.visitas += lance.visitas;
            soma.vitorias += lance.taxa * lance.visitas;
            porPonto.set(lance.ponto, soma);
        }
    }
    const melhores = [...porPonto.values()]
        .map(({ lance, visitas, vitorias }) => ({ ...lance, visitas, taxa: visitas > 0 ? vitorias / visitas : 0 }))
        .sort((a, b) => b.visitas - a.visitas || b.taxa - a.taxa);
    const escolhido = melhores[0] ?? { ponto: PASSE, linha: -1, coluna: -1, visitas: 0, taxa: 0 };
    return {
        ...escolhido,
        playouts: resultados.reduce((soma, r) => soma + r.playouts, 0),
        nos: resultados.reduce((soma, r) => soma + r.nos, 0),
        melhores,
    };
}
