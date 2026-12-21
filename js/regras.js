// @ts-check
// =====================================================================
// regras.js - Lógica das regras do Go.
// Este arquivo NÃO desenha nada na tela: só guarda o estado do jogo
// e decide o que é permitido. O desenho fica em tela.js.
// =====================================================================

// Valores possíveis de cada cruzamento do tabuleiro.
export const VAZIO = 0;
export const PRETO = 1;
export const BRANCO = 2;

/** Pontos extras do branco por começar depois. O meio ponto evita empate. */
export const KOMI = 7.5;

// ---------------------------------------------------------------------
// Tipos (JSDoc): conferidos pelo TypeScript, não mudam o código.
// ---------------------------------------------------------------------

/** @typedef {typeof PRETO | typeof BRANCO} Cor Cor de uma pedra (ou de um jogador). */
/** @typedef {Cor | typeof VAZIO} Casa O que há num cruzamento: uma pedra ou nada. */
/** @typedef {Casa[][]} Tabuleiro `tabuleiro[linha][coluna]`. */
/** @typedef {[linha: number, coluna: number]} Coordenada Um ponto como par `[linha, coluna]`. */
/** @typedef {{ linha: number, coluna: number }} PontoDoTabuleiro Um ponto com nomes. */

/**
 * Qualquer coisa que tenha um tamanho e um tabuleiro: o jogo inteiro ou só
 * um rascunho para testar jogadas.
 * @typedef {object} Posicao
 * @property {number} tamanho Número de linhas (e de colunas).
 * @property {Tabuleiro} tabuleiro As pedras.
 */

/**
 * Um valor para cada cor: `{ [PRETO]: ..., [BRANCO]: ... }`.
 * @template T
 * @typedef {Record<Cor, T>} PorCor
 */

/**
 * Um lance da partida, na ordem em que foi jogado (vai para o .sgf).
 * @typedef {{ cor: Cor, linha: number, coluna: number, passe?: undefined }
 *         | { cor: Cor, passe: true, linha?: undefined, coluna?: undefined }} Lance
 */

/** @typedef {"" | "passes" | "desistencia"} MotivoDoFim */

/**
 * O resultado da contagem (regra chinesa, por área).
 * @typedef {object} Pontos
 * @property {PorCor<number>} pedras Pedras vivas de cada cor.
 * @property {PorCor<number>} territorio Pontos vazios cercados por cada cor.
 * @property {PorCor<number>} total Pedras + território (+ komi para o branco).
 * @property {Cor} vencedor Quem fez mais pontos (com o komi não há empate).
 * @property {number} diferenca Por quantos pontos.
 * @property {Casa[][]} donos De quem é cada ponto vazio (VAZIO = de ninguém).
 */

/**
 * O estado completo de uma partida.
 * @typedef {object} Jogo
 * @property {number} tamanho Número de linhas e de colunas.
 * @property {Tabuleiro} tabuleiro As pedras: `tabuleiro[linha][coluna]`.
 * @property {Cor} vez De quem é a vez (o preto sempre começa).
 * @property {PontoDoTabuleiro | null} ultimaJogada A última pedra colocada.
 * @property {PorCor<number>} capturas Pedras capturadas por cada um.
 * @property {string | null} posicaoAnterior O tabuleiro (em texto) de antes da última jogada, para a mensagem do ko simples (o superko usa o histórico).
 * @property {number} passesSeguidos Passes seguidos (2 encerram a partida).
 * @property {Casa} ultimoPasse Cor de quem acabou de passar (VAZIO se a última ação foi uma jogada).
 * @property {boolean} fim A partida acabou (ou está na contagem).
 * @property {MotivoDoFim} motivoFim Como a partida acabou.
 * @property {Casa} vencedor Quem ganhou (na desistência ou depois da contagem).
 * @property {Record<string, true>} mortas Pedras marcadas como mortas na contagem ("linha,coluna").
 * @property {PorCor<boolean>} acordo Quem já concordou com a contagem.
 * @property {boolean} contagemConfirmada Os dois concordaram.
 * @property {Pontos | null} resultado Os pontos finais, guardados quando os dois concordam.
 * @property {CopiaDoJogo[]} historico Cópias de antes de cada jogada ou passe, para o "Desfazer".
 * @property {Lance[]} lances Os lances na ordem (para a revisão e o .sgf).
 */

/** @typedef {Omit<Jogo, "historico" | "lances">} CopiaDoJogo Uma foto do jogo no histórico. */

/**
 * Cria uma grade tamanho x tamanho com o mesmo valor em todos os pontos.
 * @template T
 * @param {number} tamanho
 * @param {T} valor
 * @returns {T[][]}
 */
export function criarGrade(tamanho, valor) {
    return Array.from({ length: tamanho }, () => Array(tamanho).fill(valor));
}

