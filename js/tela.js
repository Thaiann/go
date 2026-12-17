// =====================================================================
// tela.js - Desenho do tabuleiro e cliques do mouse.
// Usa as funções de regras.js e pixelart.js, que precisam ser carregados antes,
// e as de salvar.js (salvar a partida) e revisao.js (revisão de lances),
// carregados logo depois.
//
// Visual pixel art: o tabuleiro é desenhado pequeno, num canvas
// escondido ("arte"), onde cada pixel é um "pixel de arte". Depois esse
// desenho é ampliado no canvas da página por um número inteiro (2x, 3x...),
// sem suavizar, para os pixels ficarem quadrados e nítidos.
// =====================================================================

// Largura da moldura de madeira em volta do tabuleiro, em pixels de arte.
var MOLDURA = 6;

// Canvas escondido onde o desenho é feito em pixels de arte.
var arte = document.createElement("canvas");
var contextoArte = arte.getContext("2d");

// Distância entre duas linhas em pixels de arte, lado do desenho em
// pixels de arte e quantas vezes ele é ampliado na tela. Os três são
// calculados em ajustarTamanho, junto com o tamanho de tabuleiro para o
// qual foram calculados.
var CASA = 16;
var LADO_ARTE = 0;
var AMPLIACAO = 1;
var TAMANHO_DESENHADO = 0;

// Limites do lado do tabuleiro na página, em pixels.
var LADO_MINIMO = 280;
var LADO_MAXIMO = 900;

// Folga embaixo da página, em pixels, para nada encostar na borda.
var FOLGA = 12;

// Casas possíveis (menor e maior), em pixels de arte, para cada tamanho
// de tabuleiro. ajustarTamanho escolhe a que melhor preenche a janela.
function casasPossiveis(tamanho) {
    if (tamanho <= 9) {
        return [12, 20];
    }
    if (tamanho <= 13) {
        return [10, 16];
    }
    return [8, 12];
}

// O jogo atual (criado em iniciar()).
var jogo = null;

// Ponto do tabuleiro sob o mouse ({ linha, coluna }), ou null.
var pontoMouse = null;

// Elementos da página que vamos usar.
var canvas = null;
var contexto = null;
var textoVez = null;
var textoPlacar = null;
var textoMensagem = null;
var textoResultado = null;
var botaoPassar = null;
var botaoDesistir = null;
var botaoDesfazer = null;
var botaoPretoConcorda = null;
var botaoBrancoConcorda = null;
var botaoContinuar = null;
var telaNovoJogo = null;
var areaJogo = null;
var botaoCancelarNovoJogo = null;

// Distância entre duas linhas do tabuleiro, em pixels de arte
// (escolhida em ajustarTamanho).
function tamanhoDaCasa() {
    return CASA;
}

// Converte linha ou coluna do tabuleiro para a posição em pixels de arte.
// A primeira linha fica a uma casa de distância da borda da madeira.
function posicaoEmPixels(indice) {
    return MOLDURA + tamanhoDaCasa() * (indice + 1);
}

// Raio das pedras em pixels de arte (as pedras vizinhas não se encostam).
function raioDaPedra() {
    return Math.floor(tamanhoDaCasa() * 0.46);
}

// Pinta um retângulo no desenho em pixels de arte.
function pintar(x, y, largura, altura, cor) {
    contextoArte.fillStyle = cor;
    contextoArte.fillRect(x, y, largura, altura);
}

