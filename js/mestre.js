// =====================================================================
// mestre.js - O Mestre (velhinho sábio, mestre de Go) e o balão de fala.
//
// Quatro partes:
//  1. O desenho do Mestre em pixel art, feito por código a partir de
//     grades de letras (cada letra é uma cor). Poses e expressões são
//     "camadas" pintadas por cima do corpo.
//  2. A classe Mestre, que anima o desenho num canvas (piscar, mexer a
//     barba, mexer a boca enquanto fala).
//  3. O balão de fala: a lógica da conversa (funções puras, testadas no
//     testes.html) e a classe BalaoDeFala, que mostra o texto na página
//     letra por letra, com os botões "Continuar" e "Pular".
//  4. As falas fixas do Mestre nas páginas (caixas ".falaMestre", usadas
//     na página de regras).
//
// Usa pincel() de js/pixelart.js e, se existir, tocarSom() de js/sons.js.
// Não sabe nada das regras do Go.
// =====================================================================

// ---------------------------------------------------------------------
// 1. Desenho
// ---------------------------------------------------------------------

// Cores do Mestre. As letras são as usadas nas grades abaixo; "." é
// transparente. Contorno e dourado são os mesmos da paleta do jogo.
const COR_MESTRE = {
    k: "#1a1020", // contorno
    p: "#e8b48a", // pele
    q: "#b87a5a", // sombra da pele
    w: "#f4f0e8", // barba, sobrancelhas e cabelo brancos
    c: "#b4b0c4", // sombra da barba
    r: "#a8302a", // túnica vermelha
    R: "#d0503a", // túnica: parte iluminada
    s: "#6e1c1c", // túnica: sombra
    y: "#ffd23f", // dourado (gola, faixa, barra, grampo)
    Y: "#b8860b", // dourado escuro
    m: "#7a2a2a", // boca
    b: "#ffffff"  // brilho dos olhos
};

// Tamanho do desenho em pixels de arte. O corpo ocupa as colunas 0 a 31;
// as colunas 32 a 39 ficam livres para o braço que aponta.
const MESTRE_LARGURA = 40;
const MESTRE_ALTURA = 39;
const LARGURA_DO_CORPO = 32;

// Metade esquerda do corpo (16 colunas por linha). A metade direita é o
// espelho desta, então o corpo sai simétrico sem precisar desenhar duas
// vezes. Mãos escondidas nas mangas, na frente do corpo.
const METADE_DO_CORPO = [
    "..............kk", //  0 coque
    ".............kww",
    "........kyyyykww", //  2 grampo dourado atravessando o coque
    ".............kwc",
    "............krrr", //  4 fita vermelha do coque
    "..........kkwwww", //  5 cabelo branco
    ".........kwwwwww",
    "........kwwwwcww",
    "........kwwppppp", //  8 testa
    "........kwpppppp",
    "........kwwwwppp", // 10 sobrancelhas
    ".......kwwpppppp", // 11 pontas das sobrancelhas caídas
    "........kppppppp", // 12 olhos (camada OLHOS)
    "........kppppppq", // 13 nariz
    "........kppwwwww", // 14 bigode
    "........kpwwwwcm", // 15 boca (camada BOCAS)
    ".......kwwwwwwww", // 16 barba
    ".....kkkkwwwwwww", // 17 ombros
    "....krrykwwwwwww", // 18 gola dourada
    "...krrrykwwwcwww",
    "..krrrrykwwwcwww",
    "..krrrrrykwwcwww",
    ".krrrrrrykwwcwww",
    ".krsrrrrrykwcwww",
    "krssrrrrrykwcwww",
    "krssrrrrrrykwcww",
    "krsrkkkkkkkkkwcw", // 26 mangas juntas na frente
    "krskRRRRRRRRykwc",
    "krskRRRRRRRRykww",
    "krskrrrrrrrrykkw", // 29 ponta da barba
    "krskssssssssyykk",
    "krsskkkkkkkkkkkk",
    "kYyyyyyyyyyyyyyy", // 32 faixa dourada
    "kYYYYYYYYYYYYYYY",
    ".krsrrrrrrrrrrry", // 34 saia da túnica
    ".krsrrrrrrrrrrry",
    ".krssrrrrrrrrrry",
    ".kyyyyyyyyyyyyyy", // 37 barra dourada
    "..kkkkkkkkkkkkkk"
];

