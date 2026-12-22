// @ts-check
// =====================================================================
// computador.js - A partida contra o computador, sem tela (testada).
// 1. Textos e contas pequenas: a descrição dos níveis, os jogadores com o
//    "Computador" no lugar de um deles e quando dá para desfazer.
// 2. TurnoDoComputador: decide quando o adversário (js/adversario.js)
//    começa a pensar, quando para e quando o lance dele ainda vale.
// A tela (js/tela.js) chama `acompanhar` a cada mudança; a escolha da cor
// e do nível fica em js/jogadores.js.
// =====================================================================

import { BRANCO, PRETO, podeDesfazer } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {Pick<import("./busca.js").ResultadoDaBusca, "linha" | "coluna">} LanceEscolhido -1 e -1 = passar. */

/**
 * Quem escolhe o lance: o Adversario (js/adversario.js) ou ele com a reserva.
 * @typedef {object} QuemPensa
 * @property {(jogo: Jogo, nivel: NumeroDoNivel, semente?: number, tudoVivo?: boolean) => Promise<LanceEscolhido | null>} pensar
 * @property {() => void} cancelar
 */

/**
 * Partida contra o computador (fica em app.computador; null nas outras).
 * @typedef {object} PartidaDoComputador
 * @property {Cor} cor A cor do computador.
 * @property {NumeroDoNivel} nivel
 * @property {Jogadores} jogadores Nome e personagem de cada cor só nesta partida (os de app.jogadores são da partida entre dois jogadores).
 * @property {boolean} [discordou] Já continuaram a partida por discordar das pedras mortas (js/contagem.js).
 * @property {number} [discordouNoLance] Quantos lances a partida tinha nessa hora.
 * @property {boolean} [marcou] Já pôs as marcas dele nesta contagem: daí em diante, valem as do jogador, mesmo que ele tire todas.
 */

export const NOME_DO_COMPUTADOR = "Computador";

/** O que cada nível quer dizer para quem está escolhendo. @type {Readonly<Record<NumeroDoNivel, string>>} */
export const DESCRICAO_DO_NIVEL = Object.freeze({
    1: "para começar",
    2: "fácil",
    3: "médio",
    4: "difícil",
    5: "o mais forte (pensa alguns segundos)",
});

/** Pausa mínima antes do lance: nos níveis rápidos a resposta sairia junto com a pedra do jogador. */
export const PAUSA_DO_COMPUTADOR = 600;

/**
 * Os jogadores com o computador no lugar de uma cor (o personagem fica).
 * @param {Jogadores} jogadores Não muda.
 * @param {Cor} cor
 * @returns {Jogadores}
 */
export const comOComputador = (jogadores, cor) => ({ ...jogadores, [cor]: { ...jogadores[cor], nome: NOME_DO_COMPUTADOR } });

/**
 * Os mesmos jogadores com as cores trocadas, numa cópia: quem já está
 * jogando com `jogadores` não percebe.
 * @param {Jogadores} jogadores Não muda.
 * @returns {Jogadores}
 */
export const trocarCores = jogadores => ({ [PRETO]: { ...jogadores[BRANCO] }, [BRANCO]: { ...jogadores[PRETO] } });

/**
 * Contra o computador, desfazer volta até a vez do jogador: só faz sentido
 * se o jogador já fez algum lance (a abertura do computador não conta).
 * @param {Jogo} jogo
 * @param {Cor} corDoComputador
 */
export const podeDesfazerContraOComputador = (jogo, corDoComputador) =>
    podeDesfazer(jogo) && jogo.lances.some(({ cor }) => cor !== corDoComputador);

/**
 * Quem pensa com uma reserva: se o motor falhar (Worker bloqueado ou
 * quebrado), a reserva escolhe o lance, até o fim daquela partida.
 * @param {QuemPensa} quemPensa
 * @param {(jogo: Jogo, nivel: NumeroDoNivel) => readonly [linha: number, coluna: number] | null} reserva null = passar.
 * @returns {QuemPensa}
 */
