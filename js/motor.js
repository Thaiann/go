// @ts-check
// =====================================================================
// motor.js - Motor rápido de Go, para o adversário computador (MCTS).
// Faz o mesmo que regras.js (capturas, suicídio, ko e superko
// posicional), mas feito para jogar milhares de partidas por segundo:
// - tabuleiro em array tipado, com uma borda em volta (sem testar
//   "dentro do tabuleiro" a cada vizinho);
// - grupos incrementais: cada pedra sabe o grupo dela, e cada grupo
//   guarda as pedras (lista circular), o tamanho e as pseudoliberdades;
// - desfazer por pilha: toda escrita nos arrays é anotada num "rastro",
//   e o desfazer volta o rastro até a marca do lance;
// - hash Zobrist da posição (64 bits em dois números de 32), que guarda
//   todas as posições da partida para o superko.
// Não desenha nada e não depende da tela: roda também num Worker.
// regras.js continua sendo a referência (os testes comparam os dois).
// =====================================================================

import { BRANCO, PRETO, VAZIO } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */

/**
 * O que `Motor.doJogo` usa de um jogo de regras.js (o jogo inteiro serve; o
 * adversário manda aos Workers só isto, com a primeira posição no histórico).
 * @typedef {Pick<Jogo, "tamanho" | "tabuleiro" | "vez" | "passesSeguidos" | "lances">
 *     & { historico: Pick<Jogo, "tabuleiro" | "vez">[] }} PartidaParaOMotor
 */

/** Casa fora do tabuleiro (a borda em volta). */
export const BORDA = 3;

/** Lance "passar a vez" nas listas de lances do motor. */
export const PASSE = -1;

// Índice de cada array no rastro do desfazer.
const A_CASAS = 0;
const A_RAIZ = 1;
const A_PROXIMA = 2;
const A_LIBERDADES = 3;
const A_TAMANHO = 4;

/** Números guardados por lance na pilha do desfazer. */
const CAMPOS_DA_PILHA = 8;

/**
 * Pseudoliberdades: cada par (pedra do grupo, vizinho vazio) conta 1,
 * mesmo que o vizinho vazio seja o mesmo para duas pedras. São fáceis de
 * manter a cada lance e são zero exatamente quando as liberdades de
 * verdade são zero, que é o que importa para captura e suicídio.
 * (As liberdades de verdade, para atari etc., saem de `liberdadesDe`.)
 */

/**
 * Sorteador de 32 bits com semente (mulberry32), para as tabelas Zobrist
 * serem sempre as mesmas (o hash de uma posição não muda entre partidas).
 * @param {number} semente
 * @returns {() => number} Um inteiro de 32 bits sem sinal por chamada.
 */
function inteirosSorteados(semente) {
    let estado = semente >>> 0;
    return () => {
        estado = (estado + 0x6d2b79f5) >>> 0;
        let t = estado;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return (t ^ (t >>> 14)) >>> 0;
    };
}

/**
 * Junta as duas metades do hash numa chave de 53 bits (cabe num número
 * do JavaScript sem perder precisão), para usar num Map.
 * @param {number} alto
 * @param {number} baixo
 */
const chaveDoHash = (alto, baixo) => (alto >>> 0) * 0x200000 + (baixo & 0x1fffff);

/**
 * Motor de uma partida de Go. Os pontos são índices no array com borda:
 * `ponto(linha, coluna)` = (linha + 1) * largura + (coluna + 1).
 */
export class Motor {
    /** Número de linhas (e de colunas) do tabuleiro. */
    tamanho;
    /** Largura do array: o tamanho mais a borda dos dois lados. */
    largura;
    /** Quantas casas tem o array (com a borda). */
    total;
    /** Os 4 deslocamentos para os vizinhos: cima, baixo, esquerda, direita. */
    #direcoes;

    /** O que há em cada casa: VAZIO, PRETO, BRANCO ou BORDA. */
    #casas;
    /** A pedra que representa o grupo de cada pedra (a "raiz"). */
    #raiz;
    /** A próxima pedra do mesmo grupo (lista circular). */
    #proxima;
    /** Pseudoliberdades do grupo (vale na raiz). */
    #liberdades;
    /** Número de pedras do grupo (vale na raiz). */
    #tamanhoDoGrupo;
    /** Os arrays por índice, para o desfazer. @type {(Uint8Array | Int32Array)[]} */
    #arrays;

