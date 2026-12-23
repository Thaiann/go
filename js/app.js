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
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./analise.js").Comentario} Comentario */
/** @typedef {import("./biblioteca.js").Registro} Registro */

/**
 * @typedef {object} EstadoDoApp
 * @property {Jogo} jogo A partida que está no tabuleiro (criada em `iniciar()`, em tela.js).
 * @property {Revisao | null} revisao Revisão de lances aberta, ou null (revisao.js).
 * @property {LicaoAberta | null} licao Lição aberta, ou null fora das lições (telalicoes.js).
 * @property {PartidaDoMestre | null} partidaDoMestre Partida contra o Mestre, ou null nas outras.
 * @property {PartidaDoComputador | null} computador Partida contra o computador (cor e nível dele, e os jogadores dela), ou null nas outras.
 * @property {Registro | null} registro A identidade desta partida em "Minhas partidas" (biblioteca.js); null antes do 1º lance e contra o Mestre.
 * @property {Jogadores} jogadores Nome e personagem de cada cor na partida entre dois jogadores (jogadores.js; guardado no localStorage).
 * @property {Comentario | null} comentario Comentário do Mestre na revisão marcado no tabuleiro: o que ele está falando ou o último que falou deste lance (dica.js).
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
    computador: null,
    registro: null,
    jogadores: /** @type {Jogadores} */ (/** @type {unknown} */ (null)),
    comentario: null
};

/** A cor que o jogo joga sozinho (o Mestre ou o computador), ou null entre dois jogadores. */
export const corDaMaquina = () => (app.partidaDoMestre ?? app.computador)?.cor ?? null;
