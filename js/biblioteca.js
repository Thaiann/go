// @ts-check
// =====================================================================
// biblioteca.js - As partidas guardadas, no IndexedDB (o banco de dados do
// próprio navegador, que cabe muito mais que o localStorage). Sem tela: a
// lista "Minhas partidas" fica em telabiblioteca.js, e quem manda guardar é
// salvar.js, a cada mudança na partida.
//
// São duas gavetas com a mesma chave (o id da partida): "resumos", com o
// pouco que a lista mostra, e "partidas", com a partida inteira em texto.
// Assim a lista abre rápido mesmo com centenas de partidas.
//
// Sem IndexedDB (navegador que o bloqueia), nada aqui dá erro: os métodos
// devolvem false, null ou uma lista vazia, e o jogo segue só com a partida
// atual no localStorage.
// =====================================================================

import { ehCor, ehNivel } from "./escolha.js";
import { PERSONAGENS, lerJogadores } from "./personagens.js";
import { BRANCO, PRETO, calcularPontos, formatarPontos, nomeDaCor, outraCor } from "./regras.js";
import { NOME_DO_COMPUTADOR } from "./computador.js";

/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */

/**
 * A identidade de uma partida guardada (as datas são de Date.now()).
 * @typedef {object} Registro
 * @property {string} id
 * @property {number} criada Quando teve o 1º lance.
 * @property {number} mudada Quando mudou pela última vez; só cresce.
 */

/**
 * O que a lista mostra de uma partida.
 * @typedef {Registro & {
 *     tamanho: number,
 *     lances: number,
 *     situacao: "andamento" | "contagem" | "terminada",
 *     vez: Cor,
 *     motivoFim: import("./regras.js").MotivoDoFim,
 *     vencedor: Cor | null,
 *     diferenca: number | null,
 *     jogadores: Jogadores,
 *     computador: { cor: Cor, nivel: NumeroDoNivel } | null
 * }} Resumo
 */

export const NOME_DO_BANCO = "jogoDeGo";
const VERSAO_DO_BANCO = 1;
const RESUMOS = "resumos";
const PARTIDAS = "partidas";

// ---------------------------------------------------------------------
// 1. Lógica pura (testada)
// ---------------------------------------------------------------------

/**
 * A partida acabou de vez (desistência ou contagem aceita pelos dois)?
 * @param {Jogo} jogo
 */
export const partidaTerminada = jogo => jogo.motivoFim === "desistencia" || jogo.contagemConfirmada === true;

/**
 * Uma identidade nova. (Não usa crypto.randomUUID, que só existe em endereço
 * seguro: no celular pela rede local, o jogo abre por http.)
 * @returns {Registro}
 */
export function criarRegistro() {
    const agora = Date.now();
    const sorteio = [...crypto.getRandomValues(new Uint32Array(2))].map(numero => numero.toString(36)).join("");
    return { id: `${agora.toString(36)}-${sorteio}`, criada: agora, mudada: agora };
}

/** Uma data que o Date aceita (até 8,64e15 ms)? @param {unknown} valor */
const ehData = valor => typeof valor === "number" && Math.abs(valor) <= 8.64e15;

/**
 * A identidade guardada junto da partida, conferida; null se não há uma
 * que sirva (partidas salvas antes da biblioteca).
 * @param {unknown} guardado
 * @returns {Registro | null}
 */
export function lerRegistro(guardado) {
    if (typeof guardado !== "object" || guardado === null) {
        return null;
    }
    const { id, criada, mudada } = /** @type {Record<string, unknown>} */ (guardado);
    return typeof id === "string" && id !== "" && ehData(criada) && ehData(mudada)
        ? { id, criada: Number(criada), mudada: Number(mudada) }
        : null;
}

/**
 * @param {Registro} registro
 * @param {Jogo} jogo
 * @param {Jogadores} jogadores Os desta partida.
 * @param {PartidaDoComputador | null} computador
 * @returns {Resumo}
 */
export function resumirPartida({ id, criada, mudada }, jogo, jogadores, computador) {
    const terminada = partidaTerminada(jogo);
    const pontos = terminada && jogo.motivoFim !== "desistencia" ? jogo.resultado ?? calcularPontos(jogo) : null;
    const vencedor = pontos?.vencedor ?? jogo.vencedor;
    return {
        id, criada, mudada,
        tamanho: jogo.tamanho,
        lances: jogo.lances.length,
        situacao: terminada ? "terminada" : jogo.fim ? "contagem" : "andamento",
        vez: jogo.vez,
        motivoFim: jogo.motivoFim,
        vencedor: terminada && ehCor(vencedor) ? vencedor : null,
        diferenca: pontos?.diferenca ?? null,
        jogadores: structuredClone(jogadores),
        computador: computador === null ? null : { cor: computador.cor, nivel: computador.nivel }
    };
}

/**
 * Um resumo lido do banco, conferido: um estragado não pode quebrar a lista.
 * @param {any} guardado
 * @returns {Resumo | null}
 */
