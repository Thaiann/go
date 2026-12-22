// @ts-check
// =====================================================================
// pixelart.js - Peças do visual pixel art usadas em mais de uma página:
// a paleta de cores, o desenho das pedras e a madeira do tabuleiro.
// Usado por js/tela.js (o jogo) e js/diagramas.js (página de regras).
// Não tem nada da lógica do jogo: só desenho.
// =====================================================================

/** Contexto 2D de um canvas comum ou de um OffscreenCanvas (Workers). */
/** @typedef {CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D} Contexto2D */

/** @typedef {(x: number, y: number, largura: number, altura: number, cor: string) => void} Pintar */

/**
 * Pega o contexto 2D de um canvas. O navegador só devolve null se o
 * canvas já tiver outro tipo de contexto (WebGL): aí é erro de programação.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2DSettings} [opcoes]
 * @returns {CanvasRenderingContext2D}
 */
export function contexto2d(canvas, opcoes) {
    const contexto = canvas.getContext("2d", opcoes);
    if (!contexto) {
        throw new Error("Este canvas não aceita desenho 2D.");
    }
    return contexto;
}

// Paleta do jogo (as mesmas cores do css/estilo.css).
export const COR = Object.freeze({
    contorno: "#1a1020",
    madeiraEscura: "#8a4b22",
    madeira: "#c9803a",
    madeiraClara: "#e8b05a",
    veioClaro: "#f4d08a",
    linhas: "#5a2e14",
    pedraPreta: "#26222e",
    brilhoPreta: "#5b5670",
    pedraBranca: "#eae6dc",
    sombraBranca: "#b8b0a0",
    brilho: "#ffffff",
    destaque: "#ffd23f",
    erro: "#e04848",
    liberdade: "#3f9a4a"
});

// Devolve uma função pintar(x, y, largura, altura, cor) que pinta
// retângulos no contexto de canvas indicado.
/**
 * @param {Contexto2D} ctx
 * @returns {Pintar}
 */
export function pincel(ctx) {
    return (x, y, largura, altura, cor) => {
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, largura, altura);
    };
}

// Um pixel faz parte do círculo de raio r se a distância até o centro
// for menor que o limite (o 0.3 deixa a borda mais redondinha).
/**
 * @param {number} dx
 * @param {number} dy
 * @param {number} r
 */
export function dentroDoCirculo(dx, dy, r) {
    return dx * dx + dy * dy <= (r + 0.3) * (r + 0.3);
}

// Pedras já desenhadas, guardadas para não desenhar pixel por pixel de
// novo a cada atualização (veja spriteDaPedra).
/** @type {Map<string, HTMLCanvasElement>} */
export const spritesGuardados = new Map();

// Devolve o desenho de uma pedra num canvas pequeno, pixel por pixel:
// contorno escuro, brilho em cima à esquerda e (na branca) sombra
// embaixo à direita. "preta" é true para a pedra preta e false para a
// branca. "quadriculada" desenha só metade dos pixels, como um xadrez
// (pedra fantasma sob o mouse e pedras mortas).
// Cada desenho é feito uma vez só e guardado.
/**
 * @param {boolean} preta
 * @param {number} raio
 * @param {boolean} [quadriculada]
 * @returns {HTMLCanvasElement}
 */
export function spriteDaPedra(preta, raio, quadriculada = false) {
    const chave = `${preta},${raio},${quadriculada}`;
    const guardado = spritesGuardados.get(chave);
    if (guardado) {
        return guardado;
    }
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = raio * 2 + 1;
    const pintar = pincel(contexto2d(sprite));

    // Cor de cada pixel da pedra, a partir da distância (dx, dy) até o centro.
    /**
     * @param {number} dx
     * @param {number} dy
     */
    function corDoPixel(dx, dy) {
        if (!dentroDoCirculo(dx, dy, raio - 1)) {
            return COR.contorno;
        }
        if (preta) {
            // Brilho: um pedacinho mais claro em cima, à esquerda.
            const noBrilho = dx < 0 && dy < 0 && dentroDoCirculo(dx + raio / 2, dy + raio / 2, raio / 4);
            return noBrilho ? COR.brilhoPreta : COR.pedraPreta;
        }
        // Brilho: um ponto branco puro em cima, à esquerda.
        if (dentroDoCirculo(dx + raio / 2, dy + raio / 2, raio / 6)) {
            return COR.brilho;
        }
        // Sombra: a parte de baixo à direita fica mais escura.
        return dx + dy >= raio * 0.6 ? COR.sombraBranca : COR.pedraBranca;
    }

    for (let dy = -raio; dy <= raio; dy++) {
        for (let dx = -raio; dx <= raio; dx++) {
            if (!dentroDoCirculo(dx, dy, raio)) {
                continue;
            }
            if (quadriculada && (dx + dy) % 2 !== 0) {
                continue;
            }
            pintar(dx + raio, dy + raio, 1, 1, corDoPixel(dx, dy));
        }
    }
    spritesGuardados.set(chave, sprite);
    return sprite;
}