/**
 * Chave de texto de um ponto ("linha,coluna"), usada nos objetos que
 * guardam pontos (pedras mortas, pontos já visitados...).
 * @param {number} linha
 * @param {number} coluna
 * @returns {string}
 */
export function chaveDe(linha, coluna) {
    return `${linha},${coluna}`;
}

/**
 * Cria um jogo novo, com o tabuleiro vazio e o preto começando.
 * @param {number} tamanho Número de linhas (9 para o tabuleiro 9x9).
 * @returns {Jogo}
 */
export function criarJogo(tamanho) {
    return {
        tamanho,
        tabuleiro: criarGrade(tamanho, /** @type {Casa} */ (VAZIO)),
        vez: PRETO,
        ultimaJogada: null,
        capturas: { [PRETO]: 0, [BRANCO]: 0 },
        posicaoAnterior: null,
        passesSeguidos: 0,
        ultimoPasse: VAZIO,
        fim: false,
        motivoFim: "",
        vencedor: VAZIO,
        mortas: {},
        acordo: { [PRETO]: false, [BRANCO]: false },
        contagemConfirmada: false,
        resultado: null,
        historico: [],
        lances: []
    };
}

/**
 * Devolve a cor do adversário.
 * @param {Cor} cor
 * @returns {Cor}
 */
export function outraCor(cor) {
    return cor === PRETO ? BRANCO : PRETO;
}

/**
 * Diz se o ponto (linha, coluna) está dentro do tabuleiro.
 * @param {Posicao} jogo
 * @param {number} linha
 * @param {number} coluna
 */
export function dentroDoTabuleiro(jogo, linha, coluna) {
    return linha >= 0 && linha < jogo.tamanho && coluna >= 0 && coluna < jogo.tamanho;
}

/**
 * Confere se a jogada é permitida (sem olhar suicídio nem ko, que
 * dependem das capturas: isso fica em `avaliarJogada`).
 * @param {Pick<Jogo, "fim" | "tamanho" | "tabuleiro">} jogo
 * @param {number} linha
 * @param {number} coluna
 * @returns {string} "" quando pode, ou o motivo quando não pode.
 */
export function motivoJogadaProibida(jogo, linha, coluna) {
    if (jogo.fim) {
        return "A partida acabou.";
    }
    if (!dentroDoTabuleiro(jogo, linha, coluna)) {
        return "Fora do tabuleiro.";
    }
    if (jogo.tabuleiro[linha][coluna] !== VAZIO) {
        return "Já tem uma pedra aí.";
    }
    return "";
}

/**
 * Devolve os vizinhos de um ponto: cima, baixo, esquerda e direita.
 * Diagonal não conta. Pontos fora do tabuleiro ficam de fora da lista.
 * @param {Posicao} jogo
 * @param {number} linha
 * @param {number} coluna
 * @returns {Coordenada[]}
 */
export function vizinhos(jogo, linha, coluna) {
    /** @type {Coordenada[]} */
    const candidatos = [
        [linha - 1, coluna],
        [linha + 1, coluna],
        [linha, coluna - 1],
        [linha, coluna + 1]
    ];
    return candidatos.filter(([l, c]) => dentroDoTabuleiro(jogo, l, c));
}

/**
 * Um grupo de pedras ligadas e as liberdades dele.
 * @typedef {object} Grupo
 * @property {Coordenada[]} pedras Todas as pedras do grupo.
 * @property {Coordenada[]} liberdades Os pontos vazios vizinhos do grupo, sem repetir.
 */

/**
 * Acha o grupo da pedra em (linha, coluna): todas as pedras da mesma cor
 * ligadas a ela na horizontal ou vertical, e as liberdades do grupo
 * (os pontos vazios vizinhos de qualquer pedra do grupo, sem repetir).
 * @param {Posicao} jogo
 * @param {number} linha
 * @param {number} coluna
 * @returns {Grupo}
 */
export function grupoDe(jogo, linha, coluna) {
    const cor = jogo.tabuleiro[linha][coluna];
    /** @type {Coordenada[]} */
    const pedras = [];
    /** @type {Coordenada[]} */
    const liberdades = [];
    /** @type {Record<string, true>} */
    const visitado = { [chaveDe(linha, coluna)]: true }; // pontos já olhados
    /** @type {Coordenada[]} */
    const aVisitar = [[linha, coluna]];

    // Vai "espalhando" a partir da primeira pedra, como tinta escorrendo.
    for (let atual = aVisitar.pop(); atual; atual = aVisitar.pop()) {
        pedras.push(atual);

        for (const [l, c] of vizinhos(jogo, atual[0], atual[1])) {
            const chave = chaveDe(l, c);
            if (visitado[chave]) {
                continue;
            }
            if (jogo.tabuleiro[l][c] === cor) {
                // Mesma cor: faz parte do grupo.
                visitado[chave] = true;
                aVisitar.push([l, c]);
            } else if (jogo.tabuleiro[l][c] === VAZIO) {
                // Vazio: é uma liberdade do grupo.
                visitado[chave] = true;
                liberdades.push([l, c]);
            }
        }
    }

    return { pedras, liberdades };
}