// Desenha tudo: madeira, linhas, pontos de estrela, pedras e marcas.
// Primeiro no canvas escondido, depois ampliado na página.
function desenhar() {
    // Se o tamanho do tabuleiro mudou (por exemplo, ao abrir um .sgf de
    // outro tamanho), recalcula o desenho antes.
    if (TAMANHO_DESENHADO !== jogo.tamanho) {
        ajustarTamanho();
    }
    // Madeira (a função fica em js/pixelart.js).
    desenharMadeiraPixel(contextoArte, LADO_ARTE, MOLDURA);
    desenharLinhas();

    // Pedras. As marcadas como mortas na contagem ficam quadriculadas
    // (meio apagadas) e com um X vermelho.
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var cor = jogo.tabuleiro[linha][coluna];
            if (cor !== VAZIO) {
                if (jogo.mortas[linha + "," + coluna] === true) {
                    desenharPedra(linha, coluna, cor, true);
                    desenharX(linha, coluna);
                } else {
                    desenharPedra(linha, coluna, cor, false);
                }
            }
        }
    }

    // Na contagem (e depois dela), mostra o território de cada um.
    if (jogo.fim && jogo.motivoFim === "passes") {
        desenharTerritorio(pontosParaMostrar().donos);
    }

    // Marca a última jogada com um quadradinho amarelo no centro da pedra.
    if (jogo.ultimaJogada !== null) {
        var x = posicaoEmPixels(jogo.ultimaJogada.coluna);
        var y = posicaoEmPixels(jogo.ultimaJogada.linha);
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, COR.destaque);
    }

    desenharPontoMouse();

    // Amplia o desenho na página, sem suavizar (pixels nítidos).
    contexto.imageSmoothingEnabled = false;
    contexto.drawImage(arte, 0, 0, LADO_ARTE * AMPLIACAO, LADO_ARTE * AMPLIACAO);
}

// Linhas do tabuleiro (1 pixel de arte) e pontos de estrela (3x3).
function desenharLinhas() {
    var casa = tamanhoDaCasa();
    var inicio = posicaoEmPixels(0);
    var comprimento = casa * (jogo.tamanho - 1) + 1;
    for (var i = 0; i < jogo.tamanho; i++) {
        var p = posicaoEmPixels(i);
        pintar(inicio, p, comprimento, 1, COR.linhas);
        pintar(p, inicio, 1, comprimento, COR.linhas);
    }
    var estrelas = pontosDeEstrela(jogo.tamanho);
    for (var e = 0; e < estrelas.length; e++) {
        pintar(posicaoEmPixels(estrelas[e][1]) - 1, posicaoEmPixels(estrelas[e][0]) - 1, 3, 3, COR.linhas);
    }
}

// Desenha uma pedra preta ou branca no cruzamento indicado.
function desenharPedra(linha, coluna, cor, quadriculada) {
    var raio = raioDaPedra();
    contextoArte.drawImage(spriteDaPedra(cor === PRETO, raio, quadriculada), posicaoEmPixels(coluna) - raio, posicaoEmPixels(linha) - raio);
}

// Desenha um X vermelho (2 pixels de grossura) em cima de uma pedra
// marcada como morta.
function desenharX(linha, coluna) {
    var x = posicaoEmPixels(coluna);
    var y = posicaoEmPixels(linha);
    var meio = raioDaPedra() - 2;
    for (var i = -meio; i <= meio; i++) {
        pintar(x + i, y + i, 2, 1, COR.erro);
        pintar(x + i, y - i, 2, 1, COR.erro);
    }
}

// Desenha um quadradinho da cor do dono em cada ponto de território.
function desenharTerritorio(donos) {
    var meio = Math.floor(tamanhoDaCasa() * 0.15);
    var lado = meio * 2 + 1;
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var dono = donos[linha][coluna];
            if (dono === VAZIO) {
                continue;
            }
            var cor = COR.pedraBranca;
            if (dono === PRETO) {
                cor = COR.pedraPreta;
            }
            var x = posicaoEmPixels(coluna) - meio;
            var y = posicaoEmPixels(linha) - meio;
            pintar(x - 1, y - 1, lado + 2, lado + 2, COR.contorno);
            pintar(x, y, lado, lado, cor);
        }
    }
}

// Destaca o ponto sob o mouse:
// - durante a partida, numa casa vazia, mostra uma pedra "fantasma"
//   (quadriculada) da cor de quem joga;
// - na contagem, mostra cantoneiras amarelas em volta da pedra que
//   seria marcada ou desmarcada.
// Na revisão de lances o tabuleiro é só para olhar: nada é destacado.
function desenharPontoMouse() {
    if (pontoMouse === null || revisao !== null || !dentroDoTabuleiro(jogo, pontoMouse.linha, pontoMouse.coluna)) {
        return;
    }
    var linha = pontoMouse.linha;
    var coluna = pontoMouse.coluna;
    var cor = jogo.tabuleiro[linha][coluna];

    if (!jogo.fim && cor === VAZIO) {
        desenharPedra(linha, coluna, jogo.vez, true);
        return;
    }
    if (emContagem(jogo) && cor !== VAZIO) {
        var x = posicaoEmPixels(coluna);
        var y = posicaoEmPixels(linha);
        var r = raioDaPedra() + 1;
        // Quatro cantoneiras em "L" nos cantos de um quadrado em volta da pedra.
        var cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        for (var i = 0; i < cantos.length; i++) {
            var cx = x + cantos[i][0] * r;
            var cy = y + cantos[i][1] * r;
            pintar(Math.min(cx, cx - cantos[i][0] * 2), cy, 3, 1, COR.destaque);
            pintar(cx, Math.min(cy, cy - cantos[i][1] * 2), 1, 3, COR.destaque);
        }
    }
}