    /** Tabelas Zobrist: um número de 32 bits por (cor, ponto), em duas metades. */
    #zobristAlto;
    #zobristBaixo;
    /** Hash da posição atual. */
    #hashAlto = 0;
    #hashBaixo = 0;
    /** Quantas vezes cada posição (chave do hash) já apareceu na partida. @type {Map<number, number>} */
    #posicoes = new Map();
    /** Superko ligado (só fica desligado enquanto `doJogo` refaz um registro). */
    #superko = true;

    /** Rastro do desfazer: trios (array, índice, valor antigo). */
    #rastro = new Int32Array(1 << 12);
    #tamanhoDoRastro = 0;

    /**
     * Pilha do desfazer: um registro de CAMPOS_DA_PILHA números por lance,
     * com o que não está nos arrays (marca do rastro, vez, passes,
     * capturas, hash, último lance). Array tipado: nada de objeto novo
     * por lance, então o coletor de lixo não atrapalha as partidas rápidas.
     */
    #pilha = new Int32Array(CAMPOS_DA_PILHA * 256);
    /** Quantos lances há na pilha. */
    #lances = 0;

    /** De quem é a vez. @type {Cor} */
    vez = PRETO;
    /** Passes seguidos (2 encerram a partida). */
    passesSeguidos = 0;
    /** Pedras capturadas por cada cor (índice = cor). */
    capturas = new Int32Array(3);
    /** O último lance (ponto, PASSE, ou 0 se não houve). */
    ultimo = 0;

    /** Pilha de pontos para buscas (contagem, liberdades). */
    #aVisitar;
    /** Marcas de "já visitado" com geração, para não limpar o array a cada busca. */
    #visitado;
    #geracao = 0;

    /**
     * Cria um motor com o tabuleiro vazio e o preto começando.
     * @param {number} tamanho 9, 13 ou 19 (qualquer um de 2 a 25 funciona).
     */
    constructor(tamanho) {
        this.tamanho = tamanho;
        this.largura = tamanho + 2;
        this.total = this.largura * this.largura;
        this.#direcoes = [-this.largura, this.largura, -1, 1];
        this.#casas = new Uint8Array(this.total).fill(BORDA);
        this.#raiz = new Int32Array(this.total);
        this.#proxima = new Int32Array(this.total);
        this.#liberdades = new Int32Array(this.total);
        this.#tamanhoDoGrupo = new Int32Array(this.total);
        this.#arrays = [this.#casas, this.#raiz, this.#proxima, this.#liberdades, this.#tamanhoDoGrupo];
        for (let linha = 0; linha < tamanho; linha++) {
            for (let coluna = 0; coluna < tamanho; coluna++) {
                this.#casas[this.ponto(linha, coluna)] = VAZIO;
            }
        }
        // A tabela é a mesma para qualquer motor do mesmo tamanho (semente fixa).
        const sortear = inteirosSorteados(20261221 + tamanho);
        this.#zobristAlto = new Uint32Array(3 * this.total);
        this.#zobristBaixo = new Uint32Array(3 * this.total);
        for (let i = 0; i < 3 * this.total; i++) {
            this.#zobristAlto[i] = sortear();
            this.#zobristBaixo[i] = sortear();
        }
        this.#casasGuardadas = new Uint8Array(this.total);
        this.#aVisitar = new Int32Array(this.total);
        this.#visitado = new Uint32Array(this.total);
        // O tabuleiro vazio já é uma posição da partida.
        this.#posicoes.set(this.chave, 1);
    }

