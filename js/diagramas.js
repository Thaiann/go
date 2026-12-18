// @ts-check
// =====================================================================
// diagramas.js - Desenha os pequenos tabuleiros de exemplo da página
// de regras (regras.html), no mesmo estilo pixel art do jogo.
// Não tem nada da lógica do jogo: só desenho. Usa js/pixelart.js
// (cores, pedras e madeira).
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

import { COR, contexto2d, desenharMadeiraPixel, pincel, spriteDaPedra } from "./pixelart.js";

// Lado aproximado (arredondado para uma ampliação inteira) de cada diagrama na página, em pixels.
export const LADO_DIAGRAMA = 180;

// Distância entre linhas e largura da moldura, em pixels de arte.
export const CASA_DIAGRAMA = 12;
export const MOLDURA_DIAGRAMA = 4;

// Desenha um diagrama no canvas indicado. Como no jogo, o desenho é
// feito pequeno (pixels de arte) e depois ampliado por um número
// inteiro, sem suavizar.
/** @param {HTMLCanvasElement} canvas */
export function desenharDiagrama(canvas) {
    const linhas = (canvas.dataset.diagrama ?? "").split("/");
    const tamanho = linhas.length;
    const casa = CASA_DIAGRAMA;
    const moldura = MOLDURA_DIAGRAMA;
    const ladoArte = 2 * moldura + casa * (tamanho + 1);
    const raio = Math.floor(casa * 0.46);

    // Desenho em pixels de arte, num canvas escondido.
    const arte = document.createElement("canvas");
    arte.width = arte.height = ladoArte;
    const ctx = contexto2d(arte);
    const pintar = pincel(ctx);

    // Posição em pixels de arte de uma linha ou coluna.
    /** @param {number} indice */
    const px = indice => moldura + casa * (indice + 1);

    // X vermelho de 2 pixels de grossura, centrado em (x, y).
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} meio
     */
    function desenharXis(x, y, meio) {
        for (let i = -meio; i <= meio; i++) {
            pintar(x + i, y + i, 2, 1, COR.erro);
            pintar(x + i, y - i, 2, 1, COR.erro);
        }
    }

    // Quadradinho 3x3 com contorno, centrado em (x, y) (liberdade e território).
    /**
     * @param {number} x
     * @param {number} y
     * @param {string} cor
     */
    function desenharQuadradinho(x, y, cor) {
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, cor);
    }

    // Madeira e linhas (os diagramas são pequenos: sem pontos de estrela).
    desenharMadeiraPixel(ctx, ladoArte, moldura);
    for (let i = 0; i < tamanho; i++) {
        pintar(px(0), px(i), casa * (tamanho - 1) + 1, 1, COR.linhas);
        pintar(px(i), px(0), 1, casa * (tamanho - 1) + 1, COR.linhas);
    }

    // Conteúdo de cada ponto.
    linhas.forEach((textoDaLinha, l) => {
        [...textoDaLinha].forEach((letra, c) => {
            const x = px(c);
            const y = px(l);

            if ("XOxo".includes(letra)) {
                const preta = letra === "X" || letra === "x";
                const morta = letra === "x" || letra === "o";
                ctx.drawImage(spriteDaPedra(preta, raio, morta), x - raio, y - raio);
                if (morta) {
                    desenharXis(x, y, raio - 2);
                }
            } else if (letra === "+") {
                desenharQuadradinho(x, y, COR.liberdade);
            } else if (letra === "!") {
                // Anel vermelho de 1 pixel, do tamanho de uma pedra.
                for (let dy = -raio; dy <= raio; dy++) {
                    for (let dx = -raio; dx <= raio; dx++) {
                        const d = dx * dx + dy * dy;
                        if (d <= (raio + 0.3) * (raio + 0.3) && d > (raio - 1.2) * (raio - 1.2)) {
                            pintar(x + dx, y + dy, 1, 1, COR.erro);
                        }
                    }
                }
            } else if (letra === "#") {
                desenharXis(x, y, raio - 1);
            } else if (letra === "b" || letra === "w") {
                desenharQuadradinho(x, y, letra === "b" ? COR.pedraPreta : COR.pedraBranca);
            }
        });
    });

    // Amplia na página por um número inteiro de pixels físicos.
    const escalaTela = window.devicePixelRatio || 1;
    const ampliacao = Math.max(1, Math.round(LADO_DIAGRAMA * escalaTela / ladoArte));
    canvas.width = canvas.height = ladoArte * ampliacao;
    canvas.style.width = canvas.style.height = (canvas.width / escalaTela) + "px";
    const tela = contexto2d(canvas);
    tela.imageSmoothingEnabled = false;
    tela.drawImage(arte, 0, 0, canvas.width, canvas.height);
}

// Quando a página carrega, desenha todos os diagramas.
export function desenharTodosOsDiagramas() {
    document.querySelectorAll("canvas[data-diagrama]").forEach(canvas => {
        if (canvas instanceof HTMLCanvasElement) {
            desenharDiagrama(canvas);
        }
    });
}