/**
 * Tira do tabuleiro todas as pedras de um grupo.
 * @param {Posicao} jogo
 * @param {Coordenada[]} pedras
 */
export function removerPedras(jogo, pedras) {
    for (const [l, c] of pedras) {
        jogo.tabuleiro[l][c] = VAZIO;
    }
}

// ---------------------------------------------------------------------
// Histórico e "Desfazer"
// ---------------------------------------------------------------------

/**
 * Guarda no histórico uma cópia completa do jogo como está agora
 * (tabuleiro, vez, capturas, situação do ko, passes...).
 * O próprio histórico e a lista de lances ficam de fora da cópia
 * (a lista de lances só cresce no fim, então o "Desfazer" só tira o último).
 * @param {Jogo} jogo
 */
export function guardarNoHistorico(jogo) {
    const { historico, lances, ...resto } = jogo;
    historico.push(structuredClone(resto));
}

/**
 * Diz se dá para desfazer agora: precisa ter algo no histórico, e a
 * partida não pode ter acabado de vez (desistência ou contagem aceita
 * pelos dois). Na contagem ainda em andamento, dá para desfazer o
 * último passe e voltar a jogar.
 * @param {Jogo} jogo
 */
export function podeDesfazer(jogo) {
    return jogo.historico.length > 0 && jogo.motivoFim !== "desistencia" && !jogo.contagemConfirmada;
}

/**
 * Volta o jogo para como estava antes da última jogada ou passe.
 * Pode ser usado várias vezes seguidas, até o início da partida.
 * @param {Jogo} jogo
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function desfazer(jogo) {
    const anterior = jogo.historico.at(-1);
    if (!anterior) {
        return "Não há jogada para desfazer.";
    }
    if (!podeDesfazer(jogo)) {
        return "A partida acabou.";
    }
    jogo.historico.pop();
    // "historico" e "lances" continuam os mesmos. (A cópia não tem esses
    // dois, mas partidas salvas por versões antigas têm, com null.)
    const { historico, lances, ...semListas } = /** @type {CopiaDoJogo & Partial<Pick<Jogo, "historico" | "lances">>} */ (anterior);
    Object.assign(jogo, semListas);
    // Cada cópia do histórico corresponde a um lance: tira o último.
    jogo.lances.pop();
    return "";
}

/**
 * Faz uma cópia do tabuleiro, para testar uma jogada sem mexer no original.
 * @param {Tabuleiro} tabuleiro
 * @returns {Tabuleiro}
 */
export function copiarTabuleiro(tabuleiro) {
    return tabuleiro.map(linha => linha.slice());
}

/**
 * Transforma o tabuleiro num texto, para comparar duas posições facilmente.
 * @param {Tabuleiro} tabuleiro
 */
export function tabuleiroEmTexto(tabuleiro) {
    return tabuleiro.map(linha => linha.join("")).join("/");
}

/**
 * Tenta colocar uma pedra da cor da vez no ponto (linha, coluna).
 * Se puder, coloca a pedra, captura os grupos do adversário que ficaram
 * sem liberdades e passa a vez. Se não puder, não muda nada.
 * A pedra colocada nunca se move: só existe a ação de colocar.
 * @param {Jogo} jogo
 * @param {number} linha
 * @param {number} coluna
 * @param {OpcoesDaJogada} [opcoes]
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function jogar(jogo, linha, coluna, opcoes) {
    const avaliacao = avaliarJogada(jogo, linha, coluna, opcoes);
    if (avaliacao.tabuleiro === null) {
        return avaliacao.motivo;
    }

    // Jogada aceita: guarda uma cópia do jogo para o "Desfazer",
    // guarda a posição de agora (para o ko) e aplica o rascunho.
    const cor = jogo.vez;
    guardarNoHistorico(jogo);
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.tabuleiro = avaliacao.tabuleiro;
    jogo.capturas[cor] += avaliacao.capturadas;
    jogo.ultimaJogada = { linha, coluna };
    jogo.lances.push({ cor, linha, coluna });
    jogo.passesSeguidos = 0;
    jogo.ultimoPasse = VAZIO;
    jogo.vez = outraCor(cor);
    return "";
}

// ---------------------------------------------------------------------
// Superko posicional (regra chinesa oficial)
// ---------------------------------------------------------------------

/**
 * O texto de um tabuleiro e quantas pedras ele tem, guardados por cópia
 * do histórico. As cópias nunca mudam depois de guardadas, então cada
 * uma vira texto uma vez só (o WeakMap esquece as que o "Desfazer" jogou fora).
 * @type {WeakMap<object, { texto: string, pedras: number }>}
 */