    /**
     * Cria um motor a partir de um jogo de regras.js: a primeira posição
     * do jogo (a do histórico, ou a atual se não houve lance) e depois os
     * lances, um por um, para o superko conhecer todas as posições.
     * @param {PartidaParaOMotor} jogo
     * @returns {Motor}
     * @throws {Error} Se algum lance do jogo não for aceito pelo motor.
     */
    static doJogo(jogo) {
        const motor = new Motor(jogo.tamanho);
        const primeira = jogo.historico[0] ?? jogo;
        motor.carregar(primeira.tabuleiro, primeira.vez);
        // Os lances do jogo são um registro: refeitos como foram jogados,
        // sem o superko (como o fazerLance de regras.js), mas cada posição
        // entra na memória, para os lances NOVOS respeitarem o superko.
        motor.#superko = false;
        for (const [indice, lance] of jogo.lances.entries()) {
            // Na lista podem vir dois lances seguidos da mesma cor (.sgf).
            motor.vez = lance.cor;
            if (lance.passe) {
                motor.passar();
            } else if (!motor.jogar(motor.ponto(lance.linha, lance.coluna))) {
                throw new Error(`O motor recusou o lance ${indice + 1} do jogo.`);
            }
        }
        motor.#superko = true;
        motor.vez = jogo.vez;
        // "Continuar jogando" zera os passes do jogo depois de dois passes
        // seguidos: o motor segue o jogo, senão ficaria no fim (etapa 18a).
        motor.passesSeguidos = jogo.passesSeguidos;
        return motor;
    }

    /**
     * Começa de novo a partir de uma posição pronta (lições, partidas em
     * andamento): põe as pedras sem capturar nada, e essa posição vira a
     * primeira da partida (sem lances para desfazer).
     * @param {import("./regras.js").Tabuleiro} tabuleiro `tabuleiro[linha][coluna]`.
     * @param {Cor} vez
     */
    carregar(tabuleiro, vez) {
        // Volta ao tabuleiro vazio (o resto dos arrays só vale em casas com pedra).
        this.#lances = 0;
        for (let linha = 0; linha < this.tamanho; linha++) {
            for (let coluna = 0; coluna < this.tamanho; coluna++) {
                this.#casas[this.ponto(linha, coluna)] = VAZIO;
            }
        }
        this.#hashAlto = 0;
        this.#hashBaixo = 0;
        // Põe as pedras como se fossem lances, mas sem captura.
        for (let linha = 0; linha < this.tamanho; linha++) {
            for (let coluna = 0; coluna < this.tamanho; coluna++) {
                const cor = tabuleiro[linha][coluna];
                if (cor !== VAZIO) {
                    this.#porPedra(this.ponto(linha, coluna), cor);
                }
            }
        }
        // Nada disso se desfaz: esquece o rastro e a memória de posições.
        this.#tamanhoDoRastro = 0;
        this.#posicoes.clear();
        this.#posicoes.set(this.chave, 1);
        this.vez = vez;
        this.passesSeguidos = 0;
        this.capturas.fill(0);
        this.ultimo = 0;
    }

    // -----------------------------------------------------------------
    // Pontos e leitura do tabuleiro
    // -----------------------------------------------------------------

    /**
     * O índice do ponto (linha, coluna) no array com borda.
     * @param {number} linha
     * @param {number} coluna
     */
    ponto(linha, coluna) {
        return (linha + 1) * this.largura + coluna + 1;
    }

    /** @param {number} ponto */
    linhaDe(ponto) {
        return Math.floor(ponto / this.largura) - 1;
    }

    /** @param {number} ponto */
    colunaDe(ponto) {
        return (ponto % this.largura) - 1;
    }

    /**
     * O que há no ponto: VAZIO, PRETO, BRANCO ou BORDA.
     * @param {number} ponto
     */
    cor(ponto) {
        return this.#casas[ponto];
    }

