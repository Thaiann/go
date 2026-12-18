// @ts-check
// Estado compartilhado entre as telas do jogo.
//
// Antes da versão 2 estes valores eram variáveis globais soltas, cada uma
// num arquivo. Agora ficam todos num objeto só, importado por quem precisa
// (`import { app } from "./app.js"`): fica claro o que é compartilhado e
// quem muda o quê, e os módulos não dependem da ordem das tags <script>.

/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./revisao.js").Revisao} Revisao */
/** @typedef {import("./telalicoes.js").LicaoAberta} LicaoAberta */
/** @typedef {import("./telalicoes.js").PartidaDoMestre} PartidaDoMestre */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./analise.js").Ponto} Ponto */

/**
 * @typedef {object} EstadoDoApp
 * @property {Jogo} jogo A partida que está no tabuleiro (criada em `iniciar()`, em tela.js).
 * @property {Revisao | null} revisao Revisão de lances aberta, ou null (revisao.js).
 * @property {LicaoAberta | null} licao Lição aberta, ou null fora das lições (telalicoes.js).
 * @property {PartidaDoMestre | null} partidaDoMestre Partida contra o Mestre, ou null numa partida entre dois jogadores.
 * @property {Jogadores} jogadores Nome e personagem de cada cor (jogadores.js; guardado no localStorage).
 * @property {Ponto | null} pontoDoComentario Ponto marcado pelo comentário do Mestre na revisão (dica.js).
 */

/**
 * O estado do jogo inteiro. `jogo` e `jogadores` são preenchidos assim que
 * tela.js e jogadores.js carregam, antes de qualquer tela aparecer.
 * @type {EstadoDoApp}
 */
export const app = {
    jogo: /** @type {Jogo} */ (/** @type {unknown} */ (null)),
    revisao: null,
    licao: null,
    partidaDoMestre: null,
    jogadores: /** @type {Jogadores} */ (/** @type {unknown} */ (null)),
    pontoDoComentario: null
};