// Converte a posição do mouse (evento) no ponto do tabuleiro mais perto.
// Devolve { linha, coluna }, ou null se estiver fora do tabuleiro.
function pontoDoEvento(evento) {
    // O canvas aparece na tela com outro tamanho que o desenho em pixels
    // de arte, então convertemos a posição para a escala do desenho.
    var retangulo = canvas.getBoundingClientRect();
    var escala = LADO_ARTE / retangulo.width;
    var x = (evento.clientX - retangulo.left) * escala;
    var y = (evento.clientY - retangulo.top) * escala;

    var casa = tamanhoDaCasa();
    var coluna = Math.round((x - MOLDURA) / casa) - 1;
    var linha = Math.round((y - MOLDURA) / casa) - 1;
    if (!dentroDoTabuleiro(jogo, linha, coluna)) {
        return null;
    }
    return { linha: linha, coluna: coluna };
}

// Mouse se mexendo sobre o tabuleiro: redesenha só se mudou de ponto.
function aoMoverMouse(evento) {
    var novo = pontoDoEvento(evento);
    var mudou = false;
    if (novo === null || pontoMouse === null) {
        mudou = (novo !== pontoMouse);
    } else {
        mudou = (novo.linha !== pontoMouse.linha || novo.coluna !== pontoMouse.coluna);
    }
    if (mudou) {
        pontoMouse = novo;
        desenhar();
    }
}

// Mouse saiu do tabuleiro: tira o destaque.
function aoSairMouse() {
    if (pontoMouse !== null) {
        pontoMouse = null;
        desenhar();
    }
}

// Pontos a mostrar: o resultado final, se a contagem já foi confirmada,
// ou a conta de agora, enquanto os grupos mortos ainda estão sendo marcados.
function pontosParaMostrar() {
    if (jogo.contagemConfirmada) {
        return jogo.resultado;
    }
    return calcularPontos(jogo);
}

// Texto do placar de pontos, por exemplo "Preto 45 x 36,5 Branco".
function textoDosPontos(pontos) {
    return "Preto " + formatarPontos(pontos.total[PRETO]) + " x " + formatarPontos(pontos.total[BRANCO]) + " Branco";
}

// Atualiza os textos e os botões e, se os textos mudaram de altura,
// encaixa o tabuleiro de novo no espaço que sobrou.
function mostrarVez() {
    atualizarTextos();
    reencaixarTabuleiro();
}