const posicaoDaCopia = new WeakMap();

/**
 * Quantas pedras (das duas cores) há no tabuleiro.
 * @param {Tabuleiro} tabuleiro
 */
export function contarPedras(tabuleiro) {
    let pedras = 0;
    for (const linha of tabuleiro) {
        for (const casa of linha) {
            if (casa !== VAZIO) {
                pedras++;
            }
        }
    }
    return pedras;
}

/**
 * Diz se o tabuleiro já apareceu antes nesta partida (superko posicional:
 * nenhuma jogada pode recriar uma posição que já existiu, não importa de
 * quem era a vez). As posições de antes são as do histórico: cada jogada
 * e cada passe guardam lá a posição de antes deles.
 * Para ser rápido, só compara o texto com posições que têm o mesmo número
 * de pedras (duas posições iguais têm, claro, a mesma contagem).
 * @param {{ historico?: readonly { tabuleiro: Tabuleiro }[] }} jogo
 * @param {Tabuleiro} tabuleiro A posição que a jogada criaria.
 * @returns {boolean}
 */
export function repetePosicao(jogo, tabuleiro) {
    const historico = jogo.historico ?? [];
    if (historico.length === 0) {
        return false;
    }
    const pedras = contarPedras(tabuleiro);
    /** @type {string | undefined} */
    let texto;
    for (const copia of historico) {
        let posicao = posicaoDaCopia.get(copia);
        if (!posicao) {
            posicao = { texto: tabuleiroEmTexto(copia.tabuleiro), pedras: contarPedras(copia.tabuleiro) };
            posicaoDaCopia.set(copia, posicao);
        }
        if (posicao.pedras === pedras && posicao.texto === (texto ??= tabuleiroEmTexto(tabuleiro))) {
            return true;
        }
    }
    return false;
}

/**
 * O que acontece se a pedra for colocada: o motivo de não poder, ou o
 * tabuleiro novo e quantas pedras saíram.
 * @typedef {{ motivo: string, tabuleiro: null, capturadas: 0 }
 *         | { motivo: "", tabuleiro: Tabuleiro, capturadas: number }} AvaliacaoDaJogada
 */

/**
 * Opções de uma jogada. `superko: false` só serve para REFAZER um
 * registro (a revisão de uma partida, inclusive salva antes, e o .sgf): os lances são reproduzidos
 * como foram jogados, mesmo os de antes da regra do superko (etapa 17)
 * ou de arquivos de outras regras. Lance novo sempre usa o superko.
 * @typedef {{ superko?: boolean }} OpcoesDaJogada
 */

/**
 * Avalia a jogada da cor da vez em (linha, coluna) SEM mudar o jogo:
 * ponto livre, capturas, suicídio, ko e superko.
 * @param {Pick<Jogo, "fim" | "tamanho" | "tabuleiro" | "vez" | "posicaoAnterior"> & { historico?: readonly { tabuleiro: Tabuleiro }[] }} jogo
 * @param {number} linha
 * @param {number} coluna
 * @param {OpcoesDaJogada} [opcoes]
 * @returns {AvaliacaoDaJogada}
 */
export function avaliarJogada(jogo, linha, coluna, { superko = true } = {}) {
    /** @type {(motivo: string) => AvaliacaoDaJogada} */
    const recusada = motivo => ({ motivo, tabuleiro: null, capturadas: 0 });
    const motivo = motivoJogadaProibida(jogo, linha, coluna);
    if (motivo !== "") {
        return recusada(motivo);
    }

    const cor = jogo.vez;
    const adversario = outraCor(cor);

    // A jogada é feita num rascunho (cópia do tabuleiro).
    /** @type {Posicao} */
    const rascunho = { tamanho: jogo.tamanho, tabuleiro: copiarTabuleiro(jogo.tabuleiro) };
    rascunho.tabuleiro[linha][coluna] = cor;

    // Captura: olha cada grupo adversário encostado na pedra nova.
    // Se ele ficou sem nenhuma liberdade, sai do tabuleiro.
    let capturadas = 0;
    for (const [l, c] of vizinhos(rascunho, linha, coluna)) {
        // Confere a cor de novo: o grupo pode já ter sido removido
        // por ser vizinho da pedra nova por dois lados.
        if (rascunho.tabuleiro[l][c] === adversario) {
            const grupo = grupoDe(rascunho, l, c);
            if (grupo.liberdades.length === 0) {
                removerPedras(rascunho, grupo.pedras);
                capturadas += grupo.pedras.length;
            }
        }
    }

    // Suicídio: depois das capturas, o grupo da pedra nova precisa ter
    // pelo menos uma liberdade. (Se a jogada capturou algo, ela ganhou
    // liberdade no lugar das pedras capturadas, então é permitida.)
    if (grupoDe(rascunho, linha, coluna).liberdades.length === 0) {
        return recusada("Jogada suicida: sua pedra ficaria sem liberdades.");
    }

    // Ko: a jogada não pode deixar o tabuleiro igualzinho ao que era
    // antes da última jogada do adversário. (É o caso mais comum do
    // superko, com uma mensagem própria, mais fácil de entender.)
    if (tabuleiroEmTexto(rascunho.tabuleiro) === jogo.posicaoAnterior) {
        return recusada("Ko: não pode recapturar agora. Jogue em outro lugar primeiro.");
    }

    // Superko: nem qualquer outra posição que já existiu na partida
    // (ko triplo, ciclos com dois kos e um passe no meio...).
    if (superko && repetePosicao(jogo, rascunho.tabuleiro)) {
        return recusada("Superko: essa jogada repetiria uma posição que já apareceu na partida (é a regra do ko, na versão completa). Jogue em outro lugar.");
    }

    return { motivo: "", tabuleiro: rascunho.tabuleiro, capturadas };
}

