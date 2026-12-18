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
//   B[] (vazio) é um passe.
// =====================================================================

import { BRANCO, KOMI, PRETO, criarJogo, emContagem, fazerLance } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Casa} Casa */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */
/** @typedef {import("./regras.js").PontoDoTabuleiro} PontoDoTabuleiro */

/** Um nó do SGF: cada propriedade (B, W, SZ, C...) com a lista de valores. */
/** @typedef {Record<string, string[]>} NoSgf */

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
    let texto = `(;GM[1]FF[4]CA[UTF-8]AP[Jogo de Go:1]SZ[${jogo.tamanho}]KM[${KOMI}]RU[Chinese]DT[${dataDeHojeSgf()}]`;
    const resultado = resultadoSgf(jogo);
    if (resultado !== "") {
        texto += `RE[${resultado}]`;
    }

    // Cada lance numa linha. Passe fica com os colchetes vazios.
    for (const lance of jogo.lances) {
        const ponto = lance.passe ? "" : coordenadaSgf(lance.linha, lance.coluna);
        texto += `\n;${letraSgf(lance.cor)}[${ponto}]`;
    }
    return texto + ")\n";
}

// ---------------------------------------------------------------------
// Leitura do SGF
// ---------------------------------------------------------------------

// Lê o texto SGF e devolve a lista de "nós" da linha principal da
// partida. Cada nó é um objeto { PROPRIEDADE: [valores] }.
// Se o arquivo tiver variações (lances alternativos), segue sempre a
// primeira, que é a partida de verdade.
// Em caso de erro, lança um ErroDeSgf com a mensagem em português.
/**
 * @param {string} texto
 * @returns {NoSgf[]}
 */
