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
        acordo: {},             // acordo[PRETO] e acordo[BRANCO]: true quando aquele jogador concordou com a contagem
        contagemConfirmada: false, // true quando os dois concordaram
        resultado: null,        // os pontos finais, guardados quando os dois concordam
        historico: [],          // cópias do jogo de antes de cada jogada ou passe, para o "Desfazer"
        lances: []              // lista de lances na ordem: { cor, linha, coluna } ou { cor, passe: true } (para o .sgf)
    };
    jogo.capturas[PRETO] = 0;
    jogo.capturas[BRANCO] = 0;
    jogo.acordo[PRETO] = false;
    jogo.acordo[BRANCO] = false;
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

// ---------------------------------------------------------------------
// Histórico e "Desfazer"
// ---------------------------------------------------------------------

// Guarda no histórico uma cópia completa do jogo como está agora
// (tabuleiro, vez, capturas, situação do ko, passes...).
// O próprio histórico e a lista de lances ficam de fora da cópia
// (a lista de lances só cresce no fim, então o "Desfazer" só tira o último).
function guardarNoHistorico(jogo) {
    var historico = jogo.historico;
    var lances = jogo.lances;
    jogo.historico = null;
    jogo.lances = null;
    var copia = JSON.parse(JSON.stringify(jogo));
    jogo.historico = historico;
    jogo.lances = lances;
    jogo.historico.push(copia);
}

// Diz se dá para desfazer agora: precisa ter algo no histórico, e a
// partida não pode ter acabado de vez (desistência ou contagem aceita
// pelos dois). Na contagem ainda em andamento, dá para desfazer o
// último passe e voltar a jogar.
function podeDesfazer(jogo) {
    if (jogo.historico.length === 0) {
        return false;
    }
    if (jogo.motivoFim === "desistencia" || jogo.contagemConfirmada) {
        return false;
    }
    return true;
}

// Volta o jogo para como estava antes da última jogada ou passe.
// Pode ser usado várias vezes seguidas, até o início da partida.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function desfazer(jogo) {
    if (jogo.historico.length === 0) {
        return "Não há jogada para desfazer.";
    }
    if (!podeDesfazer(jogo)) {
        return "A partida acabou.";
    }
    var anterior = jogo.historico.pop();
    for (var campo in anterior) {
        if (campo !== "historico" && campo !== "lances") {
            jogo[campo] = anterior[campo];
        }
    }
    // Cada cópia do histórico corresponde a um lance: tira o último.
    jogo.lances.pop();
    return "";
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

    // Jogada aceita: guarda uma cópia do jogo para o "Desfazer",
    // guarda a posição de agora (para o ko) e aplica o rascunho.
    guardarNoHistorico(jogo);
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.tabuleiro = rascunho.tabuleiro;
    jogo.capturas[cor] = jogo.capturas[cor] + capturadas;
    jogo.ultimaJogada = { linha: linha, coluna: coluna };
    jogo.lances.push({ cor: cor, linha: linha, coluna: coluna });
    jogo.passesSeguidos = 0;
    jogo.ultimoPasse = VAZIO;
    jogo.vez = adversario;
    return "";
}

// Diz se o jogador da vez tem pelo menos uma jogada permitida.
// Testa cada ponto vazio numa cópia do jogo (o jogo de verdade não muda).
// Quando devolve false, todas as jogadas seriam suicídio ou ko: a única
// saída do jogador é passar a vez. (Isso não encerra a partida sozinho:
// ela só acaba com dois passes seguidos.)
function temJogadaPermitida(jogo) {
    if (jogo.fim) {
        return false;
    }
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            if (jogo.tabuleiro[linha][coluna] !== VAZIO) {
                continue;
            }
            // Cópia só com o que a jogada precisa (sem o histórico, que
            // pode ser grande).
            var copia = criarJogo(jogo.tamanho);
            copia.tabuleiro = copiarTabuleiro(jogo.tabuleiro);
            copia.vez = jogo.vez;
            copia.posicaoAnterior = jogo.posicaoAnterior;
            if (jogar(copia, linha, coluna) === "") {
                return true;
            }
        }
    }
    return false;
}

