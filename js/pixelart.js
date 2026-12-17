// =====================================================================
// pixelart.js - Peças do visual pixel art usadas em mais de uma página:
// a paleta de cores, o desenho das pedras e a madeira do tabuleiro.
// Usado por js/tela.js (o jogo) e js/diagramas.js (página de regras).
// Não tem nada da lógica do jogo: só desenho.
// =====================================================================

// Paleta do jogo (as mesmas cores do css/estilo.css).
var COR = {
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
};

// Pedras já desenhadas, guardadas para não desenhar pixel por pixel de
// novo a cada atualização (veja spriteDaPedra).
var spritesGuardados = {};

// Devolve o desenho de uma pedra num canvas pequeno, pixel por pixel:
// contorno escuro, brilho em cima à esquerda e (na branca) sombra
// embaixo à direita. "preta" é true para a pedra preta e false para a
// branca. "quadriculada" desenha só metade dos pixels, como um xadrez
// (pedra fantasma sob o mouse e pedras mortas).
// Cada desenho é feito uma vez só e guardado.
function spriteDaPedra(preta, raio, quadriculada) {
    var chave = preta + "," + raio + "," + quadriculada;
    if (spritesGuardados[chave]) {
        return spritesGuardados[chave];
    }
    var lado = raio * 2 + 1;
    var sprite = document.createElement("canvas");
    sprite.width = lado;
    sprite.height = lado;
    var ctx = sprite.getContext("2d");

    // Um pixel faz parte do círculo se a distância até o centro for
    // menor que o limite (o 0.3 deixa a borda mais redondinha).
    function dentroDoCirculo(dx, dy, r) {
        return dx * dx + dy * dy <= (r + 0.3) * (r + 0.3);
    }

    for (var dy = -raio; dy <= raio; dy++) {
        for (var dx = -raio; dx <= raio; dx++) {
            if (!dentroDoCirculo(dx, dy, raio)) {
                continue;
            }
            if (quadriculada && (dx + dy) % 2 !== 0) {
                continue;
            }
            var corDoPixel = "";
            if (!dentroDoCirculo(dx, dy, raio - 1)) {
                corDoPixel = COR.contorno;
            } else if (preta) {
                corDoPixel = COR.pedraPreta;
                // Brilho: um pedacinho mais claro em cima, à esquerda.
                if (dx < 0 && dy < 0 && dentroDoCirculo(dx + raio / 2, dy + raio / 2, raio / 4)) {
                    corDoPixel = COR.brilhoPreta;
                }
            } else {
                corDoPixel = COR.pedraBranca;
                // Sombra: a parte de baixo à direita fica mais escura.
                if (dx + dy >= raio * 0.6) {
                    corDoPixel = COR.sombraBranca;
                }
                // Brilho: um ponto branco puro em cima, à esquerda.
                if (dentroDoCirculo(dx + raio / 2, dy + raio / 2, raio / 6)) {
                    corDoPixel = COR.brilho;
                }
            }
            ctx.fillStyle = corDoPixel;
            ctx.fillRect(dx + raio, dy + raio, 1, 1);
        }
    }
    spritesGuardados[chave] = sprite;
    return sprite;
}

// Pinta a madeira de um tabuleiro quadrado de "lado" pixels de arte:
// contorno, moldura com veios curtos e o miolo liso, onde ficam as
// linhas. O miolo é liso de propósito: veios ali se confundiriam com as
// linhas do tabuleiro. "moldura" é a largura da moldura.
function desenharMadeiraPixel(ctx, lado, moldura) {
    function pintar(x, y, largura, altura, cor) {
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, largura, altura);
    }
    var dentro = lado - 2 * moldura;

    // Contorno e moldura: madeira escura com veios curtos mais claros.
    pintar(0, 0, lado, lado, COR.contorno);
    pintar(1, 1, lado - 2, lado - 2, COR.madeiraEscura);
    for (var i = 2; i < lado - 3; i++) {
        if (i % 5 === 0) {
            pintar(i, 1, 2, moldura - 1, COR.madeira);
            pintar(i, lado - moldura, 2, moldura - 1, COR.madeira);
            pintar(1, i, moldura - 1, 2, COR.madeira);
            pintar(lado - moldura, i, moldura - 1, 2, COR.madeira);
        }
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