/**
 * Diz se o jogador da vez tem pelo menos uma jogada permitida.
 * Testa cada ponto vazio sem mudar o jogo (`avaliarJogada`).
 * Quando devolve false, todas as jogadas seriam suicídio, ko ou superko:
 * a única saída do jogador é passar a vez. (Isso não encerra a partida
 * sozinho: ela só acaba com dois passes seguidos.)
 * @param {Jogo} jogo
 */
export function temJogadaPermitida(jogo) {
    if (jogo.fim) {
        return false;
    }
    for (let linha = 0; linha < jogo.tamanho; linha++) {
        for (let coluna = 0; coluna < jogo.tamanho; coluna++) {
            if (jogo.tabuleiro[linha][coluna] === VAZIO && avaliarJogada(jogo, linha, coluna).motivo === "") {
                return true;
            }
        }
    }
    return false;
}

/**
 * O jogador da vez passa (não coloca pedra).
 * Dois passes seguidos encerram a partida.
 * @param {Jogo} jogo
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function passar(jogo) {
    if (jogo.fim) {
        return "A partida acabou.";
    }

    // Guarda uma cópia do jogo para o "Desfazer".
    guardarNoHistorico(jogo);

    // A "posição de antes" (para a mensagem do ko simples) passa a ser a
    // de agora. O passe não apaga nada: o superko continua olhando todas
    // as posições da partida (o histórico), com passes ou sem.
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.ultimaJogada = null;
    jogo.lances.push({ cor: jogo.vez, passe: true });
    jogo.ultimoPasse = jogo.vez;
    jogo.passesSeguidos++;
    jogo.vez = outraCor(jogo.vez);

    if (jogo.passesSeguidos >= 2) {
        jogo.fim = true;
        jogo.motivoFim = "passes";
    }
    return "";
}

/**
 * O jogador da cor indicada desiste: a partida acaba e o outro ganha.
 * @param {Jogo} jogo
 * @param {Cor} cor
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function desistir(jogo, cor) {
    if (jogo.fim) {
        return "A partida acabou.";
    }
    jogo.fim = true;
    jogo.motivoFim = "desistencia";
    jogo.vencedor = outraCor(cor);
    return "";
}

/**
 * Faz um lance da lista com as regras de verdade. Normalmente as cores
 * alternam; se a lista tiver dois lances seguidos da mesma cor, vale a
 * cor da lista. Uma pedra jogada durante a contagem (depois de dois
 * passes) quer dizer que os jogadores discordaram e a partida continuou,
 * como no "Continuar jogando". Se o lance não pode ser feito, o jogo
 * fica exatamente como estava.
 * Usado pela revisão de lances e pela leitura do .sgf: é um REGISTRO,
 * então o superko não se aplica (a revisão de uma partida jogada antes
 * da etapa 17 ou um .sgf de outras regras pode repetir posição). Suicídio e ko simples,
 * que valiam desde sempre, continuam conferidos.
 * @param {Jogo} jogo
 * @param {Lance} lance
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function fazerLance(jogo, lance) {
    // O que o "Continuar jogando" muda, para devolver se o lance for recusado.
    const { fim, motivoFim, mortas, acordo, passesSeguidos, ultimoPasse } = jogo;
    const retomou = !lance.passe && emContagem(jogo);
    if (retomou) {
        continuarJogando(jogo);
    }
    const vezAntes = jogo.vez;
    jogo.vez = lance.cor;
    const motivo = lance.passe ? passar(jogo) : jogar(jogo, lance.linha, lance.coluna, { superko: false });
    if (motivo !== "") {
        jogo.vez = vezAntes;
        if (retomou) {
            // continuarJogando trocou mortas e acordo por objetos novos:
            // os de antes estão intactos.
            Object.assign(jogo, { fim, motivoFim, mortas, acordo, passesSeguidos, ultimoPasse });
        }
    }
    return motivo;
}

/**
 * Refaz uma partida do zero, aplicando só os "quantos" primeiros lances
 * da lista, um por um, com as regras de verdade (capturas, ko e o
 * histórico do "Desfazer" ficam certos). Usado pela revisão de lances.
 * @param {number} tamanho
 * @param {Lance[]} lances
 * @param {number} quantos
 * @returns {{ jogo: Jogo, motivo: string }} motivo é "" quando deu certo,
 *   ou explica qual lance não pôde ser feito (nesse caso o jogo para antes dele).
 */