// O jogador da vez passa (não coloca pedra).
// Dois passes seguidos encerram a partida.
// Devolve "" quando deu certo, ou o motivo quando não pode passar.
function passar(jogo) {
    if (jogo.fim) {
        return "A partida acabou.";
    }

    // Guarda uma cópia do jogo para o "Desfazer".
    guardarNoHistorico(jogo);

    // Depois de um passe, o adversário não fica preso a nenhum ko:
    // a "posição de antes" passa a ser a de agora.
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.ultimaJogada = null;
    jogo.lances.push({ cor: jogo.vez, passe: true });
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

// Refaz uma partida do zero, aplicando só os "quantos" primeiros lances
// da lista, um por um, com as regras de verdade (capturas, ko e o
// histórico do "Desfazer" ficam certos). Usado pela revisão de lances.
// Devolve { jogo, motivo }: motivo é "" quando deu certo, ou explica
// qual lance não pôde ser feito (nesse caso o jogo para antes dele).
function refazerLances(tamanho, lances, quantos) {
    var jogo = criarJogo(tamanho);
    for (var i = 0; i < quantos && i < lances.length; i++) {
        var lance = lances[i];
        // Normalmente as cores alternam; se a lista tiver dois lances
        // seguidos da mesma cor, vale a cor da lista.
        jogo.vez = lance.cor;
        var motivo = "";
        if (lance.passe) {
            motivo = passar(jogo);
        } else {
            motivo = jogar(jogo, lance.linha, lance.coluna);
        }
        if (motivo !== "") {
            return { jogo: jogo, motivo: "O lance " + (i + 1) + " não é permitido pelas regras: " + motivo };
        }
    }
    return { jogo: jogo, motivo: "" };
}

// ---------------------------------------------------------------------
// Contagem de pontos (regra chinesa, por área)
// ---------------------------------------------------------------------

// Diz se a partida está na fase de contagem: acabou por dois passes
// e a contagem ainda não foi confirmada.
function emContagem(jogo) {
    return jogo.fim && jogo.motivoFim === "passes" && !jogo.contagemConfirmada;
}

// Acha as pedras de uma cor que estão vivas COM CERTEZA, pelo algoritmo
// de Benson. Não é palpite: é uma prova. Um grupo que passa nesse teste
// não pode ser capturado nem que o adversário jogue quantas vezes quiser
// (o caso típico é um grupo com dois "olhos" separados).
// Grupos que não passam podem estar vivos ou mortos: aí só os jogadores decidem.
// Devolve um objeto com as pedras vivas no formato "linha,coluna" = true.
function vidaGarantida(jogo, cor) {
    var tamanho = jogo.tamanho;
    var tabuleiro = jogo.tabuleiro;

    // 1) Grupos (cadeias) da cor: numera cada um e anota de qual grupo é cada pedra.
    var grupoDoPonto = {};      // "linha,coluna" -> número do grupo
    var grupos = [];            // grupos[n] = lista de pedras
    for (var l = 0; l < tamanho; l++) {
        for (var c = 0; c < tamanho; c++) {
            if (tabuleiro[l][c] === cor && grupoDoPonto[l + "," + c] === undefined) {
                var pedras = grupoDe(jogo, l, c).pedras;
                for (var p = 0; p < pedras.length; p++) {
                    grupoDoPonto[pedras[p][0] + "," + pedras[p][1]] = grupos.length;
                }
                grupos.push(pedras);
            }
        }
    }

    // 2) Regiões: pedaços ligados de pontos que NÃO são da cor (vazios ou do
    //    adversário). Para cada região, anota os pontos vazios e os grupos
    //    da cor que encostam nela.
    var regioes = [];
    var vista = {};
    for (var rl = 0; rl < tamanho; rl++) {
        for (var rc = 0; rc < tamanho; rc++) {
            if (tabuleiro[rl][rc] === cor || vista[rl + "," + rc]) {
                continue;
            }
            var vazios = [];
            var gruposVizinhos = {};
            var aVisitar = [[rl, rc]];
            vista[rl + "," + rc] = true;
            while (aVisitar.length > 0) {
                var atual = aVisitar.pop();
                if (tabuleiro[atual[0]][atual[1]] === VAZIO) {
                    vazios.push(atual);
                }
                var lista = vizinhos(jogo, atual[0], atual[1]);
                for (var i = 0; i < lista.length; i++) {
                    var chave = lista[i][0] + "," + lista[i][1];
                    if (tabuleiro[lista[i][0]][lista[i][1]] === cor) {
                        gruposVizinhos[grupoDoPonto[chave]] = true;
                    } else if (!vista[chave]) {
                        vista[chave] = true;
                        aVisitar.push(lista[i]);
                    }
                }
            }
            regioes.push({ vazios: vazios, gruposVizinhos: gruposVizinhos });
        }
    }

    // Uma região é "vital" (um olho de verdade) para um grupo quando o grupo
    // encosta nela e TODOS os pontos vazios dela são liberdades desse grupo.
    function regiaoVitalPara(regiao, numeroDoGrupo) {
        if (regiao.gruposVizinhos[numeroDoGrupo] !== true) {
            return false;
        }
        for (var v = 0; v < regiao.vazios.length; v++) {
            var encosta = false;
            var viz = vizinhos(jogo, regiao.vazios[v][0], regiao.vazios[v][1]);
            for (var k = 0; k < viz.length; k++) {
                if (grupoDoPonto[viz[k][0] + "," + viz[k][1]] === numeroDoGrupo) {
                    encosta = true;
                }
            }
            if (!encosta) {
                return false;
            }
        }
        return true;
    }

    // 3) Repete até não mudar mais:
    //    - tira os grupos com menos de 2 regiões vitais;
    //    - tira as regiões que encostam num grupo que foi tirado.
    var grupoAtivo = [];
    for (var g = 0; g < grupos.length; g++) {
        grupoAtivo.push(true);
    }
    var regiaoAtiva = [];
    for (var r = 0; r < regioes.length; r++) {
        regiaoAtiva.push(true);
    }

    var mudou = true;
    while (mudou) {
        mudou = false;
        for (var ga = 0; ga < grupos.length; ga++) {
            if (!grupoAtivo[ga]) {
                continue;
            }
            var vitais = 0;
            for (var ra = 0; ra < regioes.length; ra++) {
                if (regiaoAtiva[ra] && regiaoVitalPara(regioes[ra], ga)) {
                    vitais = vitais + 1;
                }
            }
            if (vitais < 2) {
                grupoAtivo[ga] = false;
                mudou = true;
            }
        }
        for (var rb = 0; rb < regioes.length; rb++) {
            if (!regiaoAtiva[rb]) {
                continue;
            }
            for (var numero in regioes[rb].gruposVizinhos) {
                if (!grupoAtivo[Number(numero)]) {
                    regiaoAtiva[rb] = false;
                    mudou = true;
                    break;
                }
            }
        }
    }

    // 4) Os grupos que sobraram estão vivos com certeza.
    var vivas = {};
    for (var gv = 0; gv < grupos.length; gv++) {
        if (grupoAtivo[gv]) {
            for (var pv = 0; pv < grupos[gv].length; pv++) {
                vivas[grupos[gv][pv][0] + "," + grupos[gv][pv][1]] = true;
            }
        }
    }
    return vivas;
}

// Marca como morto o grupo inteiro da pedra clicada.
// Se o grupo já estava marcado, desmarca.
// Grupos com vida garantida (vidaGarantida) não podem ser marcados.
// Qualquer mudança apaga os acordos: os dois precisam concordar de novo.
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

    if (!jaMarcado) {
        var vivas = vidaGarantida(jogo, jogo.tabuleiro[linha][coluna]);
        if (vivas[linha + "," + coluna] === true) {
            return "Esse grupo está vivo com certeza (tem dois olhos) e não pode ser marcado como morto.";
        }
    }

    jogo.acordo[PRETO] = false;
    jogo.acordo[BRANCO] = false;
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

// O jogador da cor indicada concorda com as marcações da contagem.
// Quando os dois concordam, a contagem é confirmada: o resultado final
// e o vencedor ficam guardados.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function concordar(jogo, cor) {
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

// Os jogadores não chegaram a um acordo sobre os grupos mortos:
// as marcações são apagadas e a partida volta, para resolver no tabuleiro.
// Joga quem jogaria em seguida (o adversário de quem passou por último).
// Devolve "" quando deu certo, ou o motivo quando não pode.
function continuarJogando(jogo) {
    if (!emContagem(jogo)) {
        return "Só dá para continuar jogando durante a contagem.";
    }
    jogo.fim = false;
    jogo.motivoFim = "";
    jogo.mortas = {};
    jogo.acordo[PRETO] = false;
    jogo.acordo[BRANCO] = false;
    jogo.passesSeguidos = 0;
    jogo.ultimoPasse = VAZIO;
    return "";
}

// ---------------------------------------------------------------------
// Ajudantes de texto e dados do tabuleiro
// Não desenham nada: só devolvem textos e listas que a tela, o .sgf e
// os testes usam. Ficam aqui para os testes poderem usá-los sem a tela.
// ---------------------------------------------------------------------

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

// Devolve a lista de pontos de estrela (os pontinhos de referência)
// para cada tamanho de tabuleiro.
function pontosDeEstrela(tamanho) {
    if (tamanho === 9) {
        return [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];
    }
    if (tamanho === 13) {
        return [[3, 3], [3, 9], [6, 6], [9, 3], [9, 9]];
    }
    if (tamanho === 19) {
        return [
            [3, 3], [3, 9], [3, 15],
            [9, 3], [9, 9], [9, 15],
            [15, 3], [15, 9], [15, 15]
        ];
    }
    return [];
}