// Camadas de pixels soltos: listas de [coluna, linha, letra da cor].
const OLHOS = {
    abertos: [
        [11, 11, "k"], [12, 11, "k"], [11, 12, "k"], [12, 12, "k"],
        [19, 11, "k"], [20, 11, "k"], [19, 12, "k"], [20, 12, "k"]
    ],
    // Piscando: só uma linha escura.
    fechados: [[11, 12, "k"], [12, 12, "k"], [19, 12, "k"], [20, 12, "k"]],
    // Feliz: olhos em "^".
    felizes: [
        [10, 12, "k"], [11, 11, "k"], [12, 12, "k"],
        [19, 12, "k"], [20, 11, "k"], [21, 12, "k"]
    ]
};

const BOCAS = {
    neutra: [],
    // Falando: boca aberta.
    aberta: [[15, 15, "k"], [16, 15, "k"], [15, 16, "m"], [16, 16, "m"]],
    // Sorriso em "U".
    sorriso: [[14, 15, "m"], [15, 15, "w"], [16, 15, "w"], [17, 15, "m"], [15, 16, "m"], [16, 16, "m"]],
    // Preocupado: cantos da boca para baixo.
    preocupada: [[14, 16, "m"], [17, 16, "m"]]
};

// Sobrancelhas levantadas no meio (cara de preocupado).
const SOBRANCELHAS_PREOCUPADAS = [[12, 9, "w"], [12, 10, "p"], [19, 9, "w"], [19, 10, "p"]];

// Barba balançando: a ponta vai um pixel para a direita.
const BARBA_MEXENDO = [
    [14, 28, "c"], [17, 28, "c"],
    [15, 29, "k"], [16, 29, "w"], [17, 29, "w"], [18, 29, "k"],
    [17, 30, "w"], [18, 30, "k"]
];

// Expressões: que olhos e que boca usar.
const EXPRESSOES = {
    neutro: { olhos: "abertos", boca: "neutra" },
    feliz: { olhos: "felizes", boca: "sorriso" },
    preocupado: { olhos: "abertos", boca: "preocupada", sobrancelhas: SOBRANCELHAS_PREOCUPADAS }
};

// Poses dos braços: linhas que substituem o lado direito do desenho, a
// partir da coluna 16. "." deixa o pixel do corpo como está.
// O corpo de baixo (linhas 28 a 31) é igual nas duas poses: sem a manga
// direita na frente, ali aparece a túnica.
const CORPO_SEM_MANGA_DIREITA = [
    "..kyrrrrrrrrrsrk........",
    "...yrrrrrrrrrsrk........",
    "..yyrrrrrrrrrsrk........",
    "rrrrrrrrrrrrssrk........"
];

const POSES = {
    // Mãos escondidas nas mangas (sem camada).
    maos: null,
    // Braço esticado para o lado, apontando com o indicador: o dedo de
    // cima da mão fica esticado e os outros ficam fechados embaixo dele.
    apontando: {
        linha: 19,
        linhas: [
            "............kkkkkkkkkkkk",
            ".............RRRRypppppk",
            ".............rrrrypqpkkk",
            ".............rrrrypqpk..",
            ".............ssssypqk...",
            "............rrrrrkkk....",
            "............rrrrsk......",
            "...kyrrrrrrrsssssk......",
            "..kyrrrrrrrrrsskk.......",
            ...CORPO_SEM_MANGA_DIREITA
        ]
    },
    // Mão levantada com o indicador para cima, como quem explica. Com a
    // palma para a frente, o indicador é o dedo do lado de dentro (perto
    // do rosto) e os outros ficam fechados ao lado dele.
    explicando: {
        linha: 9,
        linhas: [
            "...........k............",
            "..........kpk...........",
            "..........kpk...........",
            "..........kpk...........",
            "..........kpkkkk........",
            "..........kppppk........",
            "..........kpqqqk........",
            "..........kppppk........",
            "..........kqqqqk........",
            ".........kyyyyyyk.......",
            ".........kRRRRRRk.......",
            "........kRRRRRRRk.......",
            "........krRRRRRrk.......",
            "........krrrrrrrk.......",
            "........krrrrrrsk.......",
            "........krrrrrssk.......",
            "........ksrrrrssk.......",
            "...kyrrrksssssssk.......",
            "..kyrrrrkkkkkkkkk.......",
            ...CORPO_SEM_MANGA_DIREITA
        ]
    }
};