export function refazerLances(tamanho, lances, quantos) {
    const jogo = criarJogo(tamanho);
    for (let i = 0; i < quantos && i < lances.length; i++) {
        const motivo = fazerLance(jogo, lances[i]);
        if (motivo !== "") {
            return { jogo, motivo: `O lance ${i + 1} não é permitido pelas regras: ${motivo}` };
        }
    }
    return { jogo, motivo: "" };
}

// ---------------------------------------------------------------------
// Contagem de pontos (regra chinesa, por área)
// ---------------------------------------------------------------------

/**
 * Diz se a partida está na fase de contagem: acabou por dois passes
 * e a contagem ainda não foi confirmada.
 * @param {Jogo} jogo
 */
export function emContagem(jogo) {
    return jogo.fim && jogo.motivoFim === "passes" && !jogo.contagemConfirmada;
}

/**
 * Acha as pedras de uma cor que estão vivas COM CERTEZA, pelo algoritmo
 * de Benson. Não é palpite: é uma prova. Um grupo que passa nesse teste
 * não pode ser capturado nem que o adversário jogue quantas vezes quiser
 * (o caso típico é um grupo com dois "olhos" separados).
 * Grupos que não passam podem estar vivos ou mortos: aí só os jogadores decidem.
 * @param {Posicao} jogo
 * @param {Cor} cor
 * @returns {Record<string, true>} As pedras vivas, no formato "linha,coluna".
 */
export function vidaGarantida(jogo, cor) {
    const tamanho = jogo.tamanho;
    const tabuleiro = jogo.tabuleiro;

    // 1) Grupos (cadeias) da cor: numera cada um e anota de qual grupo é cada pedra.
    /** @type {Record<string, number>} "linha,coluna" -> número do grupo */
    const grupoDoPonto = {};
    /** @type {Coordenada[][]} grupos[n] = lista de pedras */
    const grupos = [];
    for (let l = 0; l < tamanho; l++) {
        for (let c = 0; c < tamanho; c++) {
            if (tabuleiro[l][c] === cor && grupoDoPonto[chaveDe(l, c)] === undefined) {
                const pedras = grupoDe(jogo, l, c).pedras;
                for (const [pl, pc] of pedras) {
                    grupoDoPonto[chaveDe(pl, pc)] = grupos.length;
                }
                grupos.push(pedras);
            }
        }
    }

    // 2) Regiões: pedaços ligados de pontos que NÃO são da cor (vazios ou do
    //    adversário). Para cada região, anota os pontos vazios e os grupos
    //    da cor que encostam nela.
    /** @type {{ vazios: Coordenada[], gruposVizinhos: Set<number>, ativa: boolean }[]} */
    const regioes = [];
    /** @type {Record<string, true>} */
    const vista = {};
    for (let l = 0; l < tamanho; l++) {
        for (let c = 0; c < tamanho; c++) {
            if (tabuleiro[l][c] === cor || vista[chaveDe(l, c)]) {
                continue;
            }
            /** @type {Coordenada[]} */
            const vazios = [];
            /** @type {Set<number>} */
            const gruposVizinhos = new Set();
            /** @type {Coordenada[]} */
            const aVisitar = [[l, c]];
            vista[chaveDe(l, c)] = true;
            for (let atual = aVisitar.pop(); atual; atual = aVisitar.pop()) {
                if (tabuleiro[atual[0]][atual[1]] === VAZIO) {
                    vazios.push(atual);
                }
                for (const vizinho of vizinhos(jogo, atual[0], atual[1])) {
                    const chave = chaveDe(vizinho[0], vizinho[1]);
                    if (tabuleiro[vizinho[0]][vizinho[1]] === cor) {
                        gruposVizinhos.add(grupoDoPonto[chave]);
                    } else if (!vista[chave]) {
                        vista[chave] = true;
                        aVisitar.push(vizinho);
                    }
                }
            }
            regioes.push({ vazios, gruposVizinhos, ativa: true });
        }
    }

    /**
     * Uma região é "vital" (um olho de verdade) para um grupo quando o grupo
     * encosta nela e TODOS os pontos vazios dela são liberdades desse grupo.
     * @param {typeof regioes[number]} regiao
     * @param {number} numeroDoGrupo
     */
    const regiaoVitalPara = (regiao, numeroDoGrupo) =>
        regiao.gruposVizinhos.has(numeroDoGrupo) &&
        regiao.vazios.every(([vl, vc]) =>
            vizinhos(jogo, vl, vc).some(([l, c]) => grupoDoPonto[chaveDe(l, c)] === numeroDoGrupo));

    // 3) Repete até não mudar mais:
    //    - tira os grupos com menos de 2 regiões vitais;
    //    - tira as regiões que encostam num grupo que foi tirado.
    const grupoAtivo = grupos.map(() => true);
    let mudou = true;
    while (mudou) {
        mudou = false;
        grupos.forEach((_, g) => {
            if (!grupoAtivo[g]) {
                return;
            }
            const vitais = regioes.filter(regiao => regiao.ativa && regiaoVitalPara(regiao, g)).length;
            if (vitais < 2) {
                grupoAtivo[g] = false;
                mudou = true;
            }
        });
        for (const regiao of regioes) {
            if (regiao.ativa && [...regiao.gruposVizinhos].some(g => !grupoAtivo[g])) {
                regiao.ativa = false;
                mudou = true;
            }
        }
    }

    // 4) Os grupos que sobraram estão vivos com certeza.
    /** @type {Record<string, true>} */
    const vivas = {};
    grupos.forEach((grupo, g) => {
        if (grupoAtivo[g]) {
            for (const [l, c] of grupo) {
                vivas[chaveDe(l, c)] = true;
            }
        }
    });
    return vivas;
}

