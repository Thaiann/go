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

    var jogo = {
        tamanho: tamanho,       // número de linhas e de colunas
        tabuleiro: tabuleiro,   // tabuleiro[linha][coluna] = VAZIO, PRETO ou BRANCO
        vez: PRETO,             // de quem é a vez: o preto sempre começa
        ultimaJogada: null,     // { linha, coluna } da última pedra colocada
        capturas: {},           // capturas[PRETO] e capturas[BRANCO]: pedras capturadas por cada um
        posicaoAnterior: null,  // o tabuleiro (em texto) de antes da última jogada, para a regra do ko
        passesSeguidos: 0,      // quantos passes seguidos aconteceram (2 encerra a partida)
        ultimoPasse: VAZIO,     // cor de quem acabou de passar (VAZIO se a última ação foi uma jogada)
        fim: false,             // true quando a partida acabou
        motivoFim: "",          // "passes" (dois passes seguidos) ou "desistencia"
        vencedor: VAZIO         // na desistência, a cor de quem ganhou
    };
    jogo.capturas[PRETO] = 0;
    jogo.capturas[BRANCO] = 0;
    return jogo;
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

// Devolve os vizinhos de um ponto: cima, baixo, esquerda e direita.
// Diagonal não conta. Pontos fora do tabuleiro ficam de fora da lista.
function vizinhos(jogo, linha, coluna) {
    var candidatos = [
        [linha - 1, coluna],
        [linha + 1, coluna],
        [linha, coluna - 1],
        [linha, coluna + 1]
    ];
    var lista = [];
    for (var i = 0; i < candidatos.length; i++) {
        if (dentroDoTabuleiro(jogo, candidatos[i][0], candidatos[i][1])) {
            lista.push(candidatos[i]);
        }
    }
    return lista;
}