// Monta a grade do corpo inteiro (MESTRE_ALTURA linhas de
// MESTRE_LARGURA letras), espelhando a metade esquerda.
function gradeDoCorpo() {
    const sobra = ".".repeat(MESTRE_LARGURA - LARGURA_DO_CORPO);
    return METADE_DO_CORPO.map(metade => [...metade, ...[...metade].reverse(), ...sobra]);
}

// Grade final do Mestre com a pose e a expressão pedidas.
// opcoes: { pose, expressao, piscando, falando, barba }
//  - piscando: olhos fechados (vence a expressão)
//  - falando: boca aberta (vence a boca da expressão)
//  - barba: true para a ponta da barba balançada
function gradeDoMestre({ pose = "maos", expressao = "neutro", piscando = false, falando = false, barba = false } = {}) {
    const grade = gradeDoCorpo();
    const pintarPontos = pontos => {
        for (const [coluna, linha, letra] of pontos) {
            grade[linha][coluna] = letra;
        }
    };

    const camadaDaPose = POSES[pose];
    if (camadaDaPose) {
        camadaDaPose.linhas.forEach((texto, i) => {
            [...texto].forEach((letra, j) => {
                if (letra !== ".") {
                    grade[camadaDaPose.linha + i][16 + j] = letra;
                }
            });
        });
    }

    const { olhos, boca, sobrancelhas = [] } = EXPRESSOES[expressao] ?? EXPRESSOES.neutro;
    pintarPontos(sobrancelhas);
    pintarPontos(OLHOS[piscando ? "fechados" : olhos]);
    pintarPontos(BOCAS[falando ? "aberta" : boca]);
    if (barba) {
        pintarPontos(BARBA_MEXENDO);
    }
    return grade;
}

// Desenhos já prontos, guardados para não pintar pixel por pixel a cada
// quadro da animação (são poucas combinações).
const spritesDoMestre = new Map();

// Devolve o desenho do Mestre num canvas pequeno, 1 pixel por pixel de arte.
function spriteDoMestre(opcoes = {}) {
    const chave = JSON.stringify(opcoes);
    if (spritesDoMestre.has(chave)) {
        return spritesDoMestre.get(chave);
    }
    const sprite = document.createElement("canvas");
    sprite.width = MESTRE_LARGURA;
    sprite.height = MESTRE_ALTURA;
    const pintar = pincel(sprite.getContext("2d"));
    gradeDoMestre(opcoes).forEach((linha, y) => {
        linha.forEach((letra, x) => {
            if (letra !== ".") {
                pintar(x, y, 1, 1, COR_MESTRE[letra]);
            }
        });
    });
    spritesDoMestre.set(chave, sprite);
    return sprite;
}