/**
 * Marca como morto o grupo inteiro da pedra clicada.
 * Se o grupo já estava marcado, desmarca.
 * Grupos com vida garantida (vidaGarantida) não podem ser marcados.
 * Qualquer mudança apaga os acordos: os dois precisam concordar de novo.
 * @param {Jogo} jogo
 * @param {number} linha
 * @param {number} coluna
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function marcarGrupoMorto(jogo, linha, coluna) {
    if (!emContagem(jogo)) {
        return "Só dá para marcar grupos mortos na contagem, depois de dois passes.";
    }
    const cor = dentroDoTabuleiro(jogo, linha, coluna) ? jogo.tabuleiro[linha][coluna] : VAZIO;
    if (cor === VAZIO) {
        return "Clique numa pedra para marcar o grupo dela.";
    }

    const grupo = grupoDe(jogo, linha, coluna);
    // Se a pedra clicada já está marcada, o grupo todo é desmarcado; senão, marcado.
    const jaMarcado = jogo.mortas[chaveDe(linha, coluna)] === true;

    if (!jaMarcado && vidaGarantida(jogo, cor)[chaveDe(linha, coluna)] === true) {
        return "Esse grupo está vivo com certeza (tem dois olhos) e não pode ser marcado como morto.";
    }

    jogo.acordo[PRETO] = false;
    jogo.acordo[BRANCO] = false;
    for (const [l, c] of grupo.pedras) {
        if (jaMarcado) {
            delete jogo.mortas[chaveDe(l, c)];
        } else {
            jogo.mortas[chaveDe(l, c)] = true;
        }
    }
    return "";
}

/**
 * Calcula os pontos de cada jogador pela regra chinesa (área):
 * pedras vivas no tabuleiro + pontos vazios cercados só por pedras suas.
 * As pedras marcadas como mortas saem antes da conta, e o lugar delas
 * vira território de quem as cercou. O branco ganha o komi.
 * @param {Pick<Jogo, "tamanho" | "tabuleiro" | "mortas">} jogo
 * @returns {Pontos} Tudo o que a tela precisa mostrar.
 */
