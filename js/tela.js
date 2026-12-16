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

// Atualiza o texto que diz de quem é a vez e o placar de capturas.
function mostrarVez() {
    if (jogo.vez === PRETO) {
        textoVez.textContent = "Vez do Preto";
    } else {
        textoVez.textContent = "Vez do Branco";
    }
    textoPlacar.textContent = "Capturas: Preto " + jogo.capturas[PRETO] + " x " + jogo.capturas[BRANCO] + " Branco";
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

    canvas.width = LADO_CANVAS;
    canvas.height = LADO_CANVAS;
    canvas.addEventListener("click", aoClicar);

    jogo = criarJogo(9);
    desenhar();
    mostrarVez();
}

window.addEventListener("load", iniciar);
