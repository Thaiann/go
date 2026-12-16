// =====================================================================
// diagramas.js - Desenha os pequenos tabuleiros de exemplo da página
// de regras (regras.html). Não tem nada da lógica do jogo: só desenho.
//
// Cada diagrama é um <canvas> com o atributo data-diagrama, onde cada
// linha do tabuleiro é separada por "/". Letras usadas:
//   X = pedra preta          O = pedra branca         . = vazio
//   x = pedra preta morta    o = pedra branca morta   (apagada, com X)
//   + = liberdade (bolinha verde)
//   ! = onde a próxima pedra vai ser jogada (círculo vermelho)
//   # = jogada proibida (X vermelho)
//   b = território do preto  w = território do branco (quadradinhos)
// =====================================================================

// Lado de cada diagrama na página, em pixels.
var LADO_DIAGRAMA = 150;

// Desenha um diagrama no canvas indicado.
function desenharDiagrama(canvas) {
    var linhas = canvas.getAttribute("data-diagrama").split("/");
    var tamanho = linhas.length;
    var escala = window.devicePixelRatio || 1;
    var lado = LADO_DIAGRAMA * escala;

    canvas.style.width = LADO_DIAGRAMA + "px";
    canvas.style.height = LADO_DIAGRAMA + "px";
    canvas.width = lado;
    canvas.height = lado;

    var ctx = canvas.getContext("2d");
    var casa = lado / (tamanho + 1);

    // Posição em pixels de uma linha ou coluna.
    function px(indice) {
        return casa * (indice + 1);
    }

    // Madeira e linhas.
    ctx.fillStyle = "#dcb35c";
    ctx.fillRect(0, 0, lado, lado);
    ctx.strokeStyle = "#3b2a10";
    ctx.lineWidth = escala;
    for (var i = 0; i < tamanho; i++) {
        ctx.beginPath();
        ctx.moveTo(px(0), px(i));
        ctx.lineTo(px(tamanho - 1), px(i));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px(i), px(0));
        ctx.lineTo(px(i), px(tamanho - 1));
        ctx.stroke();
    }

    // Conteúdo de cada ponto.
    for (var l = 0; l < tamanho; l++) {
        for (var c = 0; c < linhas[l].length; c++) {
            var letra = linhas[l].charAt(c);
            var x = px(c);
            var y = px(l);

            if (letra === "X" || letra === "O" || letra === "x" || letra === "o") {
                if (letra === "x" || letra === "o") {
                    ctx.globalAlpha = 0.35;
                }
                ctx.beginPath();
                ctx.arc(x, y, casa * 0.46, 0, Math.PI * 2);
                if (letra === "X" || letra === "x") {
                    ctx.fillStyle = "#111111";
                } else {
                    ctx.fillStyle = "#f4f4f4";
                }
                ctx.fill();
                ctx.strokeStyle = "#000000";
                ctx.lineWidth = escala;
                ctx.stroke();
                ctx.globalAlpha = 1;
                if (letra === "x" || letra === "o") {
                    desenharXis(ctx, x, y, casa * 0.25, "#c62828", 3 * escala);
                }
            } else if (letra === "+") {
                ctx.beginPath();
                ctx.arc(x, y, casa * 0.15, 0, Math.PI * 2);
                ctx.fillStyle = "#2e7d32";
                ctx.fill();
            } else if (letra === "!") {
                ctx.beginPath();
                ctx.arc(x, y, casa * 0.4, 0, Math.PI * 2);
                ctx.strokeStyle = "#c62828";
                ctx.lineWidth = 3 * escala;
                ctx.stroke();
            } else if (letra === "#") {
                desenharXis(ctx, x, y, casa * 0.3, "#c62828", 3 * escala);
            } else if (letra === "b" || letra === "w") {
                var q = casa * 0.3;
                if (letra === "b") {
                    ctx.fillStyle = "#111111";
                } else {
                    ctx.fillStyle = "#f4f4f4";
                }
                ctx.fillRect(x - q / 2, y - q / 2, q, q);
                ctx.strokeStyle = "#000000";
                ctx.lineWidth = escala;
                ctx.strokeRect(x - q / 2, y - q / 2, q, q);
            }
        }
    }
}

// Desenha um X centrado em (x, y).
function desenharXis(ctx, x, y, meio, cor, largura) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.beginPath();
    ctx.moveTo(x - meio, y - meio);
    ctx.lineTo(x + meio, y + meio);
    ctx.moveTo(x + meio, y - meio);
    ctx.lineTo(x - meio, y + meio);
    ctx.stroke();
}

// Quando a página carrega, desenha todos os diagramas.
window.addEventListener("load", function () {
    var todos = document.querySelectorAll("canvas[data-diagrama]");
    for (var i = 0; i < todos.length; i++) {
        desenharDiagrama(todos[i]);
    }
});