// Acha o grupo da pedra em (linha, coluna): todas as pedras da mesma cor
// ligadas a ela na horizontal ou vertical, e as liberdades do grupo
// (os pontos vazios vizinhos de qualquer pedra do grupo, sem repetir).
// Devolve { pedras: [[linha, coluna], ...], liberdades: [[linha, coluna], ...] }.
function grupoDe(jogo, linha, coluna) {
    var cor = jogo.tabuleiro[linha][coluna];
    var pedras = [];
    var liberdades = [];
    var visitado = {};          // pontos já olhados, no formato "linha,coluna"
    var aVisitar = [[linha, coluna]];
    visitado[linha + "," + coluna] = true;

    // Vai "espalhando" a partir da primeira pedra, como tinta escorrendo.
    while (aVisitar.length > 0) {
        var atual = aVisitar.pop();
        pedras.push(atual);

        var lista = vizinhos(jogo, atual[0], atual[1]);
        for (var i = 0; i < lista.length; i++) {
            var l = lista[i][0];
            var c = lista[i][1];
            var chave = l + "," + c;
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

    return { pedras: pedras, liberdades: liberdades };
}

// Tira do tabuleiro todas as pedras de um grupo.
function removerPedras(jogo, pedras) {
    for (var i = 0; i < pedras.length; i++) {
        jogo.tabuleiro[pedras[i][0]][pedras[i][1]] = VAZIO;
    }
}

// Faz uma cópia do tabuleiro, para testar uma jogada sem mexer no original.
function copiarTabuleiro(tabuleiro) {
    var copia = [];
    for (var l = 0; l < tabuleiro.length; l++) {
        copia.push(tabuleiro[l].slice());
    }
    return copia;
}

// Transforma o tabuleiro num texto, para comparar duas posições facilmente.
function tabuleiroEmTexto(tabuleiro) {
    var linhas = [];
    for (var l = 0; l < tabuleiro.length; l++) {
        linhas.push(tabuleiro[l].join(""));
    }
    return linhas.join("/");
}

// Tenta colocar uma pedra da cor da vez no ponto (linha, coluna).
// Se puder, coloca a pedra, captura os grupos do adversário que ficaram
// sem liberdades, passa a vez e devolve "".
// Se não puder, não muda nada e devolve o motivo.
// A pedra colocada nunca se move: só existe a ação de colocar.
function jogar(jogo, linha, coluna) {
    var motivo = motivoJogadaProibida(jogo, linha, coluna);
    if (motivo !== "") {
        return motivo;
    }

    var cor = jogo.vez;
    var adversario = outraCor(cor);

    // A jogada é feita primeiro num rascunho (cópia do tabuleiro).
    // Só passa para o jogo de verdade se não for suicídio nem ko.
    var rascunho = { tamanho: jogo.tamanho, tabuleiro: copiarTabuleiro(jogo.tabuleiro) };
    rascunho.tabuleiro[linha][coluna] = cor;

    // Captura: olha cada grupo adversário encostado na pedra nova.
    // Se ele ficou sem nenhuma liberdade, sai do tabuleiro.
    var capturadas = 0;
    var lista = vizinhos(rascunho, linha, coluna);
    for (var i = 0; i < lista.length; i++) {
        var l = lista[i][0];
        var c = lista[i][1];
        // Confere a cor de novo: o grupo pode já ter sido removido
        // por ser vizinho da pedra nova por dois lados.
        if (rascunho.tabuleiro[l][c] === adversario) {
            var grupo = grupoDe(rascunho, l, c);
            if (grupo.liberdades.length === 0) {
                removerPedras(rascunho, grupo.pedras);
                capturadas = capturadas + grupo.pedras.length;
            }
        }
    }

    // Suicídio: depois das capturas, o grupo da pedra nova precisa ter
    // pelo menos uma liberdade. (Se a jogada capturou algo, ela ganhou
    // liberdade no lugar das pedras capturadas, então é permitida.)
    if (grupoDe(rascunho, linha, coluna).liberdades.length === 0) {
        return "Jogada suicida: sua pedra ficaria sem liberdades.";
    }

    // Ko: a jogada não pode deixar o tabuleiro igualzinho ao que era
    // antes da última jogada do adversário.
    var textoNovo = tabuleiroEmTexto(rascunho.tabuleiro);
    if (jogo.posicaoAnterior !== null && textoNovo === jogo.posicaoAnterior) {
        return "Ko: não pode recapturar agora. Jogue em outro lugar primeiro.";
    }

    // Jogada aceita: guarda a posição de agora (para o ko) e aplica o rascunho.
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.tabuleiro = rascunho.tabuleiro;
    jogo.capturas[cor] = jogo.capturas[cor] + capturadas;
    jogo.ultimaJogada = { linha: linha, coluna: coluna };
    jogo.passesSeguidos = 0;
    jogo.ultimoPasse = VAZIO;
    jogo.vez = adversario;
    return "";
}

// O jogador da vez passa (não coloca pedra).
// Dois passes seguidos encerram a partida.
// Devolve "" quando deu certo, ou o motivo quando não pode passar.
function passar(jogo) {
    if (jogo.fim) {
        return "A partida acabou.";
    }

    // Depois de um passe, o adversário não fica preso a nenhum ko:
    // a "posição de antes" passa a ser a de agora.
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.ultimaJogada = null;
    jogo.ultimoPasse = jogo.vez;
    jogo.passesSeguidos = jogo.passesSeguidos + 1;
    jogo.vez = outraCor(jogo.vez);

    if (jogo.passesSeguidos >= 2) {
        jogo.fim = true;
        jogo.motivoFim = "passes";
    }
    return "";
}

// O jogador da cor indicada desiste: a partida acaba e o outro ganha.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function desistir(jogo, cor) {
    if (jogo.fim) {
        return "A partida acabou.";
    }
    jogo.fim = true;
    jogo.motivoFim = "desistencia";
    jogo.vencedor = outraCor(cor);
    return "";
}

// Devolve o nome da cor para mostrar em textos.
function nomeDaCor(cor) {
    if (cor === PRETO) {
        return "Preto";
    }
    return "Branco";
}

// Devolve a lista de pontos de estrela (as bolinhas de referência)
// para cada tamanho de tabuleiro.
function pontosDeEstrela(tamanho) {
    if (tamanho === 9) {
        return [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];
    }
    return [];
}