// Atualiza o texto que diz de quem é a vez (ou a contagem e o resultado,
// no fim), o placar de capturas e os botões.
function atualizarTextos() {
    // Na revisão de lances, os textos e botões são outros (revisao.js),
    // e a posição revisada não é salva por cima da partida.
    mostrarPlacar();
    if (revisao !== null) {
        mostrarBarraRevisao();
        return;
    }

    // Toda mudança na partida passa por aqui, então é a hora de salvar
    // (salvarPartida fica em js/salvar.js).
    salvarPartida();

    botaoPretoConcorda.hidden = true;
    botaoBrancoConcorda.hidden = true;
    botaoContinuar.hidden = true;
    botaoDesfazer.disabled = !podeDesfazer(jogo);

    if (jogo.fim) {
        botaoPassar.disabled = true;
        botaoDesistir.disabled = true;

        if (jogo.motivoFim === "desistencia") {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = nomeDaCor(outraCor(jogo.vencedor)) + " desistiu. " + nomeDaCor(jogo.vencedor) + " venceu! Clique em Novo jogo para jogar de novo.";
            return;
        }

        var pontos = pontosParaMostrar();
        if (jogo.contagemConfirmada) {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = textoDosPontos(pontos) + ". " + nomeDaCor(pontos.vencedor) + " venceu por " + formatarPontos(pontos.diferenca) + " pontos! Clique em Novo jogo para jogar de novo.";
        } else {
            textoVez.textContent = "Contagem de pontos";
            textoResultado.textContent = "Marquem só as pedras presas na área do outro, sem saída (clique de novo desmarca). Os dois precisam concordar; se não, cliquem em Continuar jogando. Pontos agora: " + textoDosPontos(pontos) + " (o branco tem " + formatarPontos(KOMI) + " de komi). " + textoDoAcordo();
            botaoPretoConcorda.hidden = false;
            botaoBrancoConcorda.hidden = false;
            botaoContinuar.hidden = false;
            // Quem já concordou fica com o botão desligado.
            botaoPretoConcorda.disabled = jogo.acordo[PRETO];
            botaoBrancoConcorda.disabled = jogo.acordo[BRANCO];
        }
        return;
    }

    textoVez.textContent = "Vez do " + nomeDaCor(jogo.vez);
    textoResultado.textContent = "";
    // Se todas as jogadas seriam suicídio (ou ko), avisa que o jeito é passar.
    if (!temJogadaPermitida(jogo)) {
        textoResultado.textContent = nomeDaCor(jogo.vez) + " não tem nenhuma jogada permitida (todas seriam suicídio ou ko). Clique em Passar a vez.";
    }
    botaoPassar.disabled = false;
    botaoDesistir.disabled = false;
}

// Mostra o placar de pedras capturadas por cada jogador.
function mostrarPlacar() {
    textoPlacar.textContent = "Capturas: Preto " + jogo.capturas[PRETO] + " x " + jogo.capturas[BRANCO] + " Branco";
}

// Texto que diz quem já concordou com a contagem.
function textoDoAcordo() {
    var preto = "aguardando";
    var branco = "aguardando";
    if (jogo.acordo[PRETO]) {
        preto = "concordou";
    }
    if (jogo.acordo[BRANCO]) {
        branco = "concordou";
    }
    return "Preto: " + preto + ". Branco: " + branco + ".";
}

// Botões "Preto concorda" e "Branco concorda".
function aoConcordar(cor) {
    textoMensagem.textContent = concordar(jogo, cor);
    textoMensagem.className = "";
    desenhar();
    mostrarVez();
}

// Botão "Desfazer": volta a última jogada ou passe.
function aoDesfazer() {
    var motivo = desfazer(jogo);
    if (motivo !== "") {
        textoMensagem.textContent = motivo;
        textoMensagem.className = "";
    } else {
        textoMensagem.textContent = "Jogada desfeita.";
        textoMensagem.className = "info";
    }
    desenhar();
    mostrarVez();
}

// Botão "Continuar jogando": apaga as marcações e volta à partida.
function aoContinuar() {
    var motivo = continuarJogando(jogo);
    if (motivo !== "") {
        textoMensagem.textContent = motivo;
        textoMensagem.className = "";
    } else {
        textoMensagem.textContent = "Partida retomada para resolver a dúvida no tabuleiro.";
        textoMensagem.className = "info";
    }
    desenhar();
    mostrarVez();
}

// Botão "Passar a vez".
function aoPassar() {
    var quemPassou = jogo.vez;
    var motivo = passar(jogo);
    if (motivo !== "") {
        textoMensagem.textContent = motivo;
        textoMensagem.className = "";
    } else {
        // Aviso informativo (azul), não é erro.
        textoMensagem.textContent = nomeDaCor(quemPassou) + " passou a vez.";
        textoMensagem.className = "info";
    }
    desenhar();
    mostrarVez();
}

// Botão "Desistir": quem desiste é o jogador da vez.
// Pede confirmação para não desistir sem querer.
function aoDesistir() {
    var cor = jogo.vez;
    if (!window.confirm(nomeDaCor(cor) + ", quer mesmo desistir?")) {
        return;
    }
    textoMensagem.textContent = desistir(jogo, cor);
    desenhar();
    mostrarVez();
}