// Desenha o Mestre num canvas da página, com "escala" pixels da página
// por pixel de arte. Como no tabuleiro, a ampliação de verdade é um
// número inteiro de pixels FÍSICOS da tela (em telas com escala de 125%,
// 4 pixels da página viram 5 físicos): assim todos os pixels do desenho
// ficam do mesmo tamanho e nítidos. "espelhar" vira o desenho (para
// apontar para a esquerda).
function desenharMestre(canvas, opcoes = {}, escala = 4, espelhar = false) {
    const escalaTela = window.devicePixelRatio || 1;
    const ampliacao = Math.max(1, Math.round(escala * escalaTela));
    const largura = MESTRE_LARGURA * ampliacao;
    const altura = MESTRE_ALTURA * ampliacao;
    if (canvas.width !== largura || canvas.height !== altura) {
        canvas.width = largura;
        canvas.height = altura;
        canvas.style.width = `${largura / escalaTela}px`;
        canvas.style.height = `${altura / escalaTela}px`;
    }
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, largura, altura);
    ctx.save();
    if (espelhar) {
        ctx.translate(largura, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(spriteDoMestre(opcoes), 0, 0, largura, altura);
    ctx.restore();
}

// ---------------------------------------------------------------------
// 2. Animação
// ---------------------------------------------------------------------

// Tempos da animação, em milissegundos.
const TEMPO_PISCADA = 140;            // olhos fechados numa piscada
const PISCADA_MINIMO = 2200;          // intervalo entre piscadas: sorteado
const PISCADA_MAXIMO = 5200;          //   entre o mínimo e o máximo
const TEMPO_BARBA = 900;              // barba balançando parado
const TEMPO_BARBA_FALANDO = 300;      // barba balançando enquanto fala
const TEMPO_BOCA = 130;               // abre e fecha a boca ao falar

// Um Mestre animado num canvas da página.
// Uso: const mestre = new Mestre(canvas, { escala: 4 });
//      mestre.mudar({ pose: "apontando", expressao: "feliz" });
//      mestre.falar(true);  // mexe a boca até falar(false)
class Mestre {
    #canvas;
    #escala;
    #espelhar;
    #pose;
    #expressao;
    #piscando = false;
    #falando = false;
    #bocaAberta = false;
    #barba = false;
    #relogios = {};

    constructor(canvas, { escala = 4, pose = "maos", expressao = "neutro", espelhar = false } = {}) {
        this.#canvas = canvas;
        this.#escala = escala;
        this.#pose = pose;
        this.#expressao = expressao;
        this.#espelhar = espelhar;
        this.#desenhar();
        this.#agendarPiscada();
        this.#agendarBarba();
    }

    // Troca pose, expressão, escala ou lado (só o que for passado).
    mudar({ pose = this.#pose, expressao = this.#expressao, escala = this.#escala, espelhar = this.#espelhar } = {}) {
        this.#pose = pose;
        this.#expressao = expressao;
        this.#escala = escala;
        this.#espelhar = espelhar;
        this.#desenhar();
    }

    // Começa (true) ou para (false) de mexer a boca e a barba.
    falar(sim) {
        if (sim === this.#falando) {
            return;
        }
        this.#falando = sim;
        clearInterval(this.#relogios.boca);
        this.#bocaAberta = false;
        if (sim) {
            this.#relogios.boca = setInterval(() => {
                this.#bocaAberta = !this.#bocaAberta;
                this.#desenhar();
            }, TEMPO_BOCA);
        }
        this.#agendarBarba();
        this.#desenhar();
    }

    // Para todas as animações (quando o Mestre sai da tela).
    parar() {
        clearTimeout(this.#relogios.piscada);
        clearInterval(this.#relogios.boca);
        clearInterval(this.#relogios.barba);
        this.#relogios = {};
    }

    // Volta a animar depois de parar().
    continuar() {
        this.parar();
        this.#agendarPiscada();
        this.#agendarBarba();
        if (this.#falando) {
            this.#falando = false;
            this.falar(true);
        }
    }

    #desenhar() {
        desenharMestre(this.#canvas, {
            pose: this.#pose,
            expressao: this.#expressao,
            piscando: this.#piscando,
            falando: this.#bocaAberta,
            barba: this.#barba
        }, this.#escala, this.#espelhar);
    }

    // Pisca de vez em quando, num intervalo sorteado (parece mais vivo).
    #agendarPiscada() {
        const espera = PISCADA_MINIMO + Math.random() * (PISCADA_MAXIMO - PISCADA_MINIMO);
        this.#relogios.piscada = setTimeout(() => {
            this.#piscando = true;
            this.#desenhar();
            this.#relogios.piscada = setTimeout(() => {
                this.#piscando = false;
                this.#desenhar();
                this.#agendarPiscada();
            }, TEMPO_PISCADA);
        }, espera);
    }

    // A barba balança devagar parado e mais rápido enquanto ele fala.
    #agendarBarba() {
        clearInterval(this.#relogios.barba);
        this.#relogios.barba = setInterval(() => {
            this.#barba = !this.#barba;
            this.#desenhar();
        }, this.#falando ? TEMPO_BARBA_FALANDO : TEMPO_BARBA);
    }
}

