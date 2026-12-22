// @ts-check
// =====================================================================
// sgf.js - Exportar e importar partidas no formato SGF.
// SGF ("Smart Game Format") é o formato padrão de arquivos de Go: abre
// em qualquer programa de Go. Este arquivo só transforma texto em
// partida e partida em texto; não desenha nada e não mexe em arquivos.
//
// Exemplo de SGF: (;GM[1]FF[4]SZ[9]KM[7.5];B[ee];W[cc];B[])
//   SZ = tamanho, KM = komi, B[..] = lance do preto, W[..] = do branco.
//   As coordenadas são duas letras: coluna e linha, "a" = primeira.
//   B[] (vazio) é um passe. C[..] = comentário.
//   Variações vêm entre parênteses: (;B[ee](;W[cc];B[gg])(;W[dd])). A
//   primeira é a partida de verdade (js/arvore.js guarda todas).
// =====================================================================

import { criarArvore, criarNo, lancesDe, linhaDe } from "./arvore.js";
import { BRANCO, KOMI, PRETO, VAZIO, avaliarJogada, contarPedras, criarGrade, refazerLances, tabuleiroEmTexto } from "./regras.js";

/** @typedef {import("./arvore.js").Arvore} Arvore */
/** @typedef {import("./arvore.js").No} No */
/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Casa} Casa */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */
/** @typedef {import("./regras.js").PontoDoTabuleiro} PontoDoTabuleiro */
/** @typedef {import("./regras.js").Tabuleiro} Tabuleiro */

/**
 * Um nó como está no arquivo, antes de conferir os lances.
 * @typedef {object} NoSgf
 * @property {Record<string, string[]>} propriedades Cada propriedade (B, W, SZ, C...) com os valores, ainda com as barras de proteção.
 * @property {NoSgf[]} filhos A continuação (o 1º) e as variações.
 * @property {boolean} quebrado Tem erro de escrita (só dentro de variações).
 */

/**
 * Erro ao ler um arquivo SGF. A mensagem já vem pronta para o jogador.
 */
export class ErroDeSgf extends Error {
    /** @override */
    name = "ErroDeSgf";
}

/** Letras usadas nas coordenadas do SGF ("a" = 0, "b" = 1, ...). */
export const LETRAS_SGF = "abcdefghijklmnopqrstuvwxyz";

/**
 * Transforma (linha, coluna) em duas letras do SGF: primeiro a coluna.
 * @param {number} linha
 * @param {number} coluna
 */
export function coordenadaSgf(linha, coluna) {
    return LETRAS_SGF[coluna] + LETRAS_SGF[linha];
}

