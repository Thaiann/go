// @ts-check
// =====================================================================
// arvore.js - A árvore de variações de uma partida. Só dados e lógica:
// não desenha nada e não conhece o formato .sgf (isso é do sgf.js).
//
// Cada nó é um momento da partida: um lance (ou nenhum, como na raiz e
// em nós que só trazem um comentário). O 1º filho de um nó continua a
// linha dele; os outros são variações, lances alternativos dali.
//
//   raiz ─ B e5 ─ W c3 ─ B g7      linha principal (sempre o 1º filho)
//               └ W d4 ─ B g3      variação no 2º lance
//
// As partidas podem ter centenas de lances em fila, então nada aqui usa
// recursão (nem deve usar JSON ou structuredClone, por causa de "pai").
// =====================================================================

/** @typedef {import("./regras.js").Lance} Lance */

/**
 * Um nó da árvore.
 * @typedef {object} No
 * @property {Lance | null} lance O lance deste nó; null na raiz e em nós só de comentário.
 * @property {string} comentario O texto do comentário ("" = sem comentário).
 * @property {Record<string, string[]>} propriedades O que o jogo não usa (marcas, nomes dos jogadores...), do jeito que veio do .sgf, para voltar igual ao gravar.
 * @property {No | null} pai O nó anterior; null só na raiz.
 * @property {No[]} filhos A continuação (o 1º) e as variações (os outros).
 */

/**
 * @typedef {object} Arvore
 * @property {number} tamanho Tamanho do tabuleiro.
 * @property {No} raiz O começo da partida (tabuleiro vazio).
 */

/**
 * Cria um nó e, com "pai", o põe como último filho dele.
 * @param {No | null} pai
 * @param {Lance | null} [lance]
 * @returns {No}
 */
export function criarNo(pai, lance = null) {
    /** @type {No} */
    const no = { lance, comentario: "", propriedades: {}, pai, filhos: [] };
    pai?.filhos.push(no);
    return no;
}

/**
 * Os dois lances são o mesmo? (Mesma cor e mesmo ponto, ou dois passes.)
 * @param {Lance | null} a
 * @param {Lance | null} b
 */
export const mesmoLance = (a, b) => a !== null && b !== null
    && a.cor === b.cor && Boolean(a.passe) === Boolean(b.passe) && a.linha === b.linha && a.coluna === b.coluna;

/**
 * Acrescenta um lance depois do nó. Se ele já existe ali, devolve o que
 * existe, em vez de repetir; se o nó já tem continuação, vira variação.
 * Não confere as regras: quem chama confere antes.
 * @param {No} no
 * @param {Lance} lance
 * @returns {No}
 */
export const acrescentarLance = (no, lance) =>
    no.filhos.find(filho => mesmoLance(filho.lance, lance)) ?? criarNo(no, lance);

/**
 * Cria a árvore de uma partida sem variações, a partir da lista de lances.
 * @param {number} tamanho
 * @param {readonly Lance[]} [lances]
 * @returns {Arvore}
 */
export function criarArvore(tamanho, lances = []) {
    const raiz = criarNo(null);
    let no = raiz;
    for (const lance of lances) {
        no = criarNo(no, lance);
    }
    return { tamanho, raiz };
}

/**
 * Os nós da raiz até este, na ordem (com os dois).
 * @param {No} no
 * @returns {No[]}
 */
export function caminhoAte(no) {
    /** @type {No[]} */
    const caminho = [];
    for (let atual = /** @type {No | null} */ (no); atual !== null; atual = atual.pai) {
        caminho.push(atual);
    }
    return caminho.reverse();
}

/**
 * Este nó e a continuação dele, sempre pelo 1º filho. A partir da raiz,
 * é a linha principal: a partida de verdade.
 * @param {No} no
 * @returns {No[]}
 */
export function linhaDe(no) {
    const linha = [no];
    for (let atual = no.filhos[0]; atual; atual = atual.filhos[0]) {
        linha.push(atual);
    }
    return linha;
}

/**
 * Só os lances de uma lista de nós (pula os nós sem lance).
 * @param {readonly No[]} nos
 * @returns {Lance[]}
 */
export const lancesDe = nos => nos.flatMap(({ lance }) => lance ?? []);

// ---------------------------------------------------------------------
// Andar pela árvore, para a revisão (js/revisao.js). A revisão só para
// nos nós que mostram algo: os sem lance e sem comentário (programas de
// Go gravam alguns, só com marcas) são pulados.
// ---------------------------------------------------------------------

/** @param {No} no */
const mostraAlgo = ({ lance, comentario, pai }) => pai === null || lance !== null || comentario !== "";

/**
 * Os nós que podem vir depois deste: a continuação e as variações, na
 * ordem do arquivo. No lugar de um nó pulado entram os filhos dele.
 * @param {No} no
 * @returns {No[]}
 */
export function proximosDe(no) {
    /** @type {No[]} */
    const proximos = [];
    const pendentes = no.filhos.toReversed();
    for (let filho = pendentes.pop(); filho; filho = pendentes.pop()) {
        if (mostraAlgo(filho)) {
            proximos.push(filho);
        } else {
            pendentes.push(...filho.filhos.toReversed());
        }
    }
    return proximos;
}

/**
 * O próximo nó da linha do 1º filho, sem os pulados. Nenhum, se ela acaba.
 * @param {No} no
 * @returns {No | undefined}
 */
export function continuacaoDe(no) {
    let filho = no.filhos[0];
    while (filho && !mostraAlgo(filho)) {
        filho = filho.filhos[0];
    }
    return filho;
}

/**
 * O caminho da revisão que passa por este nó: da raiz até ele e, daí em
 * diante, pela escolha lembrada em cada nó ou, sem ela, pelo 1º filho. Se a
 * linha do 1º filho acaba num nó pulado, o caminho acaba ali: um nó ao
 * lado dela é variação, e não a continuação.
 * @param {No} no
 * @param {ReadonlyMap<No, No>} [lembrados] De um nó para o próximo escolhido.
 * @returns {No[]}
 */
export function caminhoPor(no, lembrados = new Map()) {
    const caminho = caminhoAte(no).filter(mostraAlgo);
    for (let atual = no, proximo; (proximo = lembrados.get(atual) ?? continuacaoDe(atual)); atual = proximo) {
        caminho.push(proximo);
    }
    return caminho;
}

/**
 * Todos os nós da árvore, a partir deste.
 * @param {No} raiz
 * @returns {Generator<No, void>}
 */
export function* todosOsNos(raiz) {
    const pendentes = [raiz];
    for (let no = pendentes.pop(); no; no = pendentes.pop()) {
        yield no;
        for (const filho of no.filhos) {
            pendentes.push(filho);
        }
    }
}