export function lerNosSgf(texto) {
    let posicao = 0;

    // Letra na posição atual ("" depois do fim do texto).
    const letraAtual = () => texto.charAt(posicao);

    function pularEspacos() {
        while (posicao < texto.length && /\s/.test(letraAtual())) {
            posicao++;
        }
    }

    // Lê um valor entre colchetes, tratando "\]" como um "]" de verdade.
    function lerValor() {
        posicao++; // pula o "["
        let valor = "";
        while (posicao < texto.length && letraAtual() !== "]") {
            if (letraAtual() === "\\") {
                posicao++;
            }
            valor += letraAtual();
            posicao++;
        }
        if (posicao >= texto.length) {
            throw new ErroDeSgf("Arquivo incompleto: faltou fechar um colchete.");
        }
        posicao++; // pula o "]"
        return valor;
    }

    // Lê um nó: ";" seguido de propriedades como B[ee] ou SZ[9].
    function lerNo() {
        posicao++; // pula o ";"
        /** @type {NoSgf} */
        const no = {};
        pularEspacos();
        while (posicao < texto.length && /[A-Za-z]/.test(letraAtual())) {
            let nome = "";
            while (posicao < texto.length && /[A-Za-z]/.test(letraAtual())) {
                // Versões antigas do SGF permitem minúsculas no nome
                // (ex.: "AddBlack"): só as maiúsculas contam.
                if (/[A-Z]/.test(letraAtual())) {
                    nome += letraAtual();
                }
                posicao++;
            }
            pularEspacos();
            /** @type {string[]} */
            const valores = [];
            while (posicao < texto.length && letraAtual() === "[") {
                valores.push(lerValor());
                pularEspacos();
            }
            if (valores.length === 0) {
                throw new ErroDeSgf("Arquivo com formato inválido perto da propriedade " + nome + ".");
            }
            no[nome] = valores;
        }
        return no;
    }

    // Pula uma variação inteira, com tudo o que estiver dentro dela.
    function pularVariacao() {
        let nivel = 0;
        while (posicao < texto.length) {
            const letra = letraAtual();
            if (letra === "[") {
                lerValor();
                continue;
            }
            if (letra === "(") {
                nivel++;
            } else if (letra === ")") {
                nivel--;
                if (nivel === 0) {
                    posicao++;
                    return;
                }
            }
            posicao++;
        }
        throw new ErroDeSgf("Arquivo incompleto: faltou fechar um parêntese.");
    }

    // Lê uma árvore "( nós... variações... )" seguindo a primeira variação.
    /** @param {NoSgf[]} nos */
    function lerArvore(nos) {
        posicao++; // pula o "("
        pularEspacos();
        while (posicao < texto.length && letraAtual() === ";") {
            nos.push(lerNo());
            pularEspacos();
        }
        let primeira = true;
        while (posicao < texto.length && letraAtual() === "(") {
            if (primeira) {
                lerArvore(nos);
                primeira = false;
            } else {
                pularVariacao();
            }
            pularEspacos();
        }
        if (letraAtual() !== ")") {
            throw new ErroDeSgf("Arquivo com formato inválido.");
        }
        posicao++; // pula o ")"
    }

    pularEspacos();
    // Alguns programas põem texto antes da partida: procura o começo "(;".
    const inicio = texto.indexOf("(", posicao);
    if (inicio < 0) {
        throw new ErroDeSgf("Este arquivo não parece ser um SGF: não achei o começo da partida.");
    }
    posicao = inicio;
    /** @type {NoSgf[]} */
    const nos = [];
    lerArvore(nos);
    if (nos.length === 0) {
        throw new ErroDeSgf("O arquivo não tem nenhuma partida.");
    }
    return nos;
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

// Lê um texto SGF e devolve { jogo, aviso }: o jogo refeito lance por
// lance com as regras deste jogo (assim o "Desfazer" e o ko continuam
// funcionando), e um aviso opcional para mostrar ao jogador.
// Se o arquivo não puder ser aberto, lança um ErroDeSgf explicando.
/**
 * @param {string} texto
 * @returns {{ jogo: Jogo, aviso: string }}
 */
export function importarSgf(texto) {
    const nos = lerNosSgf(texto);
    const raiz = nos[0];
    /** @type {string[]} */
    const avisos = [];

    if (raiz.GM && raiz.GM[0] !== "1") {
        throw new ErroDeSgf("Este arquivo é de outro jogo, não de Go.");
    }

    // Tamanho do tabuleiro: o SGF usa 19 quando não informa.
    const tamanho = raiz.SZ ? parseInt(raiz.SZ[0], 10) : 19;
    if (![9, 13, 19].includes(tamanho)) {
        throw new ErroDeSgf(`Este jogo só tem tabuleiros 9x9, 13x13 e 19x19. O arquivo é de um tabuleiro ${raiz.SZ[0]}.`);
    }

    // Pedras colocadas antes da partida (handicap ou posição montada)
    // não existem neste jogo: em vez de abrir errado, recusa.
    if (nos.some(no => no.AB || no.AW || no.AE)) {
        throw new ErroDeSgf("Este arquivo começa com pedras já colocadas no tabuleiro (handicap ou posição montada), e este jogo ainda não tem essa opção.");
    }

    // Komi: este jogo usa sempre 7,5. Se o arquivo usar outro, avisa.
    if (raiz.KM && parseFloat(raiz.KM[0]) !== KOMI) {
        avisos.push(`O arquivo usava komi ${raiz.KM[0]}; aqui a contagem usa sempre 7,5.`);
    }

    const jogo = criarJogo(tamanho);
    let numeroDoLance = 0;
    for (const no of nos) {
        // Nó sem lance (comentários, informações): pula.
        if (!no.B && !no.W) {
            continue;
        }
        /** @type {Cor} */
        const cor = no.B ? PRETO : BRANCO;
        const valor = (no.B ?? no.W)[0];
        numeroDoLance++;

        // Depois de dois passes, só pode vir uma pedra (os jogadores
        // discordaram da contagem e continuaram: fazerLance cuida disso).
        const ponto = lerCoordenadaSgf(valor, tamanho);
        if (jogo.fim && (ponto === null || !emContagem(jogo))) {
            throw new ErroDeSgf(`O arquivo tem lances depois do fim da partida (dois passes seguidos), no lance ${numeroDoLance}.`);
        }
        // Normalmente as cores alternam. Se o arquivo tiver duas jogadas
        // seguidas da mesma cor, o lance é feito pela cor do arquivo
        // (fazerLance fica em regras.js).
        /** @type {Lance} */
        const lance = ponto === null ? { cor, passe: true } : { cor, ...ponto };
        const motivo = fazerLance(jogo, lance);
        if (motivo !== "") {
            throw new ErroDeSgf(`O lance ${numeroDoLance} do arquivo não é permitido pelas regras deste jogo: ${motivo}`);
        }
    }

    return { jogo, aviso: avisos.join(" ") };
}