// ---------------------------------------------------------------------
// 3. Balão de fala
// ---------------------------------------------------------------------

// Lógica da conversa, sem página: um objeto com as falas, qual fala está
// aparecendo e quantas letras dela já apareceram. Cada fala pode ser um
// texto ou { texto, pose, expressao } (como o Mestre fica nessa fala).
function criarConversa(falas) {
    return {
        falas: falas.map(fala => typeof fala === "string" ? { texto: fala } : fala),
        indice: 0,
        letras: 0,
        terminou: falas.length === 0
    };
}

// A fala que está aparecendo agora (undefined se a conversa acabou).
const falaAtual = conversa => conversa.terminou ? undefined : conversa.falas[conversa.indice];

// Pedaço da fala atual que já apareceu.
const textoVisivel = conversa => falaAtual(conversa)?.texto.slice(0, conversa.letras) ?? "";

// A fala atual já apareceu inteira?
const falaCompleta = conversa => conversa.letras >= (falaAtual(conversa)?.texto.length ?? 0);

// É a última fala da conversa?
const ehUltimaFala = conversa => conversa.indice === conversa.falas.length - 1;

// Mostra mais uma letra da fala atual. Devolve a letra (ou "" se a fala
// já estava completa).
function escreverLetra(conversa) {
    if (conversa.terminou || falaCompleta(conversa)) {
        return "";
    }
    conversa.letras++;
    return falaAtual(conversa).texto[conversa.letras - 1];
}

// Botão "Continuar": se a fala ainda está aparecendo, mostra ela inteira
// de uma vez; se já está inteira, passa para a próxima; depois da última,
// a conversa termina.
function continuarConversa(conversa) {
    if (conversa.terminou) {
        return conversa;
    }
    if (!falaCompleta(conversa)) {
        conversa.letras = falaAtual(conversa).texto.length;
    } else if (ehUltimaFala(conversa)) {
        conversa.terminou = true;
    } else {
        conversa.indice++;
        conversa.letras = 0;
    }
    return conversa;
}

// Botão "Pular": termina a conversa na hora.
function pularConversa(conversa) {
    conversa.terminou = true;
    return conversa;
}

// Tempo entre uma letra e a próxima (milissegundos).
const TEMPO_LETRA = 32;

// Balão de fala na página, ligado a um Mestre (opcional).
// "elemento" é a caixa onde o balão é montado (texto e botões são criados
// aqui). Teclado, com o balão aberto: Enter ou espaço = Continuar,
// Esc = Pular.
// Uso: const balao = new BalaoDeFala(caixa, { mestre, aoTerminar });
//      balao.abrir(["Olá!", { texto: "Vamos jogar?", expressao: "feliz" }]);
class BalaoDeFala {
    #elemento;
    #mestre;
    #aoTerminar;
    #conversa = criarConversa([]);
    #relogio = null;
    #partes;

    constructor(elemento, { mestre = null, aoTerminar = () => {} } = {}) {
        this.#elemento = elemento;
        this.#mestre = mestre;
        this.#aoTerminar = aoTerminar;
        elemento.classList.add("balao", "caixaPixel");
        // O texto que ainda não apareceu fica invisível no lugar dele:
        // assim o balão já nasce do tamanho certo e nada pula na tela.
        elemento.innerHTML = `
            <p class="textoBalao" aria-live="polite"><span class="jaApareceu"></span><span class="aindaNao"></span></p>
            <div class="botoesBalao">
                <button type="button" class="botaoPular">Pular</button>
                <button type="button" class="botaoContinuar botaoDourado">Continuar</button>
            </div>`;
        this.#partes = {
            jaApareceu: elemento.querySelector(".jaApareceu"),
            aindaNao: elemento.querySelector(".aindaNao"),
            continuar: elemento.querySelector(".botaoContinuar"),
            pular: elemento.querySelector(".botaoPular")
        };
        this.#partes.continuar.addEventListener("click", () => this.continuar());
        this.#partes.pular.addEventListener("click", () => this.pular());
        document.addEventListener("keydown", evento => this.#aoTeclar(evento));
        elemento.hidden = true;
    }

