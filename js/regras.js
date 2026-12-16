// =====================================================================
// regras.js - Lógica das regras do Go.
// Este arquivo NÃO desenha nada na tela: só guarda o estado do jogo
// e decide o que é permitido. O desenho fica em tela.js.
// =====================================================================

// Valores possíveis de cada cruzamento do tabuleiro.
var VAZIO = 0;
var PRETO = 1;
var BRANCO = 2;

// Cria um jogo novo, com o tabuleiro vazio e o preto começando.
// "tamanho" é o número de linhas (9 para o tabuleiro 9x9).
function criarJogo(tamanho) {
    var tabuleiro = [];
    for (var linha = 0; linha < tamanho; linha++) {
        var linhaDoTabuleiro = [];
        for (var coluna = 0; coluna < tamanho; coluna++) {
            linhaDoTabuleiro.push(VAZIO);
        }
        tabuleiro.push(linhaDoTabuleiro);
    }

    return {
        tamanho: tamanho,       // número de linhas e de colunas
        tabuleiro: tabuleiro,   // tabuleiro[linha][coluna] = VAZIO, PRETO ou BRANCO
        vez: PRETO,             // de quem é a vez: o preto sempre começa
        ultimaJogada: null      // { linha, coluna } da última pedra colocada
    };
}

// Devolve a cor do adversário.
function outraCor(cor) {
    if (cor === PRETO) {
        return BRANCO;
    }
    return PRETO;
}

// Diz se o ponto (linha, coluna) está dentro do tabuleiro.
function dentroDoTabuleiro(jogo, linha, coluna) {
    return linha >= 0 && linha < jogo.tamanho && coluna >= 0 && coluna < jogo.tamanho;
}

// Confere se a jogada é permitida.
// Devolve "" (texto vazio) quando pode, ou o motivo quando não pode.
function motivoJogadaProibida(jogo, linha, coluna) {
    if (!dentroDoTabuleiro(jogo, linha, coluna)) {
        return "Fora do tabuleiro.";
    }
    if (jogo.tabuleiro[linha][coluna] !== VAZIO) {
        return "Já tem uma pedra aí.";
    }
    return "";
}

// Tenta colocar uma pedra da cor da vez no ponto (linha, coluna).
// Se puder, coloca a pedra, passa a vez e devolve "".
// Se não puder, não muda nada e devolve o motivo.
// A pedra colocada nunca se move: só existe a ação de colocar.
function jogar(jogo, linha, coluna) {
    var motivo = motivoJogadaProibida(jogo, linha, coluna);
    if (motivo !== "") {
        return motivo;
    }

    jogo.tabuleiro[linha][coluna] = jogo.vez;
    jogo.ultimaJogada = { linha: linha, coluna: coluna };
    jogo.vez = outraCor(jogo.vez);
    return "";
}

// Devolve a lista de pontos de estrela (as bolinhas de referência)
// para cada tamanho de tabuleiro.
function pontosDeEstrela(tamanho) {
    if (tamanho === 9) {
        return [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];
    }
    return [];
}
