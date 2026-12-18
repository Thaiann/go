// @ts-check
// =====================================================================
// relogio.js - Um relógio só para todas as animações da página.
//
// Antes, cada animação tinha o seu setInterval (o Mestre piscando, a
// barba, a boca, o balão escrevendo, os personagens...). Agora todas
// entram numa única volta de requestAnimationFrame, que o navegador
// sincroniza com a tela: nada de quadros perdidos, nada roda com a aba
// escondida (o navegador pausa o requestAnimationFrame) e a volta para
// sozinha quando não há animação nenhuma.
//
// Uso:
//   const parar = aCada(130, () => mexerABoca());   // repete
//   const cancelar = depoisDe(140, () => abrirOlhos()); // uma vez só
//   const pararQuadros = aCadaQuadro((agora, dt) => mover(dt)); // todo quadro
//   parar();  // tira a tarefa do relógio
// =====================================================================

/** Função que tira uma tarefa do relógio. Chamar de novo não faz nada. */
/** @typedef {() => void} Cancelar */

/**
 * @typedef {object} Tarefa
 * @property {number} intervalo De quanto em quanto tempo (ms); 0 = todo quadro.
 * @property {number} proximo Quando roda da próxima vez (performance.now()).
 * @property {number} ultimo Quando rodou da última vez.
 * @property {boolean} repetir false = roda uma vez e sai.
 * @property {(agora: number, dt: number) => void} acao
 */

/** @type {Set<Tarefa>} */
const tarefas = new Set();
let quadroPedido = 0;

/**
 * Uma volta do relógio: roda as tarefas cuja hora chegou.
 * @param {number} agora
 */
function aCadaVolta(agora) {
    quadroPedido = 0;
    // Cópia: uma tarefa pode criar ou cancelar outras enquanto roda.
    for (const tarefa of [...tarefas]) {
        if (!tarefas.has(tarefa) || agora < tarefa.proximo) {
            continue;
        }
        const dt = (agora - tarefa.ultimo) / 1000;
        tarefa.ultimo = agora;
        if (tarefa.repetir) {
            // Sem "correr atrás" depois de uma pausa longa (aba escondida):
            // a próxima vez é contada a partir de agora.
            tarefa.proximo = Math.max(tarefa.proximo + tarefa.intervalo, agora);
        } else {
            tarefas.delete(tarefa);
        }
        tarefa.acao(agora, dt);
    }
    if (tarefas.size > 0) {
        quadroPedido = requestAnimationFrame(aCadaVolta);
    }
}

/**
 * Põe uma tarefa no relógio e liga a volta, se estava parada.
 * @param {number} intervalo
 * @param {boolean} repetir
 * @param {Tarefa["acao"]} acao
 * @returns {Cancelar}
 */
function agendar(intervalo, repetir, acao) {
    const agora = performance.now();
    /** @type {Tarefa} */
    const tarefa = { intervalo, proximo: agora + intervalo, ultimo: agora, repetir, acao };
    tarefas.add(tarefa);
    quadroPedido ||= requestAnimationFrame(aCadaVolta);
    return () => {
        tarefas.delete(tarefa);
    };
}

/**
 * Roda `acao` de `intervalo` em `intervalo` milissegundos.
 * @param {number} intervalo
 * @param {Tarefa["acao"]} acao Recebe a hora (ms) e os segundos desde a última vez.
 * @returns {Cancelar}
 */
export const aCada = (intervalo, acao) => agendar(intervalo, true, acao);

/**
 * Roda `acao` uma vez, depois de `espera` milissegundos.
 * @param {number} espera
 * @param {Tarefa["acao"]} acao
 * @returns {Cancelar}
 */
export const depoisDe = (espera, acao) => agendar(espera, false, acao);

/**
 * Roda `acao` em todo quadro da tela (para movimento contínuo).
 * @param {Tarefa["acao"]} acao
 * @returns {Cancelar}
 */
export const aCadaQuadro = acao => agendar(0, true, acao);

/** Quantas tarefas estão no relógio agora (para os testes). */
export const tarefasNoRelogio = () => tarefas.size;