    /** Chave de 53 bits do hash Zobrist da posição atual (só as pedras). */
    get chave() {
        return chaveDoHash(this.#hashAlto, this.#hashBaixo);
    }

    /** Quantos lances (jogadas e passes) estão na pilha do desfazer. */
    get lances() {
        return this.#lances;
    }

    /** A partida acabou com dois passes seguidos. */
    get fim() {
        return this.passesSeguidos >= 2;
    }

    /**
     * As liberdades de verdade (sem repetir) do grupo da pedra no ponto.
     * Mais lenta que as pseudoliberdades: percorre o grupo.
     * @param {number} ponto
     */
    liberdadesDe(ponto) {
        if (this.#casas[ponto] !== PRETO && this.#casas[ponto] !== BRANCO) {
            return 0;
        }
        const geracao = this.#novaGeracao();
        let liberdades = 0;
        let pedra = ponto;
        do {
            for (const direcao of this.#direcoes) {
                const vizinho = pedra + direcao;
                if (this.#casas[vizinho] === VAZIO && this.#visitado[vizinho] !== geracao) {
                    this.#visitado[vizinho] = geracao;
                    liberdades++;
                }
            }
            pedra = this.#proxima[pedra];
        } while (pedra !== ponto);
        return liberdades;
    }

    /**
     * Escreve em `saida` as liberdades de verdade (sem repetir) do grupo
     * da pedra no ponto, parando ao chegar em `maximo` (para saber se um
     * grupo está em atari basta pedir 2). Usado pelas heurísticas do
     * adversário computador (js/heuristicas.js).
     * @param {number} ponto
     * @param {Int32Array} saida Precisa caber `maximo` pontos.
     * @param {number} maximo
     * @returns {number} Quantas liberdades foram escritas (até `maximo`).
     */
    liberdadesEm(ponto, saida, maximo) {
        if (this.#casas[ponto] !== PRETO && this.#casas[ponto] !== BRANCO) {
            return 0;
        }
        const geracao = this.#novaGeracao();
        let quantas = 0;
        let pedra = ponto;
        do {
            for (const direcao of this.#direcoes) {
                const vizinho = pedra + direcao;
                if (this.#casas[vizinho] === VAZIO && this.#visitado[vizinho] !== geracao) {
                    this.#visitado[vizinho] = geracao;
                    saida[quantas++] = vizinho;
                    if (quantas >= maximo) {
                        return quantas;
                    }
                }
            }
            pedra = this.#proxima[pedra];
        } while (pedra !== ponto);
        return quantas;
    }

    /**
     * Escreve em `saida` as pedras do grupo da pedra no ponto.
     * @param {number} ponto
     * @param {Int32Array} saida Precisa caber o grupo inteiro (`total` sempre cabe).
     * @returns {number} Quantas pedras foram escritas.
     */
    pedrasEm(ponto, saida) {
        if (this.#casas[ponto] !== PRETO && this.#casas[ponto] !== BRANCO) {
            return 0;
        }
        let quantas = 0;
        let pedra = ponto;
        do {
            saida[quantas++] = pedra;
            pedra = this.#proxima[pedra];
        } while (pedra !== ponto);
        return quantas;
    }

    /**
     * A pedra que representa o grupo (a mesma para todas as pedras dele):
     * serve para não olhar o mesmo grupo duas vezes.
     * @param {number} ponto Um ponto com pedra.
     */
    raizDe(ponto) {
        return this.#raiz[ponto];
    }

    /** Os 4 deslocamentos para os vizinhos (cima, baixo, esquerda, direita). Não altere. */
    get direcoes() {
        return this.#direcoes;
    }

    /**
     * Número de pedras do grupo da pedra no ponto.
     * @param {number} ponto
     */
    tamanhoDoGrupo(ponto) {
        return this.#tamanhoDoGrupo[this.#raiz[ponto]];
    }

    /**
     * Diz se o ponto vazio é um "olho" simples da cor: os 4 vizinhos são
     * pedras dela (ou a borda). Usado para não tapar o próprio olho.
     * @param {number} ponto
     * @param {Cor} cor
     */
    ehOlhoDe(ponto, cor) {
        if (this.#casas[ponto] !== VAZIO) {
            return false;
        }
        for (const direcao of this.#direcoes) {
            const casa = this.#casas[ponto + direcao];
            if (casa !== cor && casa !== BORDA) {
                return false;
            }
        }
        return true;
    }

    // -----------------------------------------------------------------
    // Lances
    // -----------------------------------------------------------------

    /**
     * Joga uma pedra da cor da vez no ponto. Se o lance é permitido
     * (ponto vazio, não é suicídio, não repete posição), faz o lance e
     * devolve true; se não, não muda nada e devolve false.
     * @param {number} ponto
     * @returns {boolean}
     */
    jogar(ponto) {
        if (this.#casas[ponto] !== VAZIO) {
            return false;
        }
        const cor = this.vez;
        const adversario = cor === PRETO ? BRANCO : PRETO;
        this.#empilhar();
        this.#porPedra(ponto, cor);

        // Captura os grupos adversários que ficaram sem liberdades.
        let capturadas = 0;
        for (const direcao of this.#direcoes) {
            const vizinho = ponto + direcao;
            if (this.#casas[vizinho] === adversario && this.#liberdades[this.#raiz[vizinho]] === 0) {
                capturadas += this.#remover(vizinho);
            }
        }

        // Suicídio (sem captura, o grupo da pedra nova ficou sem
        // liberdades) e superko (a posição já existiu): desfaz e recusa.
        if (this.#liberdades[this.#raiz[ponto]] === 0 || (this.#superko && this.#posicoes.has(this.chave))) {
            this.#desempilhar();
            return false;
        }

        this.capturas[cor] += capturadas;
        const chave = this.chave;
        this.#posicoes.set(chave, (this.#posicoes.get(chave) ?? 0) + 1);
        this.passesSeguidos = 0;
        this.ultimo = ponto;
        this.vez = adversario;
        return true;
    }

    /** O jogador da vez passa. (A posição não muda.) */
    passar() {
        this.#empilhar();
        const chave = this.chave;
        this.#posicoes.set(chave, (this.#posicoes.get(chave) ?? 0) + 1);
        this.passesSeguidos++;
        this.ultimo = PASSE;
        this.vez = this.vez === PRETO ? BRANCO : PRETO;
    }

    /**
     * Diz se a cor da vez pode jogar no ponto, sem mudar nada (joga e desfaz).
     * @param {number} ponto
     */
    podeJogar(ponto) {
        if (!this.jogar(ponto)) {
            return false;
        }
        this.desfazer();
        return true;
    }

    /**
     * Desfaz o último lance (jogada ou passe).
     * @returns {boolean} false se não havia lance para desfazer.
     */
    desfazer() {
        if (this.#lances === 0) {
            return false;
        }
        // A posição de agora sai da memória da partida.
        const chave = this.chave;
        const vezes = this.#posicoes.get(chave) ?? 0;
        if (vezes <= 1) {
            this.#posicoes.delete(chave);
        } else {
            this.#posicoes.set(chave, vezes - 1);
        }
        this.#desempilhar();
        return true;
    }

    // -----------------------------------------------------------------
    // Contagem (regra chinesa, por área, sem pedras mortas marcadas)
    // -----------------------------------------------------------------

    /**
     * Pedras + território de cada cor (território = região vazia que só
     * encosta numa cor). Sem komi: quem usa soma o komi ao branco.
     * @returns {{ pedras: Int32Array, territorio: Int32Array, area: Int32Array }} Índice = cor.
     */
    contarArea() {
        const pedras = new Int32Array(3);
        const territorio = new Int32Array(3);
        this.#contar(pedras, territorio);
        const area = new Int32Array(3);
        area[PRETO] = pedras[PRETO] + territorio[PRETO];
        area[BRANCO] = pedras[BRANCO] + territorio[BRANCO];
        return { pedras, territorio, area };
    }

    /**
     * Área do preto menos a do branco (sem komi), sem criar objetos: é a
     * contagem do fim de cada partida rápida do MCTS (js/busca.js).
     * @param {Uint8Array} [mortas] Pedras mortas (js/mortas.js): para cada
     *     ponto, a cor da pedra morta, ou 0. Elas contam como casa vazia, se
     *     ainda estiverem lá; o tabuleiro não muda.
     */
    saldoDeArea(mortas) {
        const pedras = this.#pedrasContadas.fill(0);
        const territorio = this.#territorioContado.fill(0);
        if (mortas) {
            this.#casasGuardadas.set(this.#casas);
            for (let ponto = 0; ponto < this.total; ponto++) {
                if (mortas[ponto] !== VAZIO && this.#casas[ponto] === mortas[ponto]) {
                    this.#casas[ponto] = VAZIO;
                }
            }
        }
        this.#contar(pedras, territorio);
        if (mortas) {
            this.#casas.set(this.#casasGuardadas);
        }
        return pedras[PRETO] + territorio[PRETO] - pedras[BRANCO] - territorio[BRANCO];
    }

    /** Arrays reaproveitados por `saldoDeArea`. */
    #pedrasContadas = new Int32Array(3);
    #territorioContado = new Int32Array(3);
    /** Cópia das casas enquanto `saldoDeArea` conta sem as pedras mortas. */
    #casasGuardadas;

    /**
     * Soma pedras e território de cada cor nos arrays dados (índice = cor).
     * @param {Int32Array} pedras Zerado.
     * @param {Int32Array} territorio Zerado.
     */
    #contar(pedras, territorio) {
        const geracao = this.#novaGeracao();
        for (let inicio = 0; inicio < this.total; inicio++) {
            const casa = this.#casas[inicio];
            if (casa === PRETO || casa === BRANCO) {
                pedras[casa]++;
                continue;
            }
            if (casa !== VAZIO || this.#visitado[inicio] === geracao) {
                continue;
            }
            // Espalha pela região vazia e anota as cores que encostam nela.
            let tamanhoDaRegiao = 0;
            let encosta = 0; // bit 1 = preto, bit 2 = branco
            let topo = 0;
            this.#aVisitar[topo++] = inicio;
            this.#visitado[inicio] = geracao;
            while (topo > 0) {
                const atual = this.#aVisitar[--topo];
                tamanhoDaRegiao++;
                for (const direcao of this.#direcoes) {
                    const vizinho = atual + direcao;
                    const corVizinho = this.#casas[vizinho];
                    if (corVizinho === VAZIO) {
                        if (this.#visitado[vizinho] !== geracao) {
                            this.#visitado[vizinho] = geracao;
                            this.#aVisitar[topo++] = vizinho;
                        }
                    } else if (corVizinho !== BORDA) {
                        encosta |= corVizinho;
                    }
                }
            }
            if (encosta === PRETO || encosta === BRANCO) {
                territorio[encosta] += tamanhoDaRegiao;
            }
        }
    }

