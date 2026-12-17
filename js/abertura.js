// =====================================================================
// abertura.js - Tela de abertura do jogo, como nos jogos antigos: o
// título sobre a paisagem e "Clique ou toque para começar". Esse primeiro
// clique é o gesto que o navegador exige para liberar o som: a música de
// fundo (js/musica.js) começa nele, e só depois o Mestre dá as
// boas-vindas (js/boasvindas.js espera a promessa aberturaFechada).
// Aparece uma vez por visita (sessionStorage): voltar das regras para a
// tela inicial não mostra a abertura de novo.
// =====================================================================

// Gaveta do sessionStorage: "sim" quando a abertura já foi vista nesta visita.
const CHAVE_ABERTURA = "jogoDeGo.aberturaVista";

// Os caracteres do Go em chinês (wéiqí, "o jogo de cercar"), escritos num
// pergaminho em pixel art: papel claro, tinta preta, rolos de madeira com
// pontas douradas nos lados e um carimbo vermelho no canto, como as
// caligrafias chinesas. As fontes pixel do jogo não têm caracteres
// chineses: eles são escritos pequenos num canvas à parte, com a fonte
// chinesa do sistema, e cada pixel vira "tinta" ou "papel" (sem
// meio-termo). Ampliado com image-rendering: pixelated, fica com a mesma
// cara de 8 bits do resto.
const HANZI_DO_GO = "围棋";

// Cores do pergaminho (as de madeira e contorno são as da paleta do jogo).
const COR_PERGAMINHO = {
    contorno: "#1a1020",
    papel: "#f1e4c3",
    papelSombra: "#d9c597",
    tinta: "#1a1020",
    madeira: "#8a4b22",
    madeiraClara: "#c9803a",
    ponta: "#ffd23f",
    carimbo: "#c0392b",
    carimboClaro: "#e8705a"
};

// Forma das letras: lista de linhas com true onde há tinta.
function formaDasLetras(texto, tamanho) {
    const rascunho = document.createElement("canvas");
    const ctx = rascunho.getContext("2d", { willReadFrequently: true });
    const fonte = `bold ${tamanho}px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "SimHei", sans-serif`;
    ctx.font = fonte;
    rascunho.width = Math.ceil(ctx.measureText(texto).width);
    rascunho.height = tamanho + 2;
    ctx.font = fonte;
    ctx.textBaseline = "middle";
    ctx.fillText(texto, 0, rascunho.height / 2);
    const { data } = ctx.getImageData(0, 0, rascunho.width, rascunho.height);
    return Array.from({ length: rascunho.height }, (_, y) =>
        Array.from({ length: rascunho.width }, (_, x) => data[(y * rascunho.width + x) * 4 + 3] > 110));
}

function desenharPergaminho(canvas) {
    const letras = formaDasLetras(HANZI_DO_GO, 16);
    const folgaX = 7;   // papel dos lados das letras
    const folgaY = 4;   // papel em cima e embaixo
    const rolo = 3;     // largura de cada rolo de madeira
    const sobra = 3;    // quanto o rolo passa do papel, em cima e embaixo
    const larguraPapel = letras[0].length + folgaX * 2;
    const alturaPapel = letras.length + folgaY * 2;
    const largura = larguraPapel + (rolo + 1) * 2;
    const altura = alturaPapel + sobra * 2 + 2;
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    const c = COR_PERGAMINHO;
    const pinta = (cor, x, y, l = 1, a = 1) => {
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, l, a);
    };

    // Papel, com contorno e uma faixa de sombra embaixo (o papel curva).
    const papelX = rolo + 1;
    const papelY = sobra + 1;
    pinta(c.contorno, papelX - 1, papelY - 1, larguraPapel + 2, alturaPapel + 2);
    pinta(c.papel, papelX, papelY, larguraPapel, alturaPapel);
    pinta(c.papelSombra, papelX, papelY + alturaPapel - 2, larguraPapel, 2);
    pinta(c.papelSombra, papelX, papelY, larguraPapel, 1);

    // Letras em tinta preta.
    letras.forEach((linha, y) => linha.forEach((tinta, x) => {
        if (tinta) {
            pinta(c.tinta, papelX + folgaX + x, papelY + folgaY + y);
        }
    }));

    // Carimbo vermelho no canto de baixo à direita (quadradinho com um
    // "desenho" claro dentro, como o selo do artista).
    const seloX = papelX + larguraPapel - 6;
    const seloY = papelY + alturaPapel - 7;
    pinta(c.carimbo, seloX, seloY, 4, 4);
    pinta(c.carimboClaro, seloX + 1, seloY + 1, 2, 1);
    pinta(c.carimboClaro, seloX + 1, seloY + 2, 1, 1);

    // Rolos de madeira nos dois lados, com pontas douradas.
    for (const x of [0, largura - rolo - 2]) {
        pinta(c.contorno, x, 0, rolo + 2, altura);
        pinta(c.madeira, x + 1, 2, rolo, altura - 4);
        pinta(c.madeiraClara, x + 1, 2, 1, altura - 4);
        pinta(c.ponta, x + 1, 1, rolo, 1);
        pinta(c.ponta, x + 1, altura - 2, rolo, 1);
    }

    // Ampliação inteira: 4 pixels de tela por pixel de arte (3 em telas estreitas).
    const escala = innerWidth < 500 ? 3 : 4;
    canvas.style.width = `${largura * escala}px`;
    canvas.style.height = `${altura * escala}px`;
}

// Promessa que se cumpre quando a abertura fecha (ou logo, se ela não
// for mostrada). Quem precisa esperar o jogador entrar usa .then().
const aberturaFechada = new Promise(resolver => {
    window.addEventListener("load", () => {
        const tela = document.getElementById("telaAbertura");
        let jaVista = false;
        try {
            jaVista = sessionStorage.getItem(CHAVE_ABERTURA) === "sim";
        } catch {
            // Sem sessionStorage: mostra a abertura toda vez.
        }
        if (!tela || jaVista) {
            resolver();
            return;
        }
        tela.hidden = false;
        document.body.classList.add("comAbertura");
        const hanzi = document.getElementById("hanziAbertura");
        if (hanzi) {
            desenharPergaminho(hanzi);
        }
        tela.focus();

        const fechar = () => {
            removeEventListener("keydown", aoTeclar, true);
            try {
                sessionStorage.setItem(CHAVE_ABERTURA, "sim");
            } catch {
                // Sem sessionStorage: nada a guardar.
            }
            tocarSom("inicio");
            // A tela some com um esmaecer curto e depois sai de vez.
            tela.classList.add("saindo");
            document.body.classList.remove("comAbertura");
            setTimeout(() => {
                tela.hidden = true;
                resolver();
            }, 450);
        };
        // Qualquer tecla serve (menos as de modificar, como Shift e Ctrl,
        // e Tab, que só passeia pelos botões).
        const aoTeclar = evento => {
            if (["Shift", "Control", "Alt", "Meta", "Tab"].includes(evento.key)) {
                return;
            }
            evento.preventDefault();
            fechar();
        };
        tela.addEventListener("click", fechar, { once: true });
        addEventListener("keydown", aoTeclar, true);
    });
});