    // O balão está na tela?
    get aberto() {
        return !this.#elemento.hidden;
    }

    // Abre o balão e começa a primeira fala.
    abrir(falas) {
        this.#conversa = criarConversa(falas);
        this.#elemento.hidden = false;
        this.#comecarFala();
    }

    continuar() {
        continuarConversa(this.#conversa);
        if (this.#conversa.terminou) {
            this.#fechar();
        } else if (this.#conversa.letras === 0) {
            this.#comecarFala(); // passou para a próxima fala
        } else {
            this.#terminarFala(); // completou a fala de uma vez
        }
    }

    pular() {
        pularConversa(this.#conversa);
        this.#fechar();
    }

    // Começa a escrever a fala atual, letra por letra.
    #comecarFala() {
        const { pose, expressao } = falaAtual(this.#conversa);
        this.#mestre?.mudar({ pose: pose ?? "maos", expressao: expressao ?? "neutro" });
        this.#mestre?.falar(true);
        this.#partes.continuar.textContent = "Continuar";
        this.#mostrarTexto();
        clearInterval(this.#relogio);
        this.#relogio = setInterval(() => {
            const letra = escreverLetra(this.#conversa);
            // Um "blip" a cada duas letras (sem som nos espaços).
            if (letra.trim() !== "" && this.#conversa.letras % 2 === 1) {
                globalThis.tocarSom?.("letra");
            }
            this.#mostrarTexto();
            if (falaCompleta(this.#conversa)) {
                this.#terminarFala();
            }
        }, TEMPO_LETRA);
    }

    // A fala apareceu inteira: para de escrever e de mexer a boca.
    #terminarFala() {
        clearInterval(this.#relogio);
        this.#mostrarTexto();
        this.#mestre?.falar(false);
        this.#partes.continuar.textContent = ehUltimaFala(this.#conversa) ? "Fechar" : "Continuar";
    }

    #mostrarTexto() {
        const texto = falaAtual(this.#conversa)?.texto ?? "";
        this.#partes.jaApareceu.textContent = textoVisivel(this.#conversa);
        this.#partes.aindaNao.textContent = texto.slice(this.#conversa.letras);
    }

    #fechar() {
        clearInterval(this.#relogio);
        this.#mestre?.falar(false);
        this.#elemento.hidden = true;
        this.#aoTerminar();
    }

    // Enter/espaço continuam e Esc pula. Se o foco estiver num botão ou
    // campo, Enter e espaço ficam com ele (senão apertariam duas coisas).
    #aoTeclar(evento) {
        if (!this.aberto) {
            return;
        }
        if (evento.key === "Escape") {
            evento.preventDefault();
            this.pular();
            return;
        }
        const focoEmControle = evento.target.closest?.("button, a, input, select, textarea");
        if ((evento.key === "Enter" || evento.key === " ") && !focoEmControle) {
            evento.preventDefault();
            this.continuar();
        }
    }
}

// ---------------------------------------------------------------------
// 4. Falas fixas do Mestre nas páginas
// ---------------------------------------------------------------------

// Toda caixa <div class="falaMestre"> da página ganha um Mestre animado
// ao lado de um balão com o texto que já está nela. Pose e expressão vêm
// dos atributos data-pose e data-expressao. Exemplo:
//   <div class="falaMestre" data-pose="apontando" data-expressao="feliz">
//       <p>Texto do Mestre.</p>
//   </div>
function prepararFalasDoMestre(raiz = document) {
    for (const caixa of raiz.querySelectorAll(".falaMestre")) {
        const canvas = document.createElement("canvas");
        canvas.className = "mestre";
        canvas.setAttribute("aria-hidden", "true");
        caixa.prepend(canvas);
        caixa.querySelector("p")?.classList.add("balao", "caixaPixel");
        const { pose = "maos", expressao = "neutro" } = caixa.dataset;
        new Mestre(canvas, { escala: 3, pose, expressao });
    }
}

window.addEventListener("load", () => prepararFalasDoMestre());