/** Data de hoje no formato AAAA-MM-DD (o SGF usa esse formato). */
export function dataDeHojeSgf() {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${hoje.getFullYear()}-${mes}-${dia}`;
}

/**
 * Letra da cor no SGF: "B" (black) para o preto, "W" (white) para o branco.
 * @param {Casa} cor
 */
export function letraSgf(cor) {
    return cor === PRETO ? "B" : "W";
}

// Monta o resultado no formato do SGF, quando a partida já tem um:
// "B+R" = preto venceu por desistência, "W+3.5" = branco venceu por 3,5.
// Devolve "" se a partida ainda não tem resultado final.
/** @param {Jogo} jogo */
export function resultadoSgf(jogo) {
    const letra = letraSgf(jogo.vencedor);
    if (jogo.motivoFim === "desistencia") {
        return letra + "+R";
    }
    if (jogo.contagemConfirmada && jogo.resultado !== null) {
        return letra + "+" + jogo.resultado.diferenca;
    }
    return "";
}

/**
 * Gera o texto SGF da partida, com todos os lances na ordem.
 * @param {Jogo} jogo
 */
export function gerarSgf(jogo) {
    const arvore = criarArvore(jogo.tamanho, jogo.lances);
    const resultado = resultadoSgf(jogo);
    arvore.raiz.propriedades = {
        KM: [String(KOMI)],
        RU: ["Chinese"],
        DT: [dataDeHojeSgf()],
        ...(resultado === "" ? {} : { RE: [resultado] })
    };
    return escreverSgf(arvore);
}

/**
 * Propriedades da raiz que dizem como o arquivo foi escrito: o jogo põe
 * as dele ao gravar, em vez de guardar as do programa de origem.
 */
const PROPRIEDADES_DO_ARQUIVO = ["GM", "FF", "CA", "AP", "SZ"];

/**
 * Se uma destas vier repetida no nó, os valores se somam: são listas de
 * pontos e marcas, e o comentário. Das outras, vale a última.
 */
const PROPRIEDADES_QUE_SOMAM = new Set(["C", "AB", "AW", "AE", "AR", "CR", "DD", "LB", "LN", "MA", "SL", "SQ", "TB", "TR", "TW", "VW"]);

/**
 * Protege um texto para ficar entre colchetes: "\" e "]" ganham uma
 * barra antes.
 * @param {string} texto
 */
const protegerTexto = texto => texto.replace(/[\\\]]/g, "\\$&");

/**
 * O contrário: tira as barras de proteção. Uma barra no fim da linha
 * junta as duas linhas; as outras quebras de linha viram "\n", e os
 * demais espaços (tabulação...) viram um espaço comum, como manda o SGF.
 * @param {string} valor
 */
const lerTexto = valor => valor
    .replace(/\\(\r\n|\n\r|[^])|\r\n|\n\r|\r|[\t\v\f]/g, (achado, /** @type {string | undefined} */ protegido) => {
        if (protegido === undefined) {
            return /[\r\n]/.test(achado) ? "\n" : " ";
        }
        return /[\r\n]/.test(protegido) ? "" : /[\t\v\f]/.test(protegido) ? " " : protegido;
    });

/**
 * Escreve uma propriedade com os valores como estão (já protegidos).
 * @param {string} nome
 * @param {readonly string[]} valores
 */
const escreverPropriedade = (nome, valores) => nome + valores.map(valor => `[${valor}]`).join("");

/**
 * Escreve um nó, sem o que vem depois dele.
 * @param {No} no
 */
function escreverNo({ lance, comentario, propriedades }) {
    let texto = "";
    if (lance !== null) {
        // Passe fica com os colchetes vazios.
        texto += escreverPropriedade(letraSgf(lance.cor), [lance.passe ? "" : coordenadaSgf(lance.linha, lance.coluna)]);
    }
    for (const [nome, valores] of Object.entries(propriedades)) {
        texto += escreverPropriedade(nome, valores);
    }
    return comentario === "" ? texto : texto + escreverPropriedade("C", [protegerTexto(comentario)]);
}

/**
 * Escreve a árvore inteira em SGF, com variações e comentários. Cada
 * lance fica numa linha, e cada variação, entre parênteses.
 * @param {Arvore} arvore
 */
export function escreverSgf({ tamanho, raiz }) {
    const partes = [`(;GM[1]FF[4]CA[UTF-8]AP[Jogo de Go:1]SZ[${tamanho}]${escreverNo(raiz)}`];
    // O que falta escrever, de trás para a frente: um nó (com tudo o que
    // vem depois dele) ou um pedaço de texto.
    /** @type {(No | string)[]} */
    const pendentes = [];
    /** @param {No} no */
    const agendarFilhos = ({ filhos }) => {
        if (filhos.length === 1) {
            pendentes.push(filhos[0], "\n;");
            return;
        }
        for (const filho of filhos.toReversed()) {
            pendentes.push(")", filho, "\n(;");
        }
    };
    agendarFilhos(raiz);
    for (let item = pendentes.pop(); item !== undefined; item = pendentes.pop()) {
        if (typeof item === "string") {
            partes.push(item);
        } else {
            partes.push(escreverNo(item));
            agendarFilhos(item);
        }
    }
    return partes.join("") + ")\n";
}

// ---------------------------------------------------------------------
// Leitura do SGF
// ---------------------------------------------------------------------

/**
 * Transforma os bytes de um arquivo .sgf em texto. Hoje quase todos são
 * UTF-8; os antigos dizem a codificação em CA[...] (as chinesas e
 * japonesas são comuns) ou não dizem nada (aí é a ocidental).
 * @param {ArrayBuffer} bytes
 * @returns {string}
 */
export function decodificarSgf(bytes) {
    const inicio = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
    if (inicio[0] === 0xFF && inicio[1] === 0xFE) {
        return new TextDecoder("utf-16le").decode(bytes);
    }
    if (inicio[0] === 0xFE && inicio[1] === 0xFF) {
        return new TextDecoder("utf-16be").decode(bytes);
    }
    // Lido como UTF-8, um byte que não serve vira "\uFFFD". Se os acentos e
    // ideogramas certos são mais que os errados, é mesmo UTF-8 (talvez com
    // um byte estragado), diga o arquivo o que disser.
    const utf8 = new TextDecoder("utf-8").decode(bytes);
    const errados = utf8.match(/\uFFFD/g)?.length ?? 0;
    const certos = (utf8.match(/[^\0-\x7F]/g)?.length ?? 0) - errados;
    if (certos > errados) {
        return utf8;
    }
    const ocidental = new TextDecoder("windows-1252").decode(bytes);
    const codificacao = /(?<![A-Z])CA\s{0,9}\[([^\]]{1,40})\]/.exec(ocidental)?.[1].trim() ?? "";
    try {
        const leitor = new TextDecoder(codificacao);
        // Não é UTF-8 (visto acima) nem UTF-16 (ou o "CA[" não apareceria
        // lendo byte a byte): se o arquivo diz isso, está errado.
        return leitor.encoding.startsWith("utf-") ? ocidental : leitor.decode(bytes);
    } catch {
        return ocidental; // não diz a codificação, ou ela não existe
    }
}

/**
 * Lê o texto SGF e devolve a árvore de nós como está no arquivo, ainda
 * sem conferir os lances. Só a primeira partida do arquivo é lida.
 *
 * Um erro de escrita na linha principal lança um ErroDeSgf (em
 * português). Dentro de uma variação, ele só marca o nó como "quebrado",
 * para a partida abrir mesmo assim.
 * @param {string} texto
 * @returns {NoSgf}
 */
export function lerNosSgf(texto) {
    // Alguns programas põem texto antes da partida: procura o começo.
    let posicao = texto.indexOf("(");
    if (posicao < 0) {
        throw new ErroDeSgf("Este arquivo não parece ser um SGF: não achei o começo da partida.");
    }

    /** @type {NoSgf | null} */
    let raiz = null;
    // Onde a leitura está: o último nó lido, se é dentro de uma variação,
    // se um parêntese já fechou neste nível (depois disso, só outra
    // variação) e se apareceu algo estranho desde o último nó.
    /** @type {{ no: NoSgf | null, emVariacao: boolean, fechou: boolean, estranho: boolean }} */
    let lugar = { no: null, emVariacao: false, fechou: false, estranho: false };
    // Os lugares de fora de cada parêntese aberto. (Uma pilha, e não uma
    // função que chama a si mesma: há arquivos com um parêntese por lance.)
    /** @type {(typeof lugar)[]} */
    const abertos = [];

    const letraAtual = () => texto.charAt(posicao);

    function pularEspacos() {
        while (posicao < texto.length && /\s/.test(letraAtual())) {
            posicao++;
        }
    }

    // Lê um valor entre colchetes, como está ("\]" não fecha o valor).
    function lerValor() {
        const inicio = ++posicao; // pula o "["
        while (posicao < texto.length && letraAtual() !== "]") {
            posicao += letraAtual() === "\\" ? 2 : 1;
        }
        if (posicao >= texto.length) {
            throw new ErroDeSgf("Arquivo incompleto: faltou fechar um colchete.");
        }
        return texto.slice(inicio, posicao++); // e pula o "]"
    }

    // Lê um nó: ";" seguido de propriedades como B[ee] ou SZ[9].
    function lerNo() {
        posicao++; // pula o ";"
        /** @type {NoSgf} */
        const no = { propriedades: {}, filhos: [], quebrado: lugar.estranho || lugar.fechou };
        pularEspacos();
        while (/[A-Za-z]/.test(letraAtual())) {
            const inicio = posicao;
            while (/[A-Za-z]/.test(letraAtual())) {
                posicao++;
            }
            // Versões antigas do SGF permitem minúsculas no nome (ex.:
            // "AddBlack"): só as maiúsculas contam.
            const nome = texto.slice(inicio, posicao).replace(/[a-z]/g, "");
            pularEspacos();
            /** @type {string[]} */
            const valores = [];
            while (letraAtual() === "[") {
                valores.push(lerValor());
                pularEspacos();
            }
            if (valores.length === 0) {
                if (!lugar.emVariacao) {
                    throw new ErroDeSgf(`Arquivo com formato inválido perto da propriedade ${nome}.`);
                }
                no.quebrado = true;
            } else if (nome !== "") {
                // Repetir uma propriedade no nó é erro no SGF, mas acontece.
                const antes = PROPRIEDADES_QUE_SOMAM.has(nome) ? no.propriedades[nome] ?? [] : [];
                no.propriedades[nome] = antes.concat(valores);
            }
        }
        return no;
    }

    do {
        pularEspacos();
        if (posicao >= texto.length) {
            throw new ErroDeSgf(lugar.emVariacao ? "Arquivo incompleto: faltou fechar um parêntese." : "Arquivo com formato inválido.");
        }
        const letra = letraAtual();
        if (letra === "(") {
            posicao++;
            abertos.push(lugar);
            // O 1º parêntese depois de um nó continua a linha dele; os
            // seguintes são variações.
            const jaContinua = lugar.no === null ? raiz !== null : lugar.no.filhos.length > 0;
            lugar = { no: lugar.no, emVariacao: lugar.emVariacao || jaContinua, fechou: false, estranho: false };
        } else if (letra === ")") {
            posicao++;
            lugar = /** @type {typeof lugar} */ (abertos.pop());
            lugar.fechou = true;
        } else if (letra === ";" && (lugar.emVariacao || !lugar.fechou)) {
            const no = lerNo();
            lugar.no?.filhos.push(no);
            raiz ??= no;
            lugar = { ...lugar, no, estranho: false };
        } else if (lugar.emVariacao) {
            // Algo fora do formato: pula, e o próximo nó fica marcado.
            lugar.estranho = true;
            if (letra === "[") {
                lerValor();
            } else {
                posicao++;
            }
        } else {
            throw new ErroDeSgf("Arquivo com formato inválido.");
        }
    } while (abertos.length > 0);

    if (raiz === null) {
        throw new ErroDeSgf("O arquivo não tem nenhuma partida.");
    }
    return raiz;
}

// Transforma duas letras do SGF em { linha, coluna }.
// Devolve null para um passe ("" ou "tt" em tabuleiros até 19x19).
/**
 * @param {string} valor
 * @param {number} tamanho
 * @returns {PontoDoTabuleiro | null}
 */
export function lerCoordenadaSgf(valor, tamanho) {
    if (valor === "" || (valor === "tt" && tamanho <= 19)) {
        return null;
    }
    const coluna = LETRAS_SGF.indexOf(valor.charAt(0));
    const linha = LETRAS_SGF.indexOf(valor.charAt(1));
    if (valor.length !== 2 || coluna < 0 || linha < 0 || coluna >= tamanho || linha >= tamanho) {
        throw new ErroDeSgf(`Coordenada inválida no arquivo: "${valor}".`);
    }
    return { linha, coluna };
}

/**
 * O lance de um nó do arquivo, ou null se ele não tem lance. Lança um
 * ErroDeSgf se a coordenada não serve.
 * @param {NoSgf} no
 * @param {number} tamanho
 * @returns {Lance | null}
 */
function lerLance({ propriedades: { B: preto, W: branco } }, tamanho) {
    const valores = preto ?? branco;
    if (!valores) {
        return null;
    }
    /** @type {Cor} */
    const cor = preto ? PRETO : BRANCO;
    const ponto = lerCoordenadaSgf(lerTexto(valores[0]), tamanho);
    return ponto === null ? { cor, passe: true } : { cor, ...ponto };
}

/**
 * Põe na árvore o comentário e o que o jogo não usa do nó do arquivo.
 * @param {No} no
 * @param {NoSgf} noSgf
 */
function copiarDados(no, { propriedades }) {
    const { C: comentarios = [], ...outras } = propriedades;
    no.comentario = comentarios.map(lerTexto).join("\n");
    if (no.lance !== null) {
        delete outras[letraSgf(no.lance.cor)];
    }
    if (no.pai === null) {
        for (const nome of PROPRIEDADES_DO_ARQUIVO) {
            delete outras[nome];
        }
    }
    no.propriedades = outras;
}

/**
 * As posições por onde o caminho passou, da mais nova para a mais antiga.
 * As variações irmãs dividem o mesmo começo da lista.
 * @typedef {{ texto: string, pedras: number, antes: Percurso | null }} Percurso
 */

/**
 * O que a conferência precisa saber de uma posição. Nunca muda depois de
 * criada, então variações irmãs podem partir da mesma sem cópias.
 * @typedef {object} PosicaoConferida
 * @property {Tabuleiro} tabuleiro
 * @property {string | null} posicaoAnterior O tabuleiro de antes do último lance (ko simples).
 * @property {number} passesSeguidos
 * @property {number} lances Quantos lances já foram feitos.
 * @property {Percurso} percurso As posições até aqui, contando esta.
 */

/**
 * Confere o nó do arquivo na posição e devolve o lance dele (null se não
 * tem), a posição depois e se a pedra repetiu uma posição. Lança um ErroDeSgf explicando, se não dá.
 *
 * Segue as mesmas regras de fazerLance (regras.js), mas sem as cópias
 * para o "Desfazer", que deixariam lento um arquivo com milhares de
 * variações. É um registro: o superko não recusa, só gera um aviso.
 * @param {PosicaoConferida} posicao
 * @param {NoSgf} noSgf
 * @returns {{ lance: Lance | null, depois: PosicaoConferida, repetiu: boolean }}
 */
function conferirNo(posicao, noSgf) {
    const { AB, AW, AE } = noSgf.propriedades;
    // Pedras colocadas antes da partida (handicap ou posição montada)
    // não existem neste jogo: em vez de abrir errado, recusa.
    if (AB || AW || AE) {
        throw new ErroDeSgf("Este arquivo começa com pedras já colocadas no tabuleiro (handicap ou posição montada), e este jogo ainda não tem essa opção.");
    }
    if (noSgf.quebrado) {
        throw new ErroDeSgf("Arquivo com formato inválido.");
    }
    const { tabuleiro, posicaoAnterior, passesSeguidos, percurso } = posicao;
    const lance = lerLance(noSgf, tabuleiro.length);
    if (lance === null) {
        return { lance, depois: posicao, repetiu: false };
    }

    const lances = posicao.lances + 1;
    if (lance.passe) {
        // Depois de dois passes, só pode vir uma pedra (os jogadores
        // discordaram da contagem e continuaram a partida).
        if (passesSeguidos >= 2) {
            throw new ErroDeSgf(`O arquivo tem lances depois do fim da partida (dois passes seguidos), no lance ${lances}.`);
        }
        return { lance, depois: { tabuleiro, posicaoAnterior: percurso.texto, passesSeguidos: passesSeguidos + 1, lances, percurso }, repetiu: false };
    }
    // Normalmente as cores alternam. Se o arquivo tiver duas jogadas
    // seguidas da mesma cor, o lance é feito pela cor do arquivo.
    const jogada = avaliarJogada({ fim: false, tamanho: tabuleiro.length, tabuleiro, vez: lance.cor, posicaoAnterior }, lance.linha, lance.coluna, { superko: false });
    if (jogada.tabuleiro === null) {
        throw new ErroDeSgf(`O lance ${lances} do arquivo não é permitido pelas regras deste jogo: ${jogada.motivo}`);
    }
    const texto = tabuleiroEmTexto(jogada.tabuleiro);
    const pedras = contarPedras(jogada.tabuleiro);
    /** @type {Percurso | null} */
    let igual = percurso;
    // O número de pedras descarta quase tudo sem comparar os textos.
    while (igual !== null && (igual.pedras !== pedras || igual.texto !== texto)) {
        igual = igual.antes;
    }
    return {
        lance,
        depois: { tabuleiro: jogada.tabuleiro, posicaoAnterior: percurso.texto, passesSeguidos: 0, lances, percurso: { texto, pedras, antes: percurso } },
        repetiu: igual !== null
    };
}

/**
 * Monta a árvore da partida a partir dos nós do arquivo, conferindo
 * todos os lances. Um problema na linha principal lança um ErroDeSgf;
 * numa variação, ela é cortada ali e contada em "cortadas".
 * "repeticoes" traz o número do 1º lance da partida que repete uma posição
 * (superko) e o de um lance que repete numa das variações (null = nenhum).
 * @param {NoSgf} raizSgf
 * @param {number} tamanho
 * @returns {{ arvore: Arvore, cortadas: number, repeticoes: { partida: number | null, variacao: number | null } }}
 */
function montarArvore(raizSgf, tamanho) {
    const tabuleiro = criarGrade(tamanho, /** @type {Casa} */ (VAZIO));
    /** @type {PosicaoConferida} */
    const vazia = { tabuleiro, posicaoAnterior: null, passesSeguidos: 0, lances: 0, percurso: { texto: tabuleiroEmTexto(tabuleiro), pedras: 0, antes: null } };
    // A raiz sai primeiro: um problema nela sempre recusa o arquivo.
    const daRaiz = conferirNo(vazia, raizSgf);
    const raiz = criarNo(null, daRaiz.lance);
    copiarDados(raiz, raizSgf);

    let cortadas = 0;
    /** @type {{ partida: number | null, variacao: number | null }} */
    const repeticoes = { partida: null, variacao: null };
    /** @type {{ noSgf: NoSgf, pai: No, posicao: PosicaoConferida, principal: boolean }[]} */
    const pendentes = [];
    // De trás para a frente, para o 1º filho sair primeiro da pilha.
    /** @type {(noSgf: NoSgf, pai: No, posicao: PosicaoConferida, principal: boolean) => void} */
    const agendarFilhos = ({ filhos }, pai, posicao, principal) => {
        for (let i = filhos.length - 1; i >= 0; i--) {
            pendentes.push({ noSgf: filhos[i], pai, posicao, principal: principal && i === 0 });
        }
    };
    agendarFilhos(raizSgf, raiz, daRaiz.depois, true);
    for (let item = pendentes.pop(); item; item = pendentes.pop()) {
        const { noSgf, pai, posicao, principal } = item;
        try {
            const { lance, depois, repetiu } = conferirNo(posicao, noSgf);
            if (repetiu) {
                repeticoes[principal ? "partida" : "variacao"] ??= depois.lances;
            }
            const no = criarNo(pai, lance);
            copiarDados(no, noSgf);
            agendarFilhos(noSgf, no, depois, principal);
        } catch (erro) {
            if (principal || !(erro instanceof ErroDeSgf)) {
                throw erro;
            }
            cortadas++;
        }
    }
    return { arvore: { tamanho, raiz }, cortadas, repeticoes };
}

// Lê um texto SGF e devolve { jogo, arvore, aviso }: a linha principal
// refeita lance por lance com as regras deste jogo (assim o "Desfazer" e
// o ko continuam funcionando), a árvore com as variações e os
// comentários, e um aviso opcional para mostrar ao jogador.
// Se o arquivo não puder ser aberto, lança um ErroDeSgf explicando.
/**
 * @param {string} texto
 * @returns {{ jogo: Jogo, arvore: Arvore, aviso: string }}
 */
export function importarSgf(texto) {
    const raizSgf = lerNosSgf(texto);
    const [GM, SZ, KM] = ["GM", "SZ", "KM"].map(nome => raizSgf.propriedades[nome]?.map(lerTexto));
    /** @type {string[]} */
    const avisos = [];

    if (GM && GM[0].trim() !== "1") {
        throw new ErroDeSgf("Este arquivo é de outro jogo, não de Go.");
    }

    // Tamanho do tabuleiro: o SGF usa 19 quando não informa.
    const tamanho = SZ ? parseInt(SZ[0], 10) : 19;
    if (![9, 13, 19].includes(tamanho)) {
        throw new ErroDeSgf(`Este jogo só tem tabuleiros 9x9, 13x13 e 19x19. O arquivo é de um tabuleiro ${SZ[0]}.`);
    }

    // Komi: este jogo usa sempre 7,5. Se o arquivo usar outro, avisa.
    if (KM && parseFloat(KM[0]) !== KOMI) {
        avisos.push(`O arquivo usava komi ${KM[0]}; aqui a contagem usa sempre 7,5.`);
    }

    const { arvore, cortadas, repeticoes: { partida, variacao } } = montarArvore(raizSgf, tamanho);
    if (cortadas > 0) {
        avisos.push(cortadas === 1
            ? "A partida abriu completa. Uma variação do arquivo (outro caminho que a partida podia seguir) foi cortada: ela tem algo que este jogo não aceita."
            : `A partida abriu completa. ${cortadas} variações do arquivo (outros caminhos que a partida podia seguir) foram cortadas: elas têm algo que este jogo não aceita.`);
    }
    if (partida !== null || variacao !== null) {
        const onde = [
            ...(partida === null ? [] : [`no lance ${partida}`]),
            ...(variacao === null ? [] : [`numa variação, no lance ${variacao}`])
        ].join(" e ");
        avisos.push(`O arquivo repete uma posição (${onde}), o que a regra do ko completa (superko) não permite aqui; os lances aparecem como foram jogados.`);
    }

    // montarArvore já conferiu todos os lances: refazer não falha.
    const lances = lancesDe(linhaDe(arvore.raiz));
    return { jogo: refazerLances(tamanho, lances, lances.length).jogo, arvore, aviso: avisos.join(" ") };
}
