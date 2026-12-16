// =====================================================================
// tela.js - Desenho do tabuleiro e cliques do mouse.
// Usa as funções de regras.js, que precisa ser carregado antes.
// =====================================================================

// Tamanho do desenho do tabuleiro, em pixels.
var LADO_CANVAS = 540;

// O jogo atual (criado em iniciar()).
var jogo = null;

// Elementos da página que vamos usar.
var canvas = null;
var contexto = null;
var textoVez = null;
var textoPlacar = null;
var textoMensagem = null;
var textoResultado = null;
var botaoPassar = null;
var botaoDesistir = null;

// Distância entre duas linhas do tabuleiro, em pixels.
function tamanhoDaCasa() {
    return LADO_CANVAS / (jogo.tamanho + 1);
}

// Converte linha ou coluna do tabuleiro para a posição em pixels.
// A primeira linha fica a uma casa de distância da borda.
function posicaoEmPixels(indice) {
    return tamanhoDaCasa() * (indice + 1);
}

// Desenha tudo: madeira, linhas, pontos de estrela e pedras.
function desenhar() {
    var casa = tamanhoDaCasa();
    var inicio = posicaoEmPixels(0);
    var fim = posicaoEmPixels(jogo.tamanho - 1);

    // Fundo cor de madeira.
    contexto.fillStyle = "#dcb35c";
    contexto.fillRect(0, 0, LADO_CANVAS, LADO_CANVAS);

    // Linhas do tabuleiro.
    contexto.strokeStyle = "#3b2a10";
    contexto.lineWidth = 1;
    for (var i = 0; i < jogo.tamanho; i++) {
        var p = posicaoEmPixels(i);
        contexto.beginPath();
        contexto.moveTo(inicio, p);
        contexto.lineTo(fim, p);
        contexto.stroke();
        contexto.beginPath();
        contexto.moveTo(p, inicio);
        contexto.lineTo(p, fim);
        contexto.stroke();
    }

    // Pontos de estrela.
    contexto.fillStyle = "#3b2a10";
    var estrelas = pontosDeEstrela(jogo.tamanho);
    for (var e = 0; e < estrelas.length; e++) {
        contexto.beginPath();
        contexto.arc(posicaoEmPixels(estrelas[e][1]), posicaoEmPixels(estrelas[e][0]), casa * 0.08, 0, Math.PI * 2);
        contexto.fill();
    }

    // Pedras.
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var cor = jogo.tabuleiro[linha][coluna];
            if (cor !== VAZIO) {
                desenharPedra(linha, coluna, cor);
            }
        }
    }

    // Marca a última jogada com uma bolinha no centro da pedra.
    if (jogo.ultimaJogada !== null) {
        var ultima = jogo.ultimaJogada;
        var corDaUltima = jogo.tabuleiro[ultima.linha][ultima.coluna];
        if (corDaUltima === PRETO) {
            contexto.fillStyle = "#ffffff";
        } else {
            contexto.fillStyle = "#000000";
        }
        contexto.beginPath();
        contexto.arc(posicaoEmPixels(ultima.coluna), posicaoEmPixels(ultima.linha), casa * 0.1, 0, Math.PI * 2);
        contexto.fill();
    }
}

// Desenha uma pedra preta ou branca no cruzamento indicado.
function desenharPedra(linha, coluna, cor) {
    var raio = tamanhoDaCasa() * 0.46;
    contexto.beginPath();
    contexto.arc(posicaoEmPixels(coluna), posicaoEmPixels(linha), raio, 0, Math.PI * 2);
    if (cor === PRETO) {
        contexto.fillStyle = "#111111";
    } else {
        contexto.fillStyle = "#f4f4f4";
    }
    contexto.fill();
    contexto.strokeStyle = "#000000";
    contexto.stroke();
}

// Atualiza o texto que diz de quem é a vez (ou o resultado, no fim),
// o placar de capturas e os botões.
function mostrarVez() {
    textoPlacar.textContent = "Capturas: Preto " + jogo.capturas[PRETO] + " x " + jogo.capturas[BRANCO] + " Branco";

    if (jogo.fim) {
        textoVez.textContent = "Fim de jogo";
        if (jogo.motivoFim === "desistencia") {
            textoResultado.textContent = nomeDaCor(outraCor(jogo.vencedor)) + " desistiu. " + nomeDaCor(jogo.vencedor) + " venceu!";
        } else {
            textoResultado.textContent = "Os dois passaram seguidos. Resultado provisório: a contagem de pontos entra na próxima etapa. Aperte F5 para um jogo novo.";
        }
        botaoPassar.disabled = true;
        botaoDesistir.disabled = true;
        return;
    }

    textoVez.textContent = "Vez do " + nomeDaCor(jogo.vez);
    textoResultado.textContent = "";
    botaoPassar.disabled = false;
    botaoDesistir.disabled = false;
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
    // O canvas pode aparecer maior ou menor na tela do que LADO_CANVAS,
    // então convertemos o clique para a escala do desenho.
    var retangulo = canvas.getBoundingClientRect();
    var escala = LADO_CANVAS / retangulo.width;
    var x = (evento.clientX - retangulo.left) * escala;
    var y = (evento.clientY - retangulo.top) * escala;

    var casa = tamanhoDaCasa();
    var coluna = Math.round(x / casa) - 1;
    var linha = Math.round(y / casa) - 1;

    // Clique fora da área do tabuleiro: ignora.
    if (!dentroDoTabuleiro(jogo, linha, coluna)) {
        return;
    }

    var motivo = jogar(jogo, linha, coluna);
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

    canvas.width = LADO_CANVAS;
    canvas.height = LADO_CANVAS;
    canvas.addEventListener("click", aoClicar);

    jogo = criarJogo(9);
    desenhar();
    mostrarVez();
}

window.addEventListener("load", iniciar);