export function lerResumo(guardado) {
    const registro = lerRegistro(guardado);
    if (registro === null || ![9, 13, 19].includes(guardado.tamanho) || !Number.isInteger(guardado.lances)
        || !["andamento", "contagem", "terminada"].includes(guardado.situacao) || !ehCor(guardado.vez)) {
        return null;
    }
    const { tamanho, lances, situacao, vez, motivoFim, vencedor, diferenca, jogadores, computador } = guardado;
    return {
        ...registro, tamanho, lances, situacao, vez, motivoFim,
        vencedor: ehCor(vencedor) ? vencedor : null,
        diferenca: Number.isFinite(diferenca) ? diferenca : null,
        jogadores: lerJogadores(JSON.stringify(jogadores ?? {})),
        computador: ehCor(computador?.cor) && ehNivel(computador?.nivel) ? { cor: computador.cor, nivel: computador.nivel } : null
    };
}

/**
 * Como um jogador aparece na lista: o nome digitado ou, sem nome, o do
 * personagem, como no cartão da partida.
 * @param {Resumo} resumo
 * @param {Cor} cor
 */
export function nomeNaLista({ jogadores, computador }, cor) {
    if (computador?.cor === cor) {
        return `${NOME_DO_COMPUTADOR}, nível ${computador.nivel}`;
    }
    const { nome, personagem } = jogadores[cor];
    return nome || PERSONAGENS[personagem].nome;
}

/** "Ana (Preto) x Bia (Branco)". @param {Resumo} resumo */
export const quemJogou = resumo =>
    [PRETO, BRANCO].map(cor => `${nomeNaLista(resumo, /** @type {Cor} */ (cor))} (${nomeDaCor(/** @type {Cor} */ (cor))})`).join(" x ");

/**
 * Em que pé está a partida ou como ela acabou.
 * @param {Resumo} resumo
 */
export function situacaoDaPartida(resumo) {
    const { situacao, vez, vencedor, diferenca, motivoFim } = resumo;
    if (situacao === "andamento") {
        return `Em andamento, vez do ${nomeDaCor(vez)}`;
    }
    if (situacao === "contagem") {
        return "Na contagem de pontos";
    }
    if (vencedor === null) {
        return "Terminada";
    }
    return motivoFim === "desistencia" || diferenca === null
        ? `${nomeDaCor(vencedor)} venceu${motivoFim === "desistencia" ? `: ${nomeDaCor(outraCor(vencedor))} desistiu` : ""}`
        : `${nomeDaCor(vencedor)} venceu por ${formatarPontos(diferenca)} ${diferenca < 2 ? "ponto" : "pontos"}`;
}

// ---------------------------------------------------------------------
// 2. O banco
// ---------------------------------------------------------------------

/**
 * Espera a resposta de um pedido do IndexedDB (que é por eventos).
 * @template T
 * @param {IDBRequest<T>} pedido
 * @returns {Promise<T>}
 */
const resposta = pedido => new Promise((resolver, rejeitar) => {
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
});

/**
 * Espera a transação ser gravada de verdade.
 * @param {IDBTransaction} transacao
 * @returns {Promise<void>}
 */
const gravada = transacao => new Promise((resolver, rejeitar) => {
    transacao.oncomplete = () => resolver();
    transacao.onabort = transacao.onerror = () => rejeitar(transacao.error);
});

/** As partidas guardadas. O próprio IndexedDB põe em fila o que mexe nas mesmas gavetas. */
export class Biblioteca {
    /** @type {Promise<IDBDatabase | null>} */
    #banco = Promise.resolve(null);
    /** @type {IDBDatabase | null} A conexão atual. */
    #conexao = null;
    /** @type {string | null} */
    #nome = null;
    #disponivel = false;
    #jaAbriu = false;
    // Quem gravou por último cada partida: outra aba tem outro.
    #aba = criarRegistro().id;

    /** As partidas estão sendo guardadas? (false até abrir, sem IndexedDB ou se a última gravação falhou, por falta de espaço, por exemplo) */
    get disponivel() {
        return this.#disponivel;
    }

    /** O navegador tem o banco, mesmo que agora ele esteja falhando? */
    get jaAbriu() {
        return this.#jaAbriu;
    }

    /**
     * Abre o banco. Antes disso (é o caso do testes.html), nada é guardado.
     * @param {string} [nome]
     * @returns {Promise<boolean>} Deu certo?
     */
    async abrir(nome = NOME_DO_BANCO) {
        this.#nome = nome;
        this.#banco = this.#abrirBanco(nome);
        this.#disponivel = await this.#banco !== null;
        this.#jaAbriu ||= this.#disponivel;
        return this.#disponivel;
    }