    // -----------------------------------------------------------------
    // Partes internas: grupos, rastro e hash
    // -----------------------------------------------------------------

    /**
     * Põe uma pedra (sem capturar nada): grupo novo de 1, os grupos
     * vizinhos perdem a pseudoliberdade que o ponto era, e a pedra se
     * junta aos grupos da mesma cor encostados nela. Atualiza o hash.
     * @param {number} ponto
     * @param {Cor} cor
     */
    #porPedra(ponto, cor) {
        this.#escrever(A_CASAS, ponto, cor);
        this.#escrever(A_RAIZ, ponto, ponto);
        this.#escrever(A_PROXIMA, ponto, ponto);
        this.#escrever(A_TAMANHO, ponto, 1);
        let vazios = 0;
        for (const direcao of this.#direcoes) {
            if (this.#casas[ponto + direcao] === VAZIO) {
                vazios++;
            }
        }
        this.#escrever(A_LIBERDADES, ponto, vazios);
        this.#mudarHash(cor, ponto);

        for (const direcao of this.#direcoes) {
            const vizinho = ponto + direcao;
            const casa = this.#casas[vizinho];
            if (casa === PRETO || casa === BRANCO) {
                const raiz = this.#raiz[vizinho];
                this.#escrever(A_LIBERDADES, raiz, this.#liberdades[raiz] - 1);
            }
        }

