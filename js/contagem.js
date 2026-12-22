// @ts-check
// =====================================================================
// contagem.js - As pedras mortas calculadas, na contagem de pontos, sem
// tela (testado).
// 1. Comparar as marcas do jogador com as do computador (ou do Mestre) e
//    fechar a contagem com ele: marcas iguais encerram; diferentes, ele
//    discorda e a dúvida se resolve jogando. Se depois de continuar ainda
//    discordarem, só saem as pedras que os dois marcaram.
// 2. SugestaoDeMortas: pede a conta ao Worker uma vez por posição e ignora
//    a resposta atrasada.
// A conta fica em js/mortas.js; a tela, em js/tela.js.
// =====================================================================

import { concordar, emContagem, outraCor } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */
/** @typedef {{ discordou?: boolean, discordouNoLance?: number }} Discordancia Parte da partida contra o computador ou o Mestre. */
/** @typedef {Pick<import("./adversario.js").Adversario, "sugerirMortas" | "cancelar">} QuemSugere */

/**
 * As pedras ("linha,coluna") que só um dos dois marcou como mortas.
 * @param {Jogo["mortas"]} mortas As marcas do jogador.
 * @param {readonly string[]} marcas As do computador.
 */
export function pedrasEmDesacordo(mortas, marcas) {
    const dele = new Set(marcas);
    return [...marcas.filter(chave => !mortas[chave]), ...Object.keys(mortas).filter(chave => !dele.has(chave))];
}

/** @param {readonly string[]} marcas @returns {Jogo["mortas"]} */
export const mortasDe = marcas => Object.fromEntries(marcas.map(chave => [chave, true]));

/**
 * O jogador concordou com a contagem: o computador confere.
 * @param {Jogo} jogo
 * @param {Cor} corDaMaquina
 * @param {readonly string[] | null} marcas As marcas do computador; null se a conta falhou (ele aceita as do jogador).
 * @param {boolean} jaDiscordaram Já continuaram a partida por causa de uma discordância.
 * @returns {{ motivo: string, discorda: boolean }} `discorda`: nada mudou, as marcas são diferentes.
 */
export function fecharContagem(jogo, corDaMaquina, marcas, jaDiscordaram) {
    if (emContagem(jogo) && marcas !== null && pedrasEmDesacordo(jogo.mortas, marcas).length > 0) {
        if (!jaDiscordaram) {
            return { motivo: "", discorda: true };
        }
        jogo.mortas = mortasDe(marcas.filter(chave => jogo.mortas[chave]));
    }
    const motivo = concordar(jogo, outraCor(corDaMaquina));
    return { motivo: motivo === "" ? concordar(jogo, corDaMaquina) : motivo, discorda: false };
}

/**
 * A partida continua por causa de uma discordância. Vale a primeira: numa
 * segunda, desfazer até entre as duas não apaga a que já aconteceu.
 * @param {Discordancia} partida
 * @param {Jogo} jogo
 */
export function anotarDiscordancia(partida, jogo) {
    if (!partida.discordou) {
        partida.discordou = true;
        partida.discordouNoLance = jogo.lances.length;
    }
}

/**
 * Se a partida voltou para antes da discordância (desfazer ou jogar a partir
 * de um lance da revisão), ela não aconteceu.
 * @param {Discordancia | null} partida
 * @param {Jogo} jogo
 */
export function esquecerDiscordancia(partida, jogo) {
    if (partida?.discordou && jogo.lances.length < (partida.discordouNoLance ?? Infinity)) {
        partida.discordou = false;
        delete partida.discordouNoLance;
    }
}

/**
 * @typedef {object} Conta
 * @property {Lance | undefined} lance O passe que abriu a contagem. O objeto, não o número: desfazer e passar de novo é outra contagem.
 * @property {"calculando" | "pronta" | "falhou"} estado
 * @property {readonly string[] | null} marcas
 */

/**
 * As pedras mortas da contagem aberta. Cada contagem gera um pedido só; se
 * ela é abandonada no meio, o pedido é cancelado. A resposta fica guardada
 * com a partida: entrar e sair da revisão não refaz a conta.
 */
export class SugestaoDeMortas {
    #quemSugere;
    #aoReceber;
    #aoMudar;
    /** @type {WeakMap<Jogo, Conta>} */
    #contas = new WeakMap();
    /** @type {Jogo | null} */
    #jogo = null;

    /**
     * @param {object} opcoes
     * @param {QuemSugere} opcoes.quemSugere
     * @param {(jogo: Jogo, marcas: readonly string[]) => void} opcoes.aoReceber Chamado uma vez, com as marcas prontas.
     * @param {() => void} opcoes.aoMudar Chamado depois da resposta ou da falha, para redesenhar.
     */
    constructor({ quemSugere, aoReceber, aoMudar }) {
        this.#quemSugere = quemSugere;
        this.#aoReceber = aoReceber;
        this.#aoMudar = aoMudar;
    }

    /** @returns {Conta | null} */
    get #conta() {
        return this.#jogo === null ? null : this.#contas.get(this.#jogo) ?? null;
    }

    get calculando() {
        return this.#conta?.estado === "calculando";
    }

    get falhou() {
        return this.#conta?.estado === "falhou";
    }

    /** As marcas da contagem aberta, ou null (sem contagem, calculando ou falhou). */
    get marcas() {
        return this.#conta?.marcas ?? null;
    }

    /**
     * Chamado a cada mudança na tela.
     * @param {Jogo | null} jogo A partida em contagem, ou null fora dela.
     */
    acompanhar(jogo) {
        const pedida = jogo === null ? undefined : this.#contas.get(jogo);
        if (jogo === this.#jogo && (jogo === null || (pedida !== undefined && pedida.lance === jogo.lances.at(-1)))) {
            return;
        }
        if (this.calculando && this.#jogo !== null) {
            this.#contas.delete(this.#jogo);
            this.#quemSugere.cancelar();
        }
        this.#jogo = jogo;
        if (jogo !== null && (pedida === undefined || pedida.lance !== jogo.lances.at(-1))) {
            void this.#pedir(jogo);
        }
    }

    /** Esquece a conta da partida: o próximo `acompanhar` pede de novo. @param {Jogo} jogo */
    esquecer(jogo) {
        if (!this.calculando) {
            this.#contas.delete(jogo);
            this.#jogo = null;
        }
    }

    /** @param {Jogo} jogo */
    async #pedir(jogo) {
        /** @type {Conta} */
        const conta = { lance: jogo.lances.at(-1), estado: "calculando", marcas: null };
        this.#contas.set(jogo, conta);
        try {
            const marcas = await this.#quemSugere.sugerirMortas(jogo);
            if (this.#conta !== conta) {
                return; // a contagem foi abandonada
            }
            if (marcas === null) {
                throw new Error("sem resposta");
            }
            conta.marcas = marcas;
            conta.estado = "pronta";
            this.#aoReceber(jogo, marcas);
        } catch (erro) {
            if (this.#conta !== conta) {
                return;
            }
            console.warn("Não deu para calcular as pedras mortas:", erro);
            conta.estado = "falhou";
        }
        this.#aoMudar();
    }
}