// Trata o clique no tabuleiro: acha o cruzamento mais perto e tenta jogar.
function aoClicar(evento) {
    // Na revisão de lances o tabuleiro é só para olhar (veja revisao.js).
    if (revisao !== null) {
        return;
    }

    // Clique fora da área do tabuleiro: ignora.
    var ponto = pontoDoEvento(evento);
    if (ponto === null) {
        return;
    }
    var linha = ponto.linha;
    var coluna = ponto.coluna;

    // Na contagem, o clique marca ou desmarca grupos mortos.
    // No resto do tempo, o clique é uma jogada.
    var motivo = "";
    if (emContagem(jogo)) {
        motivo = marcarGrupoMorto(jogo, linha, coluna);
    } else {
        motivo = jogar(jogo, linha, coluna);
    }
    textoMensagem.textContent = motivo;
    textoMensagem.className = "";
    desenhar();
    mostrarVez();
}

// Prepara a página quando ela termina de carregar.
function iniciar() {
    canvas = document.getElementById("tabuleiro");
    contexto = canvas.getContext("2d");
    textoVez = document.getElementById("vez");
    textoPlacar = document.getElementById("placar");
    textoMensagem = document.getElementById("mensagem");
    textoResultado = document.getElementById("resultado");
    botaoPassar = document.getElementById("botaoPassar");
    botaoDesistir = document.getElementById("botaoDesistir");
    botaoPassar.addEventListener("click", aoPassar);
    botaoDesistir.addEventListener("click", aoDesistir);
    botaoPretoConcorda = document.getElementById("botaoPretoConcorda");
    botaoBrancoConcorda = document.getElementById("botaoBrancoConcorda");
    botaoContinuar = document.getElementById("botaoContinuar");
    botaoDesfazer = document.getElementById("botaoDesfazer");
    botaoDesfazer.addEventListener("click", aoDesfazer);
    botaoPretoConcorda.addEventListener("click", function () { aoConcordar(PRETO); });
    botaoBrancoConcorda.addEventListener("click", function () { aoConcordar(BRANCO); });
    botaoContinuar.addEventListener("click", aoContinuar);

    canvas.addEventListener("click", aoClicar);
    canvas.addEventListener("mousemove", aoMoverMouse);
    canvas.addEventListener("mouseleave", aoSairMouse);

    // Tela "Novo jogo".
    telaNovoJogo = document.getElementById("telaNovoJogo");
    areaJogo = document.getElementById("areaJogo");
    botaoCancelarNovoJogo = document.getElementById("botaoCancelarNovoJogo");
    var botoesTamanho = telaNovoJogo.querySelectorAll("button[data-tamanho]");
    for (var i = 0; i < botoesTamanho.length; i++) {
        botoesTamanho[i].addEventListener("click", aoEscolherTamanho);
    }
    botaoCancelarNovoJogo.addEventListener("click", mostrarPartida);
    document.getElementById("botaoNovoJogo").addEventListener("click", mostrarTelaNovoJogo);

    // Painel do resumo rápido das regras: abre pelo botão "Regras" e fecha
    // pelo botão do painel, pela tecla Esc ou clicando fora da caixa.
    var painelResumo = document.getElementById("painelResumo");
    document.getElementById("botaoRegras").addEventListener("click", function () {
        painelResumo.hidden = false;
    });
    document.getElementById("botaoFecharResumo").addEventListener("click", function () {
        painelResumo.hidden = true;
    });
    painelResumo.addEventListener("click", function (evento) {
        // Só fecha se o clique foi no fundo escuro, não dentro da caixa.
        if (evento.target === painelResumo) {
            painelResumo.hidden = true;
        }
    });
    document.addEventListener("keydown", function (evento) {
        if (evento.key === "Escape") {
            painelResumo.hidden = true;
        }
    });

    // Quando a janela muda de tamanho, o tabuleiro acompanha.
    window.addEventListener("resize", function () {
        if (jogo !== null && !areaJogo.hidden) {
            ajustarTamanho();
            desenhar();
        }
    });

    mostrarTelaNovoJogo();
}

// ---------------------------------------------------------------------
// Tela "Novo jogo" e tamanho do tabuleiro na janela
// ---------------------------------------------------------------------

// Mostra a tela de escolha do tamanho. Se já existe uma partida,
// aparece também o botão para voltar a ela sem perder nada.
function mostrarTelaNovoJogo() {
    telaNovoJogo.hidden = false;
    areaJogo.hidden = true;
    botaoCancelarNovoJogo.hidden = (jogo === null);
    // Se há uma partida salva de outra visita, pergunta se quer continuar.
    mostrarAvisoPartidaSalva();
}

