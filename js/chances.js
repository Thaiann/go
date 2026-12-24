// @ts-check
// =====================================================================
// chances.js - A chance de vitória no lance mostrado de uma partida, para
// a barra da revisão (js/barrachance.js). Sem tela.
// Cada posição vai para um Web Worker (o mesmo do computador, por
// js/adversario.js), que faz uma busca curta. São duas passadas: uma
// rápida, para a barra responder logo, e outra que refina. Só se calculam
// o lance mostrado e os vizinhos dele, que devem vir a seguir.
// O que já foi calculado fica guardado pela sequência de lances: andar
// pela partida, trocar de variação ou abrir a revisão de novo não repete.
// =====================================================================

import { Adversario, conferirArquivos, trabalhadoresPara } from "./adversario.js";
import { BRANCO, PRETO, criarJogo, fazerLance } from "./regras.js";

/** @typedef {import("./arvore.js").No} No */
/** @typedef {import("./busca.js").ResultadoDaBusca} ResultadoDaBusca */
/** @typedef {import("./motor.js").PartidaParaOMotor} PartidaParaOMotor */
/** @typedef {import("./regras.js").Cor} Cor */

/** O que o cálculo usa do adversário (os testes passam um de mentira). */
/** @typedef {Pick<Adversario, "avaliar" | "encerrar">} Avaliador */

/**
 * Uma posição do caminho: a sequência de lances até ela e a partida para o motor.
 * @typedef {{ chave: string, partida: PartidaParaOMotor }} Posicao
 */

/**
 * As passadas: a rápida e a que refina. O teto de tempo é só para aparelho
 * lento. Medido em 2026-12-23, entre três sementes: a chance oscila ~0,08 com
 * 100 playouts, ~0,06 com 300 e ~0,04 com 800.
 */
export const PASSADAS = Object.freeze([
    Object.freeze({ playouts: 100, milissegundos: 1000 }),
    Object.freeze({ playouts: 800, milissegundos: 3000 }),
]);

/** Buscas ao mesmo tempo, no máximo: mais que isto só gasta bateria. */
const MAXIMO_DE_BUSCAS = 4;

/** O que se calcula, a partir do lance mostrado: ele, o próximo, o anterior e mais um. */
const VIZINHOS = Object.freeze([0, 1, -1, 2]);

/** Posições guardadas, no máximo (uma partida longa tem umas 300). */
const MAXIMO_GUARDADO = 5000;

/**
 * As posições de um caminho da árvore, na ordem. Um nó sem lance (só
 * comentário) repete a posição anterior, com a mesma chave.
 * @param {number} tamanho
 * @param {readonly No[]} linha Da raiz em diante.
 * @returns {Posicao[]}
 */
export function posicoesDaLinha(tamanho, linha) {
    // Refaz a partida uma vez só; o motor refaz os lances de cada posição
    // a partir do tabuleiro vazio.
    const jogo = criarJogo(tamanho);
    const vazio = { tabuleiro: criarJogo(tamanho).tabuleiro, vez: jogo.vez };
    /** @type {import("./regras.js").Lance[]} */
    const lances = [];
    let chave = String(tamanho);
    return linha.map(({ lance }) => {
        if (lance !== null) {
            fazerLance(jogo, lance);
            lances.push(lance);
            chave += `;${lance.cor}${lance.passe ? "p" : `${lance.linha},${lance.coluna}`}`;
        }
        return {
            chave,
            partida: {
                tamanho,
                tabuleiro: vazio.tabuleiro,
                vez: jogo.vez,
                // Depois de um ou dois passes também se avalia a posição como
                // se a partida seguisse: no fim, a busca não teria o que procurar.
                passesSeguidos: 0,
                lances: lances.slice(),
                historico: [vazio],
            },
        };
    });
}

/**
 * A chance do Preto, de 0 a 1: a média de todos os playouts, que oscila
 * menos que a taxa do melhor lance. null se a busca não fez nenhum.
 * @param {ResultadoDaBusca} resultado Com todos os lances em `melhores`.
 * @param {Cor} vez Quem joga na posição (a taxa da busca é a dele).
 */
export function chanceDoPreto({ melhores }, vez) {
    let visitas = 0;
    let vitorias = 0;
    for (const lance of melhores) {
        visitas += lance.visitas;
        vitorias += lance.taxa * lance.visitas;
    }
    return visitas === 0 ? null : vez === PRETO ? vitorias / visitas : 1 - vitorias / visitas;
}

/**
 * Quem ganhou na contagem, pelo resultado escrito num .sgf ("B+3.5").
 * Desistência ("B+R"), tempo e o resto dão null: não dizem quem estava
 * na frente no tabuleiro.
 * @param {string | undefined} resultado
 * @returns {Cor | null}
 */
export function vencedorNaContagem(resultado) {
    const cor = /^\s*([BW])\+\d+([.,]\d+)?\s*$/i.exec(resultado ?? "")?.[1].toUpperCase();
    return cor === "B" ? PRETO : cor === "W" ? BRANCO : null;
}

