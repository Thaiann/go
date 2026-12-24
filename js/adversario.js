// @ts-check
// =====================================================================
// adversario.js - O adversário computador visto pela página: cria os Web
// Workers (js/trabalhador.js), divide a busca entre eles, junta as
// respostas (js/niveis.js) e cancela quando a partida muda.
//   const lance = await adversario.pensar(jogo, 3);  // null = cancelado
//   const mortas = await adversario.sugerirMortas(jogo);  // na contagem
// Sem lance fantasma: cada pedido tem um número, e só o pedido atual pode
// dar um lance. Quem desfaz, desiste ou sai da partida chama `cancelar()`.
// Nada pesado roda aqui: a thread da tela só manda e recebe mensagens.
// =====================================================================

import { dividirBusca, juntarResultados } from "./niveis.js";

/** @typedef {import("./busca.js").ResultadoDaBusca} ResultadoDaBusca */
/** @typedef {import("./motor.js").PartidaParaOMotor} PartidaParaOMotor */
/** @typedef {import("./niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("./niveis.js").ParteDaBusca} ParteDaBusca */

/** @typedef {{ tipo: "pensar", id: number, partida: PartidaParaOMotor, parte: ParteDaBusca & { tudoVivo?: boolean } } | { tipo: "mortas", id: number, partida: PartidaParaOMotor } | { tipo: "cancelar" }} MensagemParaOTrabalhador */
/** @typedef {{ tipo: "resultado", id: number, resultado: ResultadoDaBusca | string[] } | { tipo: "erro", id: number, mensagem: string }} RespostaDoTrabalhador */

/**
 * O que o adversário usa de um Worker (os testes passam um de mentira).
 * @typedef {object} Trabalhador
 * @property {(mensagem: MensagemParaOTrabalhador) => void} postMessage
 * @property {() => void} terminate
 * @property {((evento: MessageEvent<RespostaDoTrabalhador>) => void) | null} onmessage
 * @property {((evento: ErrorEvent) => void) | null} onerror
 */

/** Todos os arquivos que o Worker carrega (os testes conferem a lista contra os `import`). */
export const ARQUIVOS_DO_TRABALHADOR = Object.freeze(["trabalhador.js", "busca.js", "heuristicas.js", "mortas.js", "motor.js", "regras.js"]);

/** Mais Workers que isto quase não ajuda e gasta memória e bateria. */
const MAXIMO_DE_TRABALHADORES = 8;

/** Tempo além do teto da busca antes de desistir de um Worker que não responde (ms). */
const FOLGA = 8000;

/** Teto do cálculo das pedras mortas, sem a folga (no 19x19 ele leva menos de 1 s). */
const TETO_DAS_MORTAS = 2000;

/** Semente das buscas que avaliam uma posição para a barra de quem está ganhando. */
const SEMENTE_DA_AVALIACAO = 20261223;

/** Nós da árvore dessas buscas, que são curtas. */
const MAX_NOS_DA_AVALIACAO = 300_000;

/** Espera máxima pela conferência dos arquivos (ms). */
const ESPERA_DOS_ARQUIVOS = 3000;

/** Quantos Workers usar: um núcleo fica livre para a tela. */
export const trabalhadoresPara = (nucleos = navigator.hardwareConcurrency || 2) =>
    Math.max(1, Math.min(MAXIMO_DE_TRABALHADORES, nucleos - 1));

/**
 * O import map (e o ?v= dele) não vale dentro de Workers, e o WAMP não
 * manda Cache-Control: o navegador poderia usar uma cópia velha destes
 * arquivos. Pedir cada um com "no-cache" confere no servidor e renova a
 * cópia que o Worker vai carregar logo depois.
 */
export async function conferirArquivos() {
    // Sem rede, valem as cópias que houver.
    await Promise.allSettled(ARQUIVOS_DO_TRABALHADOR.map(async nome => {
        const resposta = await fetch(new URL(`./${nome}`, import.meta.url), { cache: "no-cache" });
        await resposta.arrayBuffer();
    }));
}

/** @returns {Trabalhador} */
const criarTrabalhador = () => new Worker(new URL("./trabalhador.js", import.meta.url), { type: "module" });