// Esconde a tela "Novo jogo" e mostra a partida atual.
function mostrarPartida() {
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    ajustarTamanho();
    desenhar();
    mostrarVez();
}

// Clique num dos botões de tamanho: começa uma partida nova.
function aoEscolherTamanho(evento) {
    var tamanho = Number(evento.currentTarget.getAttribute("data-tamanho"));
    jogo = criarJogo(tamanho);
    textoMensagem.textContent = "";
    textoMensagem.className = "";
    mostrarPartida();
}

// Espaço que sobra para o tabuleiro na janela, em pixels da página.
// Mede de verdade o que os textos e botões ocupam (a página inteira
// menos o próprio tabuleiro), em vez de reservar um espaço fixo.
function ladoDisponivel() {
    var alturaPagina = document.body.getBoundingClientRect().height;
    var alturaTabuleiro = canvas.getBoundingClientRect().height;
    var resto = alturaPagina - alturaTabuleiro;
    var lado = Math.min(window.innerWidth - 32, window.innerHeight - resto - FOLGA);
    if (lado > LADO_MAXIMO) {
        lado = LADO_MAXIMO;
    }
    if (lado < LADO_MINIMO) {
        lado = LADO_MINIMO;
    }
    return lado;
}

// Calcula o tamanho do tabuleiro para caber na janela e ajusta o canvas.
// A ampliação é um número inteiro de pixels FÍSICOS da tela por pixel
// de arte: assim todos os pixels ficam do mesmo tamanho, mesmo em telas
// com escala de 125% ou 150% e no celular. Para não desperdiçar espaço
// com esse arredondamento, testa vários tamanhos de casa e fica com o
// que deixa o tabuleiro maior.
function ajustarTamanho() {
    // Quantos pixels físicos cabem em 1 pixel da página (2 ou mais em
    // celulares, 1,25 em muitos notebooks).
    var escalaTela = window.devicePixelRatio || 1;
    var disponivel = Math.floor(ladoDisponivel() * escalaTela);

    var limites = casasPossiveis(jogo.tamanho);
    var melhorLado = 0;
    for (var casa = limites[0]; casa <= limites[1]; casa++) {
        var ladoArte = 2 * MOLDURA + casa * (jogo.tamanho + 1);
        var ampliacao = Math.floor(disponivel / ladoArte);
        if (ampliacao < 1) {
            ampliacao = 1;
        }
        // Com o mesmo tamanho final, prefere a casa maior (mais detalhe).
        if (ladoArte * ampliacao >= melhorLado) {
            melhorLado = ladoArte * ampliacao;
            CASA = casa;
            LADO_ARTE = ladoArte;
            AMPLIACAO = ampliacao;
        }
    }
    // Tabuleiro de outro tamanho: o ponto sob o mouse não vale mais.
    if (TAMANHO_DESENHADO !== jogo.tamanho) {
        pontoMouse = null;
    }
    TAMANHO_DESENHADO = jogo.tamanho;

    // Mudar o tamanho de um canvas apaga o desenho dele: só muda quando
    // o tamanho for outro de verdade.
    if (arte.width !== LADO_ARTE) {
        arte.width = LADO_ARTE;
        arte.height = LADO_ARTE;
    }
    if (canvas.width !== LADO_ARTE * AMPLIACAO) {
        canvas.width = LADO_ARTE * AMPLIACAO;
        canvas.height = LADO_ARTE * AMPLIACAO;
    }
    canvas.style.width = (canvas.width / escalaTela) + "px";
    canvas.style.height = (canvas.height / escalaTela) + "px";
}

// Se os textos mudaram de tamanho (por exemplo, a explicação da
// contagem aparece) e a página passou da altura da janela, ou se
// sobrou espaço, ajusta o tabuleiro de novo.
function reencaixarTabuleiro() {
    var ladoAntes = canvas.width;
    var casaAntes = CASA;
    ajustarTamanho();
    if (canvas.width !== ladoAntes || CASA !== casaAntes) {
        desenhar();
    }
}

window.addEventListener("load", iniciar);