export function calcularPontos(jogo) {
    // Tabuleiro sem as pedras mortas.
    const tabuleiro = copiarTabuleiro(jogo.tabuleiro);
    for (const chave in jogo.mortas) {
        const [l, c] = chave.split(",").map(Number);
        tabuleiro[l][c] = VAZIO;
    }
    /** @type {Posicao} */
    const semMortas = { tamanho: jogo.tamanho, tabuleiro };

    const pedras = { [PRETO]: 0, [BRANCO]: 0 };
    const territorio = { [PRETO]: 0, [BRANCO]: 0 };

    // donos começa tudo VAZIO e vai sendo preenchido.
    const donos = criarGrade(jogo.tamanho, /** @type {Casa} */ (VAZIO));
    const visitado = criarGrade(jogo.tamanho, false);

    for (let linha = 0; linha < jogo.tamanho; linha++) {
        for (let coluna = 0; coluna < jogo.tamanho; coluna++) {
            const cor = tabuleiro[linha][coluna];

            // Pedra viva: 1 ponto para a cor dela.
            if (cor !== VAZIO) {
                pedras[cor]++;
                continue;
            }
            if (visitado[linha][coluna]) {
                continue;
            }

            // Ponto vazio ainda não visto: acha a região vazia inteira
            // (pontos vazios ligados) e as cores das pedras que encostam nela.
            /** @type {Coordenada[]} */
            const regiao = [];
            let tocaPreto = false;
            let tocaBranco = false;
            /** @type {Coordenada[]} */
            const aVisitar = [[linha, coluna]];
            visitado[linha][coluna] = true;
            for (let atual = aVisitar.pop(); atual; atual = aVisitar.pop()) {
                regiao.push(atual);
                for (const [vl, vc] of vizinhos(semMortas, atual[0], atual[1])) {
                    const corVizinho = tabuleiro[vl][vc];
                    if (corVizinho === VAZIO) {
                        if (!visitado[vl][vc]) {
                            visitado[vl][vc] = true;
                            aVisitar.push([vl, vc]);
                        }
                    } else if (corVizinho === PRETO) {
                        tocaPreto = true;
                    } else {
                        tocaBranco = true;
                    }
                }
            }

            // A região é de alguém só se encosta numa cor só.
            if (tocaPreto !== tocaBranco) {
                const dono = tocaPreto ? PRETO : BRANCO;
                territorio[dono] += regiao.length;
                for (const [rl, rc] of regiao) {
                    donos[rl][rc] = dono;
                }
            }
        }
    }

    const total = {
        [PRETO]: pedras[PRETO] + territorio[PRETO],
        [BRANCO]: pedras[BRANCO] + territorio[BRANCO] + KOMI
    };

    return {
        pedras,
        territorio,
        total,
        // Com o komi de meio ponto, nunca dá empate.
        vencedor: total[PRETO] > total[BRANCO] ? PRETO : BRANCO,
        diferenca: Math.abs(total[PRETO] - total[BRANCO]),
        donos
    };
}

/**
 * O jogador da cor indicada concorda com as marcações da contagem.
 * Quando os dois concordam, a contagem é confirmada: o resultado final
 * e o vencedor ficam guardados.
 * @param {Jogo} jogo
 * @param {Cor} cor
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function concordar(jogo, cor) {
    if (!emContagem(jogo)) {
        return "Não há contagem para concordar.";
    }
    jogo.acordo[cor] = true;
    if (jogo.acordo[PRETO] && jogo.acordo[BRANCO]) {
        jogo.resultado = calcularPontos(jogo);
        jogo.vencedor = jogo.resultado.vencedor;
        jogo.contagemConfirmada = true;
    }
    return "";
}

/**
 * Os jogadores não chegaram a um acordo sobre os grupos mortos:
 * as marcações são apagadas e a partida volta, para resolver no tabuleiro.
 * Joga quem jogaria em seguida (o adversário de quem passou por último).
 * @param {Jogo} jogo
 * @returns {string} "" quando deu certo, ou o motivo quando não pode.
 */
export function continuarJogando(jogo) {
    if (!emContagem(jogo)) {
        return "Só dá para continuar jogando durante a contagem.";
    }
    Object.assign(jogo, {
        fim: false,
        motivoFim: "",
        mortas: {},
        acordo: { [PRETO]: false, [BRANCO]: false },
        passesSeguidos: 0,
        ultimoPasse: VAZIO
    });
    return "";
}

// ---------------------------------------------------------------------
// Ajudantes de texto e dados do tabuleiro
// Não desenham nada: só devolvem textos e listas que a tela, o .sgf e
// os testes usam. Ficam aqui para os testes poderem usá-los sem a tela.
// ---------------------------------------------------------------------

/**
 * Mostra pontos com vírgula, do jeito brasileiro (7.5 vira "7,5").
 * @param {number} numero
 */
export function formatarPontos(numero) {
    return String(numero).replace(".", ",");
}

/**
 * Devolve o nome da cor para mostrar em textos.
 * @param {Casa} cor
 */
export function nomeDaCor(cor) {
    return cor === PRETO ? "Preto" : "Branco";
}

/**
 * Devolve a lista de pontos de estrela (os pontinhos de referência)
 * para cada tamanho de tabuleiro.
 * @param {number} tamanho
 * @returns {Coordenada[]}
 */
export function pontosDeEstrela(tamanho) {
    switch (tamanho) {
        case 9:
            return [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];
        case 13:
            return [[3, 3], [3, 9], [6, 6], [9, 3], [9, 9]];
        case 19:
            return [
                [3, 3], [3, 9], [3, 15],
                [9, 3], [9, 9], [9, 15],
                [15, 3], [15, 9], [15, 15]
            ];
        default:
            return [];
    }
}
