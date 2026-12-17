// =====================================================================
// diagramas.js - Desenha os pequenos tabuleiros de exemplo da página
// de regras (regras.html), no mesmo estilo pixel art do jogo.
// Não tem nada da lógica do jogo: só desenho. Usa js/pixelart.js
// (cores, pedras e madeira), que precisa ser carregado antes.
//
// Cada diagrama é um <canvas> com o atributo data-diagrama, onde cada
// linha do tabuleiro é separada por "/". Letras usadas:
//   X = pedra preta          O = pedra branca         . = vazio
//   x = pedra preta morta    o = pedra branca morta   (quadriculada, com X)
//   + = liberdade (quadradinho verde)
//   ! = onde a próxima pedra vai ser jogada (círculo vermelho)
//   # = jogada proibida (X vermelho)
//   b = território do preto  w = território do branco (quadradinhos)
// =====================================================================

// Lado aproximado (arredondado para uma ampliação inteira) de cada diagrama na página, em pixels.
var LADO_DIAGRAMA = 180;

// Distância entre linhas e largura da moldura, em pixels de arte.
var CASA_DIAGRAMA = 12;
var MOLDURA_DIAGRAMA = 4;

// Desenha um diagrama no canvas indicado. Como no jogo, o desenho é
// feito pequeno (pixels de arte) e depois ampliado por um número
// inteiro, sem suavizar.
function desenharDiagrama(canvas) {
    var linhas = canvas.getAttribute("data-diagrama").split("/");
    var tamanho = linhas.length;
    var casa = CASA_DIAGRAMA;
    var moldura = MOLDURA_DIAGRAMA;
    var ladoArte = 2 * moldura + casa * (tamanho + 1);
    var raio = Math.floor(casa * 0.46);

    // Desenho em pixels de arte, num canvas escondido.
    var arte = document.createElement("canvas");
    arte.width = ladoArte;
    arte.height = ladoArte;
    var ctx = arte.getContext("2d");

    function pintar(x, y, largura, altura, cor) {
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, largura, altura);
    }

    // Posição em pixels de arte de uma linha ou coluna.
    function px(indice) {
        return moldura + casa * (indice + 1);
    }

    // X vermelho de 2 pixels de grossura, centrado em (x, y).
    function desenharXis(x, y, meio) {
        for (var i = -meio; i <= meio; i++) {
            pintar(x + i, y + i, 2, 1, COR.erro);
            pintar(x + i, y - i, 2, 1, COR.erro);
        }
    }

    // Madeira e linhas (os diagramas são pequenos: sem pontos de estrela).
    desenharMadeiraPixel(ctx, ladoArte, moldura);
    for (var i = 0; i < tamanho; i++) {
        pintar(px(0), px(i), casa * (tamanho - 1) + 1, 1, COR.linhas);
        pintar(px(i), px(0), 1, casa * (tamanho - 1) + 1, COR.linhas);
    }

    // Conteúdo de cada ponto.
    for (var l = 0; l < tamanho; l++) {
        for (var c = 0; c < linhas[l].length; c++) {
            var letra = linhas[l].charAt(c);
            var x = px(c);
            var y = px(l);

            if (letra === "X" || letra === "O" || letra === "x" || letra === "o") {
                var preta = (letra === "X" || letra === "x");
                var morta = (letra === "x" || letra === "o");
                ctx.drawImage(spriteDaPedra(preta, raio, morta), x - raio, y - raio);
                if (morta) {
                    desenharXis(x, y, raio - 2);
                }
            } else if (letra === "+") {
                pintar(x - 2, y - 2, 5, 5, COR.contorno);
                pintar(x - 1, y - 1, 3, 3, COR.liberdade);
            } else if (letra === "!") {
                // Anel vermelho de 1 pixel, do tamanho de uma pedra.
                for (var dy = -raio; dy <= raio; dy++) {
                    for (var dx = -raio; dx <= raio; dx++) {
                        var d = dx * dx + dy * dy;
                        if (d <= (raio + 0.3) * (raio + 0.3) && d > (raio - 1.2) * (raio - 1.2)) {
                            pintar(x + dx, y + dy, 1, 1, COR.erro);
                        }
                    }
                }
            } else if (letra === "#") {
                desenharXis(x, y, raio - 1);
            } else if (letra === "b" || letra === "w") {
                var corTerritorio = COR.pedraBranca;
                if (letra === "b") {
                    corTerritorio = COR.pedraPreta;
                }
                pintar(x - 2, y - 2, 5, 5, COR.contorno);
                pintar(x - 1, y - 1, 3, 3, corTerritorio);
            }
        }
    }

    // Amplia na página por um número inteiro de pixels físicos.
    var escalaTela = window.devicePixelRatio || 1;
    var ampliacao = Math.round(LADO_DIAGRAMA * escalaTela / ladoArte);
    if (ampliacao < 1) {
        ampliacao = 1;
    }
    canvas.width = ladoArte * ampliacao;
    canvas.height = ladoArte * ampliacao;
    canvas.style.width = (canvas.width / escalaTela) + "px";
    canvas.style.height = (canvas.height / escalaTela) + "px";
    var tela = canvas.getContext("2d");
    tela.imageSmoothingEnabled = false;
    tela.drawImage(arte, 0, 0, canvas.width, canvas.height);
}

// Quando a página carrega, desenha todos os diagramas.
window.addEventListener("load", function () {
    var todos = document.querySelectorAll("canvas[data-diagrama]");
    for (var i = 0; i < todos.length; i++) {
        desenharDiagrama(todos[i]);
    }
});
