// @ts-check
// =====================================================================
// dom.js - Ajudantes para pegar elementos da página, com o tipo certo.
//
// `document.getElementById` devolve `HTMLElement | null`: quem usa teria
// que conferir o null e o tipo em todo lugar. Aqui a conferência é feita
// uma vez só: se o elemento não existe (ou é de outro tipo), é erro de
// programação (o HTML mudou e o JS não) e aparece na hora no console,
// em vez de virar um "Cannot read properties of null" mais adiante.
// =====================================================================

/**
 * Pega um elemento da página pelo id, conferindo o tipo.
 * Uso: `elemento("tabuleiro", HTMLCanvasElement)` → HTMLCanvasElement.
 * Sem o tipo, devolve um HTMLElement.
 * @template {HTMLElement} [T=HTMLElement]
 * @param {string} id
 * @param {new (...argumentos: any[]) => T} [tipo]
 * @returns {T}
 */
export function elemento(id, tipo = /** @type {new () => T} */ (/** @type {unknown} */ (HTMLElement))) {
    const achado = document.getElementById(id);
    if (!(achado instanceof tipo)) {
        throw new Error(`Elemento #${id} ${achado ? `não é ${tipo.name}` : "não existe na página"}.`);
    }
    return achado;
}

/**
 * Como `elemento`, mas procura dentro de outro elemento por um seletor CSS.
 * @template {Element} [T=HTMLElement]
 * @param {ParentNode} dentro
 * @param {string} seletor
 * @param {new (...argumentos: any[]) => T} [tipo]
 * @returns {T}
 */
export function dentroDe(dentro, seletor, tipo = /** @type {new () => T} */ (/** @type {unknown} */ (HTMLElement))) {
    const achado = dentro.querySelector(seletor);
    if (!(achado instanceof tipo)) {
        throw new Error(`Elemento "${seletor}" ${achado ? `não é ${tipo.name}` : "não encontrado"}.`);
    }
    return achado;
}