/**
 * Só o que o motor precisa da partida, copiado na hora: o jogo pode mudar
 * depois, e o histórico inteiro (uma foto por lance) pesaria nas mensagens.
 * @param {PartidaParaOMotor} jogo Um jogo de regras.js serve.
 * @returns {PartidaParaOMotor}
 */
export function resumirPartida(jogo) {
    const { tabuleiro, vez } = jogo.historico[0] ?? jogo;
    return structuredClone({
        tamanho: jogo.tamanho,
        tabuleiro: jogo.tabuleiro,
        vez: jogo.vez,
        passesSeguidos: jogo.passesSeguidos,
        lances: jogo.lances,
        historico: [{ tabuleiro, vez }],
    });
}

/** @typedef {ResultadoDaBusca | string[]} Resposta */
/** @typedef {{ teto: number, mensagem: (id: number) => MensagemParaOTrabalhador }} Tarefa O que pedir a um Worker e o teto de tempo (ms). */

export class Adversario {
    #maximo;
    #criar;
    #preparar;
    #folga;
    /** @type {Promise<void> | null} */
    #preparado = null;
    /** @type {Trabalhador[]} */
    #trabalhadores = [];
    /** O número do último pedido; cancelar também o muda. */
    #pedido = 0;
    /** Solta quem espera o pedido atual (com null). @type {(() => void) | null} */
    #soltar = null;

    /**
     * @param {object} [opcoes]
     * @param {number} [opcoes.maximo] Máximo de Workers.
     * @param {() => Trabalhador} [opcoes.criar] Cria um Worker (os testes trocam).
     * @param {() => Promise<void>} [opcoes.preparar] Roda uma vez, antes do primeiro Worker.
     * @param {number} [opcoes.folga] Espera, em ms, além do teto da busca.
     */
    constructor({ maximo = trabalhadoresPara(), criar = criarTrabalhador, preparar = conferirArquivos, folga = FOLGA } = {}) {
        this.#maximo = maximo;
        this.#criar = criar;
        this.#preparar = preparar;
        this.#folga = folga;
    }

    /** Há uma busca em andamento. */
    get pensando() {
        return this.#soltar !== null;
    }