export function comReserva(quemPensa, reserva) {
    /** Partidas em que o motor falhou. @type {WeakSet<Jogo>} */
    const semMotor = new WeakSet();
    return {
        cancelar: () => quemPensa.cancelar(),
        async pensar(jogo, nivel, semente, tudoVivo) {
            if (!semMotor.has(jogo)) {
                try {
                    return await quemPensa.pensar(jogo, nivel, semente, tudoVivo);
                } catch (erro) {
                    console.warn("O motor falhou; vale a lógica de reserva:", erro);
                    semMotor.add(jogo);
                }
            }
            const [linha, coluna] = reserva(jogo, nivel) ?? [-1, -1];
            return { linha, coluna };
        },
    };
}

/** @param {number} ms */
const esperar = ms => new Promise(resolver => setTimeout(resolver, ms));

/**
 * A vez do computador. Cada posição gera no máximo um pedido; se ela muda
 * (desfazer, desistir, sair, revisar), o pedido é cancelado e a resposta
 * atrasada é ignorada, então não há lance fantasma.
 */
export class TurnoDoComputador {
    #quemPensa;
    #jogar;
    #aoMudar;
    #pausa;
    /** O pedido da posição atual. @type {{ jogo: Jogo, lances: number, falhou: boolean } | null} */
    #pedido = null;

    /**
     * @param {object} opcoes
     * @param {QuemPensa} opcoes.quemPensa
     * @param {(resultado: LanceEscolhido) => string} opcoes.jogar Faz o lance; devolve "" ou o motivo de não poder.
     * @param {() => void} opcoes.aoMudar Chamado depois do lance ou da falha, para redesenhar.
     * @param {number} [opcoes.pausa]
     */
    constructor({ quemPensa, jogar, aoMudar, pausa = PAUSA_DO_COMPUTADOR }) {
        this.#quemPensa = quemPensa;
        this.#jogar = jogar;
        this.#aoMudar = aoMudar;
        this.#pausa = pausa;
    }

    /** O computador não conseguiu dar o lance desta posição. */
    get falhou() {
        return this.#pedido?.falhou ?? false;
    }

    /**
     * Chamado a cada mudança na tela.
     * @param {Jogo | null} jogo A partida, se é a vez do computador; senão, null.
     * @param {NumeroDoNivel} nivel
     * @param {boolean} [tudoVivo] A contagem não vai tirar pedras mortas (js/busca.js).
     */
    acompanhar(jogo, nivel, tudoVivo = false) {
        const pedido = this.#pedido;
        if (jogo !== null && pedido?.jogo === jogo && pedido.lances === jogo.lances.length) {
            return; // já está pensando nesta posição (ou falhou nela)
        }
        if (pedido !== null) {
            this.#pedido = null;
            this.#quemPensa.cancelar();
        }
        if (jogo !== null) {
            this.#pensar(jogo, nivel, tudoVivo);
        }
    }

    /** Esquece a falha: o próximo `acompanhar` pensa de novo. */
    tentarDeNovo() {
        if (this.falhou) {
            this.#pedido = null;
        }
    }

    /**
     * @param {Jogo} jogo
     * @param {NumeroDoNivel} nivel
     * @param {boolean} tudoVivo
     */
    async #pensar(jogo, nivel, tudoVivo) {
        const pedido = { jogo, lances: jogo.lances.length, falhou: false };
        this.#pedido = pedido;
        try {
            const [resultado] = await Promise.all([this.#quemPensa.pensar(jogo, nivel, undefined, tudoVivo), esperar(this.#pausa)]);
            if (pedido !== this.#pedido) {
                return; // a partida mudou enquanto ele pensava
            }
            const motivo = resultado === null ? "sem resposta" : this.#jogar(resultado);
            if (motivo !== "") {
                throw new Error(motivo);
            }
            this.#pedido = null;
        } catch (erro) {
            if (pedido !== this.#pedido) {
                return;
            }
            console.warn("O computador não conseguiu jogar:", erro);
            pedido.falhou = true;
        }
        this.#aoMudar();
    }
}