export class CalculoDeChances {
    #aoMudar;
    #criar;
    #buscas;
    /** O que já se sabe, por chave. @type {Map<string, { chance: number | null, passada: number }>} */
    #sabidas = new Map();
    /** O caminho pedido por último. @type {readonly No[]} */
    #linha = [];
    /** @type {Posicao[]} */
    #posicoes = [];
    /** O lance mostrado. */
    #atual = 0;
    /** Chaves de posições que um Worker está calculando. @type {Set<string>} */
    #emAndamento = new Set();
    /** @type {Avaliador[]} */
    #avaliadores = [];
    /** Buscas trabalhando agora. */
    #ativas = 0;
    /** Muda ao parar: o que ainda responder de antes não vale. */
    #rodada = 0;
    /** Nenhum Worker conseguiu calcular. */
    #falhou = false;

    /**
     * @param {() => void} aoMudar Chamada a cada posição calculada e quando o cálculo falha.
     * @param {object} [opcoes]
     * @param {number} [opcoes.buscas] Buscas ao mesmo tempo.
     * @param {() => Avaliador} [opcoes.criar]
     */
    constructor(aoMudar, { buscas = trabalhadoresPara(), criar } = {}) {
        this.#aoMudar = aoMudar;
        this.#buscas = Math.min(MAXIMO_DE_BUSCAS, buscas);
        // Os arquivos do Worker são conferidos uma vez, e não uma por busca.
        /** @type {Promise<void> | null} */
        let conferidos = null;
        this.#criar = criar ?? (() => new Adversario({ maximo: 1, preparar: () => conferidos ??= conferirArquivos() }));
    }

    get falhou() {
        return this.#falhou;
    }

    /**
     * Passa a calcular este lance do caminho e os vizinhos dele. Com o mesmo
     * lance e o mesmo caminho, nada muda.
     * @param {number} tamanho
     * @param {readonly No[]} linha
     * @param {number} atual O lance mostrado.
     */
    acompanhar(tamanho, linha, atual) {
        this.#atual = atual;
        if (linha !== this.#linha) {
            this.#linha = linha;
            this.#posicoes = posicoesDaLinha(tamanho, linha);
            this.#falhou = false;
            this.#limpar();
        }
        while (!this.#falhou && this.#ativas < this.#buscas && this.#proxima() !== null) {
            void this.#trabalhar(this.#avaliadores[this.#ativas] ??= this.#criar());
        }
    }

    /** O que se sabe do lance mostrado. */
    get #sabida() {
        const posicao = this.#posicoes[this.#atual];
        return posicao && this.#sabidas.get(posicao.chave);
    }

    /** A chance do Preto no lance mostrado (null = ainda não calculada). */
    get chance() {
        return this.#sabida?.chance ?? null;
    }

    /** O lance mostrado já passou por todas as passadas. */
    get pronta() {
        return this.#sabida?.passada === PASSADAS.length;
    }

    /** Para tudo e desliga os Workers; o que já foi calculado continua guardado. */
    parar() {
        this.#rodada++;
        this.#linha = [];
        this.#posicoes = [];
        this.#emAndamento.clear();
        this.#ativas = 0;
        this.#falhou = false;
        const avaliadores = this.#avaliadores;
        this.#avaliadores = [];
        avaliadores.forEach(avaliador => avaliador.encerrar());
    }

    /**
     * A próxima conta: primeiro as duas passadas do lance mostrado, depois
     * a rápida dos vizinhos e, no fim, a que refina os vizinhos.
     */
    #proxima() {
        const perto = VIZINHOS.map(passo => this.#posicoes[this.#atual + passo]).filter(posicao => posicao !== undefined);
        for (const grupo of [perto.slice(0, 1), perto]) {
            for (const [passada, limites] of PASSADAS.entries()) {
                const posicao = grupo.find(({ chave }) => (this.#sabidas.get(chave)?.passada ?? 0) === passada && !this.#emAndamento.has(chave));
                if (posicao) {
                    return { posicao, passada: passada + 1, limites };
                }
            }
        }
        return null;
    }

    /** Calcula uma posição atrás da outra, até acabarem. @param {Avaliador} avaliador */
    async #trabalhar(avaliador) {
        const rodada = this.#rodada;
        this.#ativas++;
        for (let tarefa = this.#proxima(); tarefa !== null && !this.#falhou; tarefa = this.#proxima()) {
            const { posicao: { chave, partida }, passada, limites } = tarefa;
            this.#emAndamento.add(chave);
            /** @type {ResultadoDaBusca | null} */
            let resultado = null;
            try {
                resultado = await avaliador.avaliar(partida, limites);
            } catch {
                // Sem resposta nem depois de trocar o Worker: tratado abaixo.
            }
            if (rodada !== this.#rodada) {
                return; // parou no meio
            }
            this.#emAndamento.delete(chave);
            if (resultado === null) {
                this.#falhou = true;
            } else {
                this.#sabidas.set(chave, { chance: chanceDoPreto(resultado, partida.vez), passada });
            }
            this.#aoMudar();
        }
        // As que ainda rodam ocupam os primeiros lugares da lista.
        this.#ativas--;
        this.#avaliadores.splice(this.#avaliadores.indexOf(avaliador), 1);
        this.#avaliadores.push(avaliador);
    }

    /** Memória cheia: fica só o que serve ao caminho de agora. */
    #limpar() {
        if (this.#sabidas.size > MAXIMO_GUARDADO) {
            const daLinha = new Set(this.#posicoes.map(({ chave }) => chave));
            for (const chave of this.#sabidas.keys()) {
                if (!daLinha.has(chave)) {
                    this.#sabidas.delete(chave);
                }
            }
        }
    }
}