    /**
     * Procura o lance da cor da vez. Um pedido novo cancela o anterior.
     * @param {PartidaParaOMotor} jogo Copiado na hora; pode mudar depois.
     * @param {NumeroDoNivel} nivel
     * @param {number} [semente] Para repetir a mesma busca (padrão: ao acaso).
     * @param {boolean} [tudoVivo] A contagem não tira pedras mortas (js/busca.js).
     * @returns {Promise<ResultadoDaBusca | null>} null se o pedido foi cancelado.
     * @throws {Error} Se nenhum Worker conseguiu responder.
     */
    async pensar(jogo, nivel, semente = Math.floor(Math.random() * 2 ** 32), tudoVivo = false) {
        const partida = resumirPartida(jogo);
        const partes = dividirBusca(nivel, this.#maximo, semente);
        const respostas = await this.#fazerPedido(partes.map(parte => ({
            teto: parte.milissegundos,
            mensagem: id => ({ tipo: "pensar", id, partida, parte: tudoVivo ? { ...parte, tudoVivo } : parte }),
        })));
        return respostas && juntarResultados(/** @type {ResultadoDaBusca[]} */ (respostas));
    }

    /**
     * Avalia uma posição com uma busca de um Worker só, para a barra da
     * revisão (js/chances.js). A semente é fixa: a mesma posição dá sempre a
     * mesma conta. Também cancela o pedido anterior.
     * @param {PartidaParaOMotor} jogo Copiado na hora.
     * @param {{ playouts: number, milissegundos: number }} limites
     * @returns {Promise<ResultadoDaBusca | null>} null se o pedido foi cancelado.
     * @throws {Error} Se o Worker não conseguiu responder.
     */
    async avaliar(jogo, { playouts, milissegundos }) {
        const partida = resumirPartida(jogo);
        const parte = { playouts, milissegundos, semente: SEMENTE_DA_AVALIACAO, maxNos: MAX_NOS_DA_AVALIACAO };
        const respostas = await this.#fazerPedido([{ teto: milissegundos, mensagem: id => ({ tipo: "pensar", id, partida, parte }) }]);
        return respostas && /** @type {ResultadoDaBusca} */ (respostas[0]);
    }

    /**
     * As pedras mortas da posição, para a contagem. Também cancela o pedido anterior.
     * @param {PartidaParaOMotor} jogo Copiado na hora.
     * @returns {Promise<string[] | null>} "linha,coluna" de cada pedra; null se o pedido foi cancelado.
     * @throws {Error} Se o Worker não conseguiu responder.
     */
    async sugerirMortas(jogo) {
        const partida = resumirPartida(jogo);
        const respostas = await this.#fazerPedido([{ teto: TETO_DAS_MORTAS, mensagem: id => ({ tipo: "mortas", id, partida }) }]);
        return respostas && /** @type {string[]} */ (respostas[0]);
    }

    /**
     * Um pedido novo aos Workers, no lugar do anterior.
     * @param {Tarefa[]} tarefas Uma por Worker.
     * @returns {Promise<Resposta[] | null>} Pelo menos uma resposta, ou null se foi cancelado.
     */
    async #fazerPedido(tarefas) {
        this.cancelar();
        const id = ++this.#pedido;
        /** @type {Promise<null>} */
        const cancelado = new Promise(resolver => {
            this.#soltar = () => resolver(null);
        });
        try {
            const respostas = await Promise.race([cancelado, this.#distribuir(id, tarefas)]);
            if (!respostas || id !== this.#pedido) {
                return null;
            }
            if (respostas.length === 0) {
                throw new Error("O computador não conseguiu pensar (nenhum Worker respondeu).");
            }
            return respostas;
        } finally {
            if (id === this.#pedido) {
                this.#soltar = null;
            }
        }
    }

    /** Abandona a busca em andamento, se houver: a promessa dela devolve null. */
    cancelar() {
        if (!this.#soltar) {
            return;
        }
        this.#pedido++;
        this.#soltar();
        this.#soltar = null;
        for (const trabalhador of this.#trabalhadores) {
            trabalhador.postMessage({ tipo: "cancelar" });
        }
    }

    /** Cancela e desliga os Workers (libera a memória). Um `pensar` depois cria outros. */
    encerrar() {
        this.cancelar();
        for (const trabalhador of this.#trabalhadores) {
            trabalhador.terminate();
        }
        this.#trabalhadores = [];
    }

    /**
     * Manda as partes aos Workers e espera todos. Worker que falha ou não
     * responde fica de fora (e é trocado no próximo pedido).
     * @param {number} id
     * @param {Tarefa[]} tarefas
     * @returns {Promise<Resposta[]>}
     */
    async #distribuir(id, tarefas) {
        // Rede que falha ou não responde não prende o jogo: segue com as cópias que houver.
        this.#preparado ??= Promise.race([
            this.#preparar().catch(() => {}),
            new Promise(resolver => setTimeout(resolver, Math.min(ESPERA_DOS_ARQUIVOS, this.#folga))),
        ]);
        await this.#preparado;
        if (id !== this.#pedido) {
            return [];
        }
        while (this.#trabalhadores.length < tarefas.length) {
            this.#trabalhadores.push(this.#criar());
        }
        const respostas = await Promise.all(tarefas.map((tarefa, i) => this.#pedir(this.#trabalhadores[i], id, tarefa)));
        return respostas.filter(resposta => resposta !== null);
    }

    /**
     * Um pedido a um Worker; null se ele falhou ou passou do tempo.
     * @param {Trabalhador} trabalhador
     * @param {number} id
     * @param {Tarefa} tarefa
     * @returns {Promise<Resposta | null>}
     */
    #pedir(trabalhador, id, { teto, mensagem }) {
        const { promise, resolve } = /** @type {PromiseWithResolvers<Resposta | null>} */ (Promise.withResolvers());
        const descartar = () => {
            trabalhador.terminate();
            this.#trabalhadores = this.#trabalhadores.filter(outro => outro !== trabalhador);
            resolve(null);
        };
        // Pedido cancelado não descarta o Worker: ele já pode estar noutro.
        const prazo = setTimeout(() => id === this.#pedido ? descartar() : resolve(null), teto + this.#folga);
        trabalhador.onmessage = ({ data }) => {
            // Resposta atrasada de um pedido cancelado: ignora.
            if (data.id === id) {
                data.tipo === "resultado" ? resolve(data.resultado) : descartar();
            }
        };
        trabalhador.onerror = descartar;
        trabalhador.postMessage(mensagem(id));
        return promise.finally(() => clearTimeout(prazo));
    }
}