// Pinta a madeira de um tabuleiro quadrado de "lado" pixels de arte:
// contorno, moldura com veios curtos e o miolo liso, onde ficam as
// linhas. O miolo é liso de propósito: veios ali se confundiriam com as
// linhas do tabuleiro. "moldura" é a largura da moldura.
/**
 * @param {Contexto2D} ctx
 * @param {number} lado
 * @param {number} moldura
 */
export function desenharMadeiraPixel(ctx, lado, moldura) {
    const pintar = pincel(ctx);
    const dentro = lado - 2 * moldura;

    // Contorno e moldura: madeira escura com veios curtos mais claros
    // (um a cada 5 pixels).
    pintar(0, 0, lado, lado, COR.contorno);
    pintar(1, 1, lado - 2, lado - 2, COR.madeiraEscura);
    for (let i = 5; i < lado - 3; i += 5) {
        pintar(i, 1, 2, moldura - 1, COR.madeira);
        pintar(i, lado - moldura, 2, moldura - 1, COR.madeira);
        pintar(1, i, moldura - 1, 2, COR.madeira);
        pintar(lado - moldura, i, moldura - 1, 2, COR.madeira);
    }
    // Luz batendo em cima e à esquerda da moldura.
    pintar(1, 1, lado - 2, 1, COR.madeira);
    pintar(1, 1, 1, lado - 2, COR.madeira);

    // Contorno entre a moldura e o miolo.
    pintar(moldura - 1, moldura - 1, dentro + 2, dentro + 2, COR.contorno);

    // Miolo liso, com uma borda clara em cima e à esquerda e mais escura
    // embaixo e à direita (dá volume).
    pintar(moldura, moldura, dentro, dentro, COR.madeiraClara);
    pintar(moldura, moldura, dentro, 1, COR.veioClaro);
    pintar(moldura, moldura, 1, dentro, COR.veioClaro);
    pintar(moldura, lado - moldura - 1, dentro, 1, COR.madeira);
    pintar(lado - moldura - 1, moldura, 1, dentro, COR.madeira);
}

// Letras de A a Z com 3 pixels de largura e 5 de altura. Cada algarismo é
// uma linha da letra: 4 = pixel da esquerda, 2 = do meio, 1 = da direita
// (somados). Marcam as variações no tabuleiro (js/tela.js).
export const LETRAS = Object.freeze(["25755", "65656", "34443", "65556", "74647", "74644", "34553", "55755", "72227", "11152", "55655", "44447", "57755", "65555", "25552", "65644", "25563", "65655", "34216", "72222", "55557", "55552", "55775", "55255", "55222", "71247"]);

// Desenha a letra número "indice" (0 = A) com o canto de cima à esquerda
// em (x, y). Cada pixel dela vira um quadrado de lado "escala".
/**
 * @param {Pintar} pintar
 * @param {number} indice
 * @param {number} x
 * @param {number} y
 * @param {number} escala
 * @param {string} cor
 */
export function desenharLetra(pintar, indice, x, y, escala, cor) {
    [...LETRAS[indice]].forEach((algarismo, linha) => {
        for (let coluna = 0; coluna < 3; coluna++) {
            if (Number(algarismo) & (4 >> coluna)) {
                pintar(x + coluna * escala, y + linha * escala, escala, escala, cor);
            }
        }
    });
}
