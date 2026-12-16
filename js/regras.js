// =====================================================================
// regras.js - Lógica das regras do Go.
// Este arquivo NÃO desenha nada na tela: só guarda o estado do jogo
// e decide o que é permitido. O desenho fica em tela.js.
// =====================================================================

// Valores possíveis de cada cruzamento do tabuleiro.
var VAZIO = 0;
var PRETO = 1;
var BRANCO = 2;

// Pontos extras do branco por começar depois. O meio ponto evita empate.
var KOMI = 7.5;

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
        vencedor: VAZIO,        // a cor de quem ganhou (na desistência ou depois da contagem)
        mortas: {},             // pedras marcadas como mortas na contagem, no formato "linha,coluna"
        contagemConfirmada: false, // true depois de apertar "Confirmar contagem"
        resultado: null         // os pontos finais, guardados ao confirmar a contagem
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

// ---------------------------------------------------------------------
// Contagem de pontos (regra chinesa, por área)
// ---------------------------------------------------------------------

// Diz se a partida está na fase de contagem: acabou por dois passes
// e a contagem ainda não foi confirmada.
function emContagem(jogo) {
    return jogo.fim && jogo.motivoFim === "passes" && !jogo.contagemConfirmada;
}

// Marca como morto o grupo inteiro da pedra clicada.
// Se o grupo já estava marcado, desmarca.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function marcarGrupoMorto(jogo, linha, coluna) {
    if (!emContagem(jogo)) {
        return "Só dá para marcar grupos mortos na contagem, depois de dois passes.";
    }
    if (!dentroDoTabuleiro(jogo, linha, coluna) || jogo.tabuleiro[linha][coluna] === VAZIO) {
        return "Clique numa pedra para marcar o grupo dela.";
    }

    var grupo = grupoDe(jogo, linha, coluna);
    // Se a pedra clicada já está marcada, o grupo todo é desmarcado; senão, marcado.
    var jaMarcado = jogo.mortas[linha + "," + coluna] === true;
    for (var i = 0; i < grupo.pedras.length; i++) {
        var chave = grupo.pedras[i][0] + "," + grupo.pedras[i][1];
        if (jaMarcado) {
            delete jogo.mortas[chave];
        } else {
            jogo.mortas[chave] = true;
        }
    }
    return "";
}

// Calcula os pontos de cada jogador pela regra chinesa (área):
// pedras vivas no tabuleiro + pontos vazios cercados só por pedras suas.
// As pedras marcadas como mortas saem antes da conta, e o lugar delas
// vira território de quem as cercou. O branco ganha o komi.
// Devolve um objeto com tudo o que a tela precisa mostrar:
//   pedras[cor], territorio[cor], total[cor], vencedor, diferenca,
//   donos[linha][coluna] = de quem é cada ponto vazio (VAZIO = de ninguém).
function calcularPontos(jogo) {
    // Tabuleiro sem as pedras mortas.
    var tabuleiro = copiarTabuleiro(jogo.tabuleiro);
    for (var chave in jogo.mortas) {
        var partes = chave.split(",");
        tabuleiro[Number(partes[0])][Number(partes[1])] = VAZIO;
    }
    var semMortas = { tamanho: jogo.tamanho, tabuleiro: tabuleiro };

    var pedras = {};
    var territorio = {};
    pedras[PRETO] = 0;
    pedras[BRANCO] = 0;
    territorio[PRETO] = 0;
    territorio[BRANCO] = 0;

    // donos começa tudo VAZIO e vai sendo preenchido.
    var donos = [];
    var visitado = [];
    for (var l = 0; l < jogo.tamanho; l++) {
        var linhaDonos = [];
        var linhaVisitado = [];
        for (var c = 0; c < jogo.tamanho; c++) {
            linhaDonos.push(VAZIO);
            linhaVisitado.push(false);
        }
        donos.push(linhaDonos);
        visitado.push(linhaVisitado);
    }

    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var cor = tabuleiro[linha][coluna];

            // Pedra viva: 1 ponto para a cor dela.
            if (cor !== VAZIO) {
                pedras[cor] = pedras[cor] + 1;
                continue;
            }
            if (visitado[linha][coluna]) {
                continue;
            }

            // Ponto vazio ainda não visto: acha a região vazia inteira
            // (pontos vazios ligados) e as cores das pedras que encostam nela.
            var regiao = [];
            var tocaPreto = false;
            var tocaBranco = false;
            var aVisitar = [[linha, coluna]];
            visitado[linha][coluna] = true;
            while (aVisitar.length > 0) {
                var atual = aVisitar.pop();
                regiao.push(atual);
                var lista = vizinhos(semMortas, atual[0], atual[1]);
                for (var i = 0; i < lista.length; i++) {
                    var vl = lista[i][0];
                    var vc = lista[i][1];
                    var corVizinho = tabuleiro[vl][vc];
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
            var dono = VAZIO;
            if (tocaPreto && !tocaBranco) {
                dono = PRETO;
            } else if (tocaBranco && !tocaPreto) {
                dono = BRANCO;
            }
            if (dono !== VAZIO) {
                territorio[dono] = territorio[dono] + regiao.length;
                for (var r = 0; r < regiao.length; r++) {
                    donos[regiao[r][0]][regiao[r][1]] = dono;
                }
            }
        }
    }

    var total = {};
    total[PRETO] = pedras[PRETO] + territorio[PRETO];
    total[BRANCO] = pedras[BRANCO] + territorio[BRANCO] + KOMI;

    // Com o komi de meio ponto, nunca dá empate.
    var vencedor = BRANCO;
    if (total[PRETO] > total[BRANCO]) {
        vencedor = PRETO;
    }

    return {
        pedras: pedras,
        territorio: territorio,
        total: total,
        vencedor: vencedor,
        diferenca: Math.abs(total[PRETO] - total[BRANCO]),
        donos: donos
    };
}

// Confirma a contagem: guarda o resultado final e o vencedor.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function confirmarContagem(jogo) {
    if (!emContagem(jogo)) {
        return "Não há contagem para confirmar.";
    }
    jogo.resultado = calcularPontos(jogo);
    jogo.vencedor = jogo.resultado.vencedor;
    jogo.contagemConfirmada = true;
    return "";
}

// Mostra pontos com vírgula, do jeito brasileiro (7.5 vira "7,5").
function formatarPontos(numero) {
    return String(numero).replace(".", ",");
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