        for (const direcao of this.#direcoes) {
            const vizinho = ponto + direcao;
            if (this.#casas[vizinho] === cor && this.#raiz[vizinho] !== this.#raiz[ponto]) {
                this.#juntar(this.#raiz[ponto], this.#raiz[vizinho]);
            }
        }
    }

    /**
     * Junta dois grupos da mesma cor: o menor passa para a raiz do maior.
     * @param {number} raizA
     * @param {number} raizB
     */
    #juntar(raizA, raizB) {
        let grande = raizA;
        let pequeno = raizB;
        if (this.#tamanhoDoGrupo[pequeno] > this.#tamanhoDoGrupo[grande]) {
            [grande, pequeno] = [pequeno, grande];
        }
        let pedra = pequeno;
        do {
            this.#escrever(A_RAIZ, pedra, grande);
            pedra = this.#proxima[pedra];
        } while (pedra !== pequeno);
        // Emenda as duas listas circulares trocando os "próximos" das raízes.
        const proximaGrande = this.#proxima[grande];
        this.#escrever(A_PROXIMA, grande, this.#proxima[pequeno]);
        this.#escrever(A_PROXIMA, pequeno, proximaGrande);
        this.#escrever(A_LIBERDADES, grande, this.#liberdades[grande] + this.#liberdades[pequeno]);
        this.#escrever(A_TAMANHO, grande, this.#tamanhoDoGrupo[grande] + this.#tamanhoDoGrupo[pequeno]);
    }

    /**
     * Tira do tabuleiro o grupo da pedra no ponto. Cada grupo vizinho
     * ganha uma pseudoliberdade por pedra encostada que saiu.
     * @param {number} ponto
     * @returns {number} Quantas pedras saíram.
     */
    #remover(ponto) {
        const cor = /** @type {Cor} */ (this.#casas[ponto]);
        const tamanho = this.#tamanhoDoGrupo[this.#raiz[ponto]];
        let pedra = ponto;
        do {
            this.#escrever(A_CASAS, pedra, VAZIO);
            this.#mudarHash(cor, pedra);
            pedra = this.#proxima[pedra];
        } while (pedra !== ponto);
        // Só depois de esvaziar o grupo todo: assim pedras do próprio
        // grupo (já vazias) não ganham liberdade à toa.
        do {
            for (const direcao of this.#direcoes) {
                const vizinho = pedra + direcao;
                const casa = this.#casas[vizinho];
                if (casa === PRETO || casa === BRANCO) {
                    const raiz = this.#raiz[vizinho];
                    this.#escrever(A_LIBERDADES, raiz, this.#liberdades[raiz] + 1);
                }
            }
            pedra = this.#proxima[pedra];
        } while (pedra !== ponto);
        return tamanho;
    }

    /**
     * Escreve num dos arrays anotando o valor antigo no rastro.
     * @param {number} qual A_CASAS, A_RAIZ...
     * @param {number} indice
     * @param {number} valor
     */
    #escrever(qual, indice, valor) {
        const array = this.#arrays[qual];
        if (this.#tamanhoDoRastro + 3 > this.#rastro.length) {
            const maior = new Int32Array(this.#rastro.length * 2);
            maior.set(this.#rastro);
            this.#rastro = maior;
        }
        this.#rastro[this.#tamanhoDoRastro++] = qual;
        this.#rastro[this.#tamanhoDoRastro++] = indice;
        this.#rastro[this.#tamanhoDoRastro++] = array[indice];
        array[indice] = valor;
    }

    /**
     * Guarda na pilha o que o lance pode mudar fora dos arrays.
     */
    #empilhar() {
        if ((this.#lances + 1) * CAMPOS_DA_PILHA > this.#pilha.length) {
            const maior = new Int32Array(this.#pilha.length * 2);
            maior.set(this.#pilha);
            this.#pilha = maior;
        }
        const pilha = this.#pilha;
        const base = this.#lances++ * CAMPOS_DA_PILHA;
        pilha[base] = this.#tamanhoDoRastro;
        pilha[base + 1] = this.vez;
        pilha[base + 2] = this.passesSeguidos;
        pilha[base + 3] = this.capturas[PRETO];
        pilha[base + 4] = this.capturas[BRANCO];
        pilha[base + 5] = this.#hashAlto;
        pilha[base + 6] = this.#hashBaixo;
        pilha[base + 7] = this.ultimo;
    }

    /** Volta tudo ao que era antes do último registro da pilha. */
    #desempilhar() {
        if (this.#lances === 0) {
            return;
        }
        const pilha = this.#pilha;
        const base = --this.#lances * CAMPOS_DA_PILHA;
        const rastro = this.#rastro;
        const arrays = this.#arrays;
        let topo = this.#tamanhoDoRastro;
        while (topo > pilha[base]) {
            topo -= 3;
            arrays[rastro[topo]][rastro[topo + 1]] = rastro[topo + 2];
        }
        this.#tamanhoDoRastro = topo;
        this.vez = /** @type {Cor} */ (pilha[base + 1]);
        this.passesSeguidos = pilha[base + 2];
        this.capturas[PRETO] = pilha[base + 3];
        this.capturas[BRANCO] = pilha[base + 4];
        this.#hashAlto = pilha[base + 5];
        this.#hashBaixo = pilha[base + 6];
        this.ultimo = pilha[base + 7];
    }

    /**
     * Liga ou desliga a pedra da cor no ponto, no hash (XOR).
     * @param {Cor} cor
     * @param {number} ponto
     */
    #mudarHash(cor, ponto) {
        const indice = cor * this.total + ponto;
        this.#hashAlto ^= this.#zobristAlto[indice];
        this.#hashBaixo ^= this.#zobristBaixo[indice];
    }

    /** Começa uma busca nova: muda a marca de "visitado" em vez de limpar o array. */
    #novaGeracao() {
        if (++this.#geracao === 0xffffffff) {
            this.#visitado.fill(0);
            this.#geracao = 1;
        }
        return this.#geracao;
    }
}