    /** @param {string} nome @returns {Promise<IDBDatabase | null>} */
    async #abrirBanco(nome) {
        try {
            const pedido = indexedDB.open(nome, VERSAO_DO_BANCO);
            pedido.onupgradeneeded = () => {
                pedido.result.createObjectStore(RESUMOS, { keyPath: "id" });
                pedido.result.createObjectStore(PARTIDAS, { keyPath: "id" });
            };
            const banco = await resposta(pedido);
            // Outra aba quer apagar ou atualizar o banco, ou o navegador o fechou.
            // A próxima operação reabre (#usar), então as partidas seguem
            // "disponíveis". O aviso atrasado de uma conexão já trocada não conta.
            const caiu = () => {
                if (this.#conexao === banco) {
                    this.#banco = Promise.resolve(null);
                }
            };
            banco.onversionchange = () => { banco.close(); caiu(); };
            banco.onclose = caiu;
            this.#conexao = banco;
            return banco;
        } catch {
            return null;
        }
    }

    /** Fecha o banco (os testes apagam o deles depois). */
    async fechar() {
        this.#nome = null; // fechado de propósito: não reabre
        (await this.#banco)?.close();
        this.#banco = Promise.resolve(null);
        this.#disponivel = false;
    }

    /**
     * Faz a operação no banco. Se ela falhar, abre o banco de novo e repete,
     * uma vez só: o navegador pode derrubar a conexão com a página aberta (no
     * celular, em segundo plano), às vezes sem avisar. Repetir não estraga
     * nada: cada operação dá no mesmo se feita duas vezes.
     * @template T
     * @param {(banco: IDBDatabase) => Promise<T>} operacao
     * @returns {Promise<T>} Rejeita se nem assim deu.
     */
    async #usar(operacao) {
        const conexao = this.#banco;
        const banco = await conexao;
        if (banco !== null) {
            try {
                return await operacao(banco);
            } catch {
                // Tenta de novo, abaixo.
            }
        }
        // Outra operação pode já ter reaberto.
        if (this.#banco === conexao && this.#jaAbriu && this.#nome !== null) {
            banco?.close();
            this.#banco = this.#abrirBanco(this.#nome);
        }
        const novo = await this.#banco;
        if (novo === null) {
            throw new Error("sem o banco");
        }
        return operacao(novo);
    }

    /**
     * Guarda a partida, no lugar da versão anterior dela. Uma versão mais
     * nova que já está lá (de outra aba) fica.
     * @param {Resumo} resumo
     * @param {string} texto A partida inteira, como no localStorage.
     * @param {number} [aberta] A data da versão de que esta aba partiu; sem ela, não confere as outras abas.
     * @returns {Promise<boolean | null>} Está guardada? null (e nada muda) se
     *     outra aba apagou a partida ou jogou nela depois de "aberta".
     */
    async guardar(resumo, texto, aberta = Infinity) {
        try {
            const deOutraAba = await this.#usar(async banco => {
                const transacao = banco.transaction([RESUMOS, PARTIDAS], "readwrite");
                const fim = gravada(transacao);
                const resumos = transacao.objectStore(RESUMOS);
                const leitura = resumos.get(resumo.id);
                let outra = false;
                // Dentro do evento, e não depois de um await: a transação se
                // fecha sozinha quando fica sem pedidos.
                leitura.onsuccess = () => {
                    const { mudada = -Infinity, aba, apagada } = leitura.result ?? {};
                    outra = apagada === true || (aba !== this.#aba && mudada > aberta);
                    // Com a mesma data, é a mesma versão: já está lá.
                    if (!outra && mudada < resumo.mudada) {
                        resumos.put({ ...resumo, aba: this.#aba });
                        transacao.objectStore(PARTIDAS).put({ id: resumo.id, texto });
                    }
                };
                await fim;
                return outra;
            });
            this.#disponivel = true;
            return deOutraAba ? null : true;
        } catch {
            this.#disponivel = false;
            return false;
        }
    }

    /**
     * Os resumos, da partida mexida por último para a mais antiga; null se
     * não deu para ler.
     * @returns {Promise<Resumo[] | null>}
     */
    async listar() {
        try {
            const guardados = await this.#usar(banco => resposta(banco.transaction(RESUMOS).objectStore(RESUMOS).getAll()));
            return guardados.map(lerResumo).filter(resumo => resumo !== null).sort((a, b) => b.mudada - a.mudada);
        } catch {
            return null;
        }
    }

    /**
     * A partida inteira, em texto; null se não existe.
     * @param {string} id
     * @returns {Promise<string | null>}
     */
    async ler(id) {
        try {
            const texto = (await this.#usar(banco => resposta(banco.transaction(PARTIDAS).objectStore(PARTIDAS).get(id))))?.texto;
            return typeof texto === "string" ? texto : null;
        } catch {
            return null;
        }
    }

    /**
     * No lugar do resumo fica só a marca de apagada (que lerResumo ignora):
     * sem ela, uma aba com a partida ainda aberta a traria de volta.
     * @param {string} id
     * @returns {Promise<boolean>} Deu certo?
     */
    async apagar(id) {
        try {
            await this.#usar(banco => {
                const transacao = banco.transaction([RESUMOS, PARTIDAS], "readwrite");
                const fim = gravada(transacao);
                transacao.objectStore(RESUMOS).put({ id, apagada: true });
                transacao.objectStore(PARTIDAS).delete(id);
                return fim;
            });
            return true;
        } catch {
            return false;
        }
    }
}

/** A biblioteca do jogo (aberta por iniciarBiblioteca, em telabiblioteca.js). */
export const biblioteca = new Biblioteca();
