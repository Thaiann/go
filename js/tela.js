// =====================================================================
// tela.js - Desenho do tabuleiro, cliques do mouse e toques na tela.
// Usa as funções de regras.js, pixelart.js e sons.js, que precisam ser carregados antes,
// e as de salvar.js (salvar a partida) e revisao.js (revisão de lances),
// carregados logo depois.
//
// Visual pixel art: o tabuleiro é desenhado pequeno, num canvas
// escondido ("arte"), onde cada pixel é um "pixel de arte". Depois esse
// desenho é ampliado no canvas da página por um número inteiro (2x, 3x...),
// sem suavizar, para os pixels ficarem quadrados e nítidos.
// =====================================================================

// Largura da moldura de madeira em volta do tabuleiro, em pixels de arte.
const MOLDURA = 6;

// Canvas escondido onde o desenho é feito em pixels de arte.
const arte = document.createElement("canvas");
const contextoArte = arte.getContext("2d");

// Pinta um retângulo no desenho em pixels de arte
// (pintar(x, y, largura, altura, cor); "pincel" fica em pixelart.js).
const pintar = pincel(contextoArte);

// Distância entre duas linhas em pixels de arte, lado do desenho em
// pixels de arte e quantas vezes ele é ampliado na tela. Os três são
// calculados em ajustarTamanho, junto com o tamanho de tabuleiro para o
// qual foram calculados.
let CASA = 16;
let LADO_ARTE = 0;
let AMPLIACAO = 1;
let TAMANHO_DESENHADO = 0;

// Limites do lado do tabuleiro na página, em pixels.
const LADO_MINIMO = 280;
const LADO_MAXIMO = 900;

// Folga embaixo da página, em pixels, para nada encostar na borda.
const FOLGA = 12;

// Casas possíveis (menor e maior), em pixels de arte, para cada tamanho
// de tabuleiro. ajustarTamanho escolhe a que melhor preenche a janela.
function casasPossiveis(tamanho) {
    if (tamanho <= 9) {
        return [12, 20];
    }
    return tamanho <= 13 ? [10, 16] : [8, 12];
}

// O jogo atual (criado em iniciar()).
let jogo = null;

// Ponto do tabuleiro sob o mouse ({ linha, coluna }), ou null.
// No toque, é o ponto tocado que espera confirmação (pedra fantasma).
let pontoMouse = null;

// Toque (celular e tablet). Quando a casa fica pequena para o dedo na
// tela (menos de CASA_MINIMA_PARA_O_DEDO pixels da página entre dois
// cruzamentos), o 1º toque só mostra a pedra fantasma e o 2º toque no
// MESMO ponto joga. Com casa grande o toque joga direto. Assim vale o
// tamanho real na tela, não o do tabuleiro: no celular em pé o 9x9 joga
// direto e o 13x13/19x19 pedem confirmação; num tablet, nem o 19x19 pede.
// tipoDoUltimoToque guarda o pointerType do último pointerdown ("mouse",
// "touch" ou "pen"), porque nem todo navegador o põe no evento click.
let tipoDoUltimoToque = "mouse";
let pontoTocado = null;

// A ponta do dedo cobre uns 40-50 px; abaixo de 30 px entre cruzamentos,
// um toque um pouco torto já cai no ponto vizinho.
const CASA_MINIMA_PARA_O_DEDO = 30;

// Pergunta "quer mesmo desistir?" aberta na página ({ jogo, cor, lances }),
// ou null. Veja aoDesistir.
let pedidoDeDesistencia = null;

// Elementos da página que vamos usar (preenchidos em iniciar()).
let canvas = null;
let contexto = null;
let textoVez = null;
let textoPlacar = null;
let textoMensagem = null;
let textoResultado = null;
let botaoPassar = null;
let botaoDesistir = null;
let botaoDesfazer = null;
let botaoPretoConcorda = null;
let botaoBrancoConcorda = null;
let botaoContinuar = null;
let telaNovoJogo = null;
let areaJogo = null;
let botaoCancelarNovoJogo = null;

// Converte linha ou coluna do tabuleiro para a posição em pixels de arte.
// A primeira linha fica a uma casa de distância da borda da madeira.
function posicaoEmPixels(indice) {
    return MOLDURA + CASA * (indice + 1);
}

// Raio das pedras em pixels de arte (as pedras vizinhas não se encostam).
function raioDaPedra() {
    return Math.floor(CASA * 0.46);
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
    jogo.tabuleiro.forEach((linhaDoTabuleiro, linha) => {
        linhaDoTabuleiro.forEach((cor, coluna) => {
            if (cor === VAZIO) {
                return;
            }
            const morta = jogo.mortas[chaveDe(linha, coluna)] === true;
            desenharPedra(linha, coluna, cor, morta);
            if (morta) {
                desenharX(linha, coluna);
            }
        });
    });

    // Na contagem (e depois dela), mostra o território de cada um.
    if (jogo.fim && jogo.motivoFim === "passes") {
        desenharTerritorio(pontosParaMostrar().donos);
    }

    // Marca a última jogada com um quadradinho amarelo no centro da pedra.
    if (jogo.ultimaJogada !== null) {
        const x = posicaoEmPixels(jogo.ultimaJogada.coluna);
        const y = posicaoEmPixels(jogo.ultimaJogada.linha);
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, COR.destaque);
    }

    // Região e ponto da dica, ou o ponto do comentário na revisão
    // (marcasDoMestre fica em js/dica.js).
    desenharMarcasDoMestre(marcasDoMestre());

    desenharPontoMouse();

    // Amplia o desenho na página, sem suavizar (pixels nítidos).
    contexto.imageSmoothingEnabled = false;
    contexto.drawImage(arte, 0, 0, LADO_ARTE * AMPLIACAO, LADO_ARTE * AMPLIACAO);
}

// Linhas do tabuleiro (1 pixel de arte) e pontos de estrela (3x3).
function desenharLinhas() {
    const inicio = posicaoEmPixels(0);
    const comprimento = CASA * (jogo.tamanho - 1) + 1;
    for (let i = 0; i < jogo.tamanho; i++) {
        const p = posicaoEmPixels(i);
        pintar(inicio, p, comprimento, 1, COR.linhas);
        pintar(p, inicio, 1, comprimento, COR.linhas);
    }
    for (const [linha, coluna] of pontosDeEstrela(jogo.tamanho)) {
        pintar(posicaoEmPixels(coluna) - 1, posicaoEmPixels(linha) - 1, 3, 3, COR.linhas);
    }
}

// Desenha uma pedra preta ou branca no cruzamento indicado.
function desenharPedra(linha, coluna, cor, quadriculada) {
    const raio = raioDaPedra();
    contextoArte.drawImage(spriteDaPedra(cor === PRETO, raio, quadriculada), posicaoEmPixels(coluna) - raio, posicaoEmPixels(linha) - raio);
}

// Desenha um X vermelho (2 pixels de grossura) em cima de uma pedra
// marcada como morta.
function desenharX(linha, coluna) {
    const x = posicaoEmPixels(coluna);
    const y = posicaoEmPixels(linha);
    const meio = raioDaPedra() - 2;
    for (let i = -meio; i <= meio; i++) {
        pintar(x + i, y + i, 2, 1, COR.erro);
        pintar(x + i, y - i, 2, 1, COR.erro);
    }
}

// Desenha um quadradinho da cor do dono em cada ponto de território.
function desenharTerritorio(donos) {
    const meio = Math.floor(CASA * 0.15);
    const lado = meio * 2 + 1;
    donos.forEach((linhaDonos, linha) => {
        linhaDonos.forEach((dono, coluna) => {
            if (dono === VAZIO) {
                return;
            }
            const x = posicaoEmPixels(coluna) - meio;
            const y = posicaoEmPixels(linha) - meio;
            pintar(x - 1, y - 1, lado + 2, lado + 2, COR.contorno);
            pintar(x, y, lado, lado, dono === PRETO ? COR.pedraPreta : COR.pedraBranca);
        });
    });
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
    const { linha, coluna } = pontoMouse;
    const cor = jogo.tabuleiro[linha][coluna];

    if (!jogo.fim && cor === VAZIO) {
        desenharPedra(linha, coluna, jogo.vez, true);
        return;
    }
    if (emContagem(jogo) && cor !== VAZIO) {
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        const r = raioDaPedra() + 1;
        // Quatro cantoneiras em "L" nos cantos de um quadrado em volta da pedra.
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const cx = x + sx * r;
            const cy = y + sy * r;
            pintar(Math.min(cx, cx - sx * 2), cy, 3, 1, COR.destaque);
            pintar(cx, Math.min(cy, cy - sy * 2), 1, 3, COR.destaque);
        }
    }
}

// Marcas do Mestre (dica, comentários da revisão e lições, veja
// js/dica.js e js/telalicoes.js): cantoneiras douradas nos cantos da
// região e um quadrado dourado em volta do ponto. Na dica, o ponto vazio
// ganha também a pedra "fantasma" da cor de quem joga. Nas lições,
// "liberdades" são pontinhos verdes nos pontos indicados.
function desenharMarcasDoMestre({ regiao, ponto, cor, liberdades = [] }) {
    for (const [linha, coluna] of liberdades) {
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        pintar(x - 2, y - 2, 5, 5, COR.contorno);
        pintar(x - 1, y - 1, 3, 3, COR.liberdade);
    }

    // Barras douradas com contorno escuro: primeiro todos os contornos,
    // depois o dourado, para um contorno não cobrir o dourado do outro.
    const barras = [];
    const meia = Math.floor(CASA / 2);

    if (regiao) {
        const x1 = posicaoEmPixels(regiao.colunaMin) - meia;
        const x2 = posicaoEmPixels(regiao.colunaMax) + meia;
        const y1 = posicaoEmPixels(regiao.linhaMin) - meia;
        const y2 = posicaoEmPixels(regiao.linhaMax) + meia;
        const braco = Math.max(5, Math.floor(CASA * 0.7));
        barras.push(
            [x1, y1, braco, 2], [x1, y1, 2, braco],                                 // cima, esquerda
            [x2 - braco + 1, y1, braco, 2], [x2 - 1, y1, 2, braco],                 // cima, direita
            [x1, y2 - 1, braco, 2], [x1, y2 - braco + 1, 2, braco],                 // baixo, esquerda
            [x2 - braco + 1, y2 - 1, braco, 2], [x2 - 1, y2 - braco + 1, 2, braco]  // baixo, direita
        );
    }

    if (ponto) {
        const [linha, coluna] = ponto;
        if (cor !== VAZIO && jogo.tabuleiro[linha][coluna] === VAZIO) {
            desenharPedra(linha, coluna, cor, true);
        }
        const r = raioDaPedra() + 2;
        const x = posicaoEmPixels(coluna);
        const y = posicaoEmPixels(linha);
        const lado = 2 * r + 1;
        barras.push(
            [x - r, y - r, lado, 2], [x - r, y + r - 1, lado, 2],
            [x - r, y - r, 2, lado], [x + r - 1, y - r, 2, lado]
        );
    }

    for (const [x, y, largura, altura] of barras) {
        pintar(x - 1, y - 1, largura + 2, altura + 2, COR.contorno);
    }
    for (const [x, y, largura, altura] of barras) {
        pintar(x, y, largura, altura, COR.destaque);
    }
}

// Converte a posição do mouse (evento) no ponto do tabuleiro mais perto.
// Devolve { linha, coluna }, ou null se estiver fora do tabuleiro.
function pontoDoEvento(evento) {
    // O canvas aparece na tela com outro tamanho que o desenho em pixels
    // de arte, então convertemos a posição para a escala do desenho.
    const retangulo = canvas.getBoundingClientRect();
    const escala = LADO_ARTE / retangulo.width;
    const x = (evento.clientX - retangulo.left) * escala;
    const y = (evento.clientY - retangulo.top) * escala;

    const coluna = Math.round((x - MOLDURA) / CASA) - 1;
    const linha = Math.round((y - MOLDURA) / CASA) - 1;
    return dentroDoTabuleiro(jogo, linha, coluna) ? { linha, coluna } : null;
}

// Mouse se mexendo sobre o tabuleiro: redesenha só se mudou de ponto.
function aoMoverMouse(evento) {
    // Só o mouse de verdade mostra a pedra fantasma ao passar por cima;
    // no toque ela aparece pelo 1º toque (veja precisaConfirmarToque).
    if (evento.pointerType !== "mouse") {
        return;
    }
    const novo = pontoDoEvento(evento);
    const mudou = novo === null || pontoMouse === null
        ? novo !== pontoMouse
        : novo.linha !== pontoMouse.linha || novo.coluna !== pontoMouse.coluna;
    if (mudou) {
        pontoMouse = novo;
        desenhar();
    }
}

// Mouse saiu do tabuleiro: tira o destaque.
function aoSairMouse(evento) {
    // O dedo saindo da tela não apaga a pedra fantasma que espera o 2º toque.
    if (evento.pointerType !== "mouse") {
        return;
    }
    if (pontoMouse !== null) {
        pontoMouse = null;
        desenhar();
    }
}

// Pontos a mostrar: o resultado final, se a contagem já foi confirmada,
// ou a conta de agora, enquanto os grupos mortos ainda estão sendo marcados.
function pontosParaMostrar() {
    return jogo.contagemConfirmada ? jogo.resultado : calcularPontos(jogo);
}

// Texto do placar de pontos, por exemplo "Preto 45 x 36,5 Branco".
function textoDosPontos(pontos) {
    return `Preto ${formatarPontos(pontos.total[PRETO])} x ${formatarPontos(pontos.total[BRANCO])} Branco`;
}

// Mostra uma mensagem embaixo do tabuleiro. "classe" é "info" para
// avisos (azul) e "" para erros e motivos de jogada proibida.
function mostrarMensagem(texto, classe = "") {
    textoMensagem.textContent = texto;
    textoMensagem.className = classe;
}

// Mostra o resultado de uma ação: o motivo (erro), se ela não pôde ser
// feita, ou o aviso "seDeuCerto" (azul).
function mostrarResultadoDaAcao(motivo, seDeuCerto) {
    if (motivo !== "") {
        mostrarMensagem(motivo);
    } else {
        mostrarMensagem(seDeuCerto, "info");
    }
}

// Redesenha o tabuleiro e atualiza os textos depois de uma ação.
function atualizarTudo() {
    desenhar();
    mostrarVez();
}

// Atualiza os textos e os botões e, se os textos mudaram de altura,
// encaixa o tabuleiro de novo no espaço que sobrou.
function mostrarVez() {
    // Qualquer mudança na partida cancela o toque que esperava confirmação.
    if (pontoTocado !== null) {
        pontoTocado = pontoMouse = null;
    }
    atualizarTextos();
    reencaixarTabuleiro();
}

// Atualiza o texto que diz de quem é a vez (ou a contagem e o resultado,
// no fim), o placar de capturas e os botões.
function atualizarTextos() {
    // Na revisão de lances, os textos e botões são outros (revisao.js),
    // e a posição revisada não é salva por cima da partida.
    mostrarPlacar();
    // Personagens dos jogadores ao lado do tabuleiro (js/jogadores.js).
    atualizarJogadoresNaPartida();
    if (revisao !== null) {
        mostrarBarraRevisao();
        return;
    }
    // Nas lições, os textos e botões são os da barra da lição
    // (js/telalicoes.js), e a lição não é salva por cima da partida.
    if (licao !== null) {
        mostrarBarraLicao();
        return;
    }

    // Toda mudança na partida passa por aqui, então é a hora de salvar
    // (salvarPartida fica em js/salvar.js). A partida contra o Mestre não
    // é salva (a partida salva de antes continua guardada); nela, é a
    // hora de ver se o Mestre precisa jogar.
    if (partidaDoMestre === null) {
        salvarPartida();
    } else {
        acompanharPartidaDoMestre();
    }

    // Os botões da contagem só aparecem durante a contagem.
    const contando = emContagem(jogo);
    botaoPretoConcorda.hidden = !contando;
    botaoBrancoConcorda.hidden = !contando;
    botaoContinuar.hidden = !contando;
    // Contra o Mestre, ele concorda junto com o Preto, e o jogador não
    // joga nem passa enquanto o Mestre pensa.
    const vezDoMestre = partidaDoMestre !== null && jogo.vez === partidaDoMestre.cor;
    if (partidaDoMestre !== null) {
        botaoBrancoConcorda.hidden = true;
    }
    botaoDesfazer.disabled = !podeDesfazer(jogo);
    botaoPassar.disabled = jogo.fim || vezDoMestre;
    botaoDesistir.disabled = jogo.fim;
    // Botão "Dica" (js/dica.js): apaga a dica se a posição mudou.
    atualizarBotaoDica();

    // Pergunta de desistir aberta: os botões da jogada dão lugar ao "Sim"
    // e ao "Não". Um pedido que não vale mais (a partida mudou) é apagado.
    const desistindo = desistenciaPendente();
    if (!desistindo) {
        pedidoDeDesistencia = null;
    }
    for (const id of ["botaoDesfazer", "botaoDica", "botaoPassar", "botaoDesistir"]) {
        elemento(id).hidden = desistindo;
    }
    elemento("botaoConfirmarDesistir").hidden = !desistindo;
    elemento("botaoCancelarDesistir").hidden = !desistindo;

    // Contra o Mestre, o botão "Novo jogo" vira "Voltar às lições" (lá dá
    // para jogar contra ele de novo, em qualquer nível).
    const nomeDoBotao = partidaDoMestre !== null ? "Voltar às lições" : "Novo jogo";
    elemento("botaoNovoJogo").textContent = nomeDoBotao;
    const jogarDeNovo = `Clique em ${nomeDoBotao} para jogar de novo.`;
    // Nomes dos jogadores (js/jogadores.js); contra o Mestre, as cores.
    const nomes = jogadoresDaPartida();

    if (jogo.motivoFim === "desistencia") {
        textoVez.textContent = "Fim de jogo";
        textoResultado.textContent = `${quemJoga(nomes, outraCor(jogo.vencedor))} desistiu. ${quemJoga(nomes, jogo.vencedor)} venceu! ${jogarDeNovo}`;
        return;
    }

    if (jogo.fim) {
        const pontos = pontosParaMostrar();
        if (jogo.contagemConfirmada) {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = `${textoDosPontos(pontos)}. ${quemJoga(nomes, pontos.vencedor)} venceu por ${formatarPontos(pontos.diferenca)} pontos! ${jogarDeNovo}`;
        } else {
            textoVez.textContent = "Contagem de pontos";
            textoResultado.textContent = "Marquem só as pedras presas na área do outro, sem saída (clique de novo desmarca). Os dois precisam concordar; se não, cliquem em Continuar jogando. " +
                `Pontos agora: ${textoDosPontos(pontos)} (o branco tem ${formatarPontos(KOMI)} de komi). ${textoDoAcordo()}`;
            // Quem já concordou fica com o botão desligado.
            botaoPretoConcorda.disabled = jogo.acordo[PRETO];
            botaoBrancoConcorda.disabled = jogo.acordo[BRANCO];
        }
        return;
    }

    textoVez.textContent = textoDaVezDe(nomes, jogo.vez);
    if (desistindo) {
        textoResultado.textContent = `${nomeDoJogador(nomes, jogo.vez)}, quer mesmo desistir? A partida acaba e ${quemJoga(nomes, outraCor(jogo.vez))} vence.`;
        return;
    }
    // Se todas as jogadas seriam suicídio (ou ko), avisa que o jeito é passar.
    textoResultado.textContent = temJogadaPermitida(jogo)
        ? ""
        : `${quemJoga(nomes, jogo.vez)} não tem nenhuma jogada permitida (todas seriam suicídio ou ko). Clique em Passar a vez.`;
}

// Mostra o placar de pedras capturadas por cada jogador.
function mostrarPlacar() {
    textoPlacar.textContent = `Capturas: Preto ${jogo.capturas[PRETO]} x ${jogo.capturas[BRANCO]} Branco`;
}

// Texto que diz quem já concordou com a contagem.
function textoDoAcordo() {
    const situacao = cor => jogo.acordo[cor] ? "concordou" : "aguardando";
    return `Preto: ${situacao(PRETO)}. Branco: ${situacao(BRANCO)}.`;
}

// Faz uma ação da partida e toca o som dela: compara o jogo antes e
// depois (somDaAcao fica em js/sons.js). "acao" devolve "" quando deu
// certo, ou o motivo de não poder. Devolve o mesmo que a ação.
// Os personagens dos jogadores reagem junto (js/jogadores.js).
function comSom(acao) {
    const antes = resumoParaSom(jogo);
    const antesPersonagens = resumoParaPersonagens(jogo);
    const motivo = acao();
    tocarSom(somDaAcao(antes, resumoParaSom(jogo), motivo));
    reagirPersonagens(antesPersonagens, resumoParaPersonagens(jogo));
    return motivo;
}

// Botões "Preto concorda" e "Branco concorda".
// Contra o Mestre, ele concorda junto (o jogador marca as pedras mortas).
function aoConcordar(cor) {
    mostrarMensagem(comSom(() => {
        const motivo = concordar(jogo, cor);
        return motivo === "" && partidaDoMestre !== null ? concordar(jogo, partidaDoMestre.cor) : motivo;
    }));
    atualizarTudo();
}

// Botão "Desfazer": volta a última jogada ou passe. Contra o Mestre,
// volta também o lance dele, para ser a vez do jogador de novo.
function aoDesfazer() {
    mostrarResultadoDaAcao(comSom(() => {
        const motivo = desfazer(jogo);
        if (motivo === "" && partidaDoMestre !== null && jogo.vez === partidaDoMestre.cor && podeDesfazer(jogo)) {
            desfazer(jogo);
        }
        return motivo;
    }), "Jogada desfeita.");
    atualizarTudo();
}

// Botão "Continuar jogando": apaga as marcações e volta à partida.
function aoContinuar() {
    mostrarResultadoDaAcao(comSom(() => continuarJogando(jogo)), "Partida retomada para resolver a dúvida no tabuleiro.");
    atualizarTudo();
}

// Botão "Passar a vez".
function aoPassar() {
    const quemPassou = jogo.vez;
    mostrarResultadoDaAcao(comSom(() => passar(jogo)), `${quemJoga(jogadoresDaPartida(), quemPassou)} passou a vez.`);
    atualizarTudo();
}

// Botão "Desistir": quem desiste é o jogador da vez. Para não desistir
// sem querer, a pergunta aparece na própria página, como na contagem:
// os botões da jogada dão lugar a "Sim, desistir" e "Não, continuar
// jogando". O pedido vale só para a mesma partida, a mesma vez e o mesmo
// número de lances; se algo mudar (desfazer, novo jogo...), ele some.
function aoDesistir() {
    pedidoDeDesistencia = { jogo, cor: jogo.vez, lances: jogo.lances.length };
    mostrarMensagem("");
    atualizarTudo();
}

// O pedido de desistência ainda vale para a partida como ela está agora?
function desistenciaPendente() {
    const pedido = pedidoDeDesistencia;
    return pedido !== null && pedido.jogo === jogo && pedido.cor === jogo.vez
        && pedido.lances === jogo.lances.length && !jogo.fim;
}

// "Sim, desistir": encerra a partida dando a vitória ao outro.
function aoConfirmarDesistencia() {
    if (!desistenciaPendente()) {
        return;
    }
    const { cor } = pedidoDeDesistencia;
    pedidoDeDesistencia = null;
    mostrarMensagem(comSom(() => desistir(jogo, cor)));
    atualizarTudo();
}

// "Não, continuar jogando": a partida segue como estava.
function aoCancelarDesistencia() {
    pedidoDeDesistencia = null;
    atualizarTudo();
}

// Trata o clique no tabuleiro: acha o cruzamento mais perto e tenta jogar.
function aoClicar(evento) {
    // Na revisão de lances o tabuleiro é só para olhar (veja revisao.js),
    // e enquanto a pergunta de desistir está aberta, ele espera a resposta.
    if (revisao !== null || desistenciaPendente()) {
        return;
    }

    // Clique fora da área do tabuleiro: ignora.
    const ponto = pontoDoEvento(evento);
    if (ponto === null) {
        return;
    }

    // Nas lições e na partida contra o Mestre, quem cuida do clique é
    // js/telalicoes.js.
    const { linha, coluna } = ponto;
    if (precisaConfirmarToque(ponto)) {
        pontoTocado = pontoMouse = ponto;
        mostrarMensagem("Toque de novo no mesmo ponto para jogar.", "info");
        desenhar();
        return;
    }
    // Tocou para jogar: a pedra fantasma do toque some.
    pontoTocado = null;
    if (tipoDoUltimoToque !== "mouse") {
        pontoMouse = null;
    }
    if (licao !== null) {
        aoClicarNaLicao(linha, coluna);
        return;
    }
    if (partidaDoMestre !== null && !emContagem(jogo)) {
        jogarContraOMestre(linha, coluna);
        return;
    }

    // Na contagem, o clique marca ou desmarca grupos mortos.
    // No resto do tempo, o clique é uma jogada.
    const motivo = comSom(() => emContagem(jogo)
        ? marcarGrupoMorto(jogo, linha, coluna)
        : jogar(jogo, linha, coluna));
    mostrarMensagem(motivo);
    atualizarTudo();
}

// Distância entre dois cruzamentos, em pixels da página, do jeito que o
// tabuleiro aparece agora na tela.
function casaNaTela() {
    return canvas.getBoundingClientRect().width / LADO_ARTE * CASA;
}

// No toque, com a casa pequena para o dedo, um ponto vazio só recebe a
// pedra no 2º toque seguido nele (o 1º mostra a pedra fantasma).
// Na contagem (marcar grupos mortos) e com o mouse, joga direto.
function precisaConfirmarToque({ linha, coluna }) {
    if (tipoDoUltimoToque === "mouse" || casaNaTela() >= CASA_MINIMA_PARA_O_DEDO
        || jogo.fim || jogo.tabuleiro[linha][coluna] !== VAZIO) {
        return false;
    }
    return pontoTocado?.linha !== linha || pontoTocado?.coluna !== coluna;
}

// Atalho para pegar um elemento da página pelo id.
function elemento(id) {
    return document.getElementById(id);
}

// Prepara a página quando ela termina de carregar.
function iniciar() {
    canvas = elemento("tabuleiro");
    contexto = canvas.getContext("2d");
    textoVez = elemento("vez");
    textoPlacar = elemento("placar");
    textoMensagem = elemento("mensagem");
    textoResultado = elemento("resultado");
    botaoPassar = elemento("botaoPassar");
    botaoDesistir = elemento("botaoDesistir");
    botaoDesfazer = elemento("botaoDesfazer");
    botaoPretoConcorda = elemento("botaoPretoConcorda");
    botaoBrancoConcorda = elemento("botaoBrancoConcorda");
    botaoContinuar = elemento("botaoContinuar");

    botaoPassar.addEventListener("click", aoPassar);
    botaoDesistir.addEventListener("click", aoDesistir);
    botaoDesfazer.addEventListener("click", aoDesfazer);
    botaoPretoConcorda.addEventListener("click", () => aoConcordar(PRETO));
    botaoBrancoConcorda.addEventListener("click", () => aoConcordar(BRANCO));
    botaoContinuar.addEventListener("click", aoContinuar);
    elemento("botaoConfirmarDesistir").addEventListener("click", aoConfirmarDesistencia);
    elemento("botaoCancelarDesistir").addEventListener("click", aoCancelarDesistencia);

    canvas.addEventListener("pointerdown", evento => { tipoDoUltimoToque = evento.pointerType; });
    canvas.addEventListener("click", aoClicar);
    canvas.addEventListener("pointermove", aoMoverMouse);
    canvas.addEventListener("pointerleave", aoSairMouse);

    // Tela "Novo jogo".
    telaNovoJogo = elemento("telaNovoJogo");
    areaJogo = elemento("areaJogo");
    botaoCancelarNovoJogo = elemento("botaoCancelarNovoJogo");
    telaNovoJogo.querySelectorAll("button[data-tamanho]").forEach(botao => {
        botao.addEventListener("click", aoEscolherTamanho);
    });
    botaoCancelarNovoJogo.addEventListener("click", mostrarPartida);
    // Contra o Mestre, o mesmo botão volta para a lista de lições
    // (abrirTelaLicoes fica em js/telalicoes.js).
    elemento("botaoNovoJogo").addEventListener("click", () => partidaDoMestre !== null ? abrirTelaLicoes() : mostrarTelaNovoJogo());

    // Painel do resumo rápido das regras: abre pelo botão "Regras" e fecha
    // pelo botão do painel, pela tecla Esc ou clicando fora da caixa.
    const painelResumo = elemento("painelResumo");
    elemento("botaoRegras").addEventListener("click", () => { painelResumo.hidden = false; });
    elemento("botaoFecharResumo").addEventListener("click", () => { painelResumo.hidden = true; });
    painelResumo.addEventListener("click", evento => {
        // Só fecha se o clique foi no fundo escuro, não dentro da caixa.
        if (evento.target === painelResumo) {
            painelResumo.hidden = true;
        }
    });
    document.addEventListener("keydown", evento => {
        if (evento.key === "Escape") {
            painelResumo.hidden = true;
        }
    });

    // Quando a janela muda de tamanho, o tabuleiro acompanha.
    window.addEventListener("resize", () => {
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
    botaoCancelarNovoJogo.hidden = jogo === null;
    // Se há uma partida salva de outra visita, pergunta se quer continuar.
    mostrarAvisoPartidaSalva();
}

// Esconde a tela "Novo jogo" e mostra a partida atual.
function mostrarPartida() {
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    ajustarTamanho();
    atualizarTudo();
}

// Clique num dos botões de tamanho: antes de começar, os jogadores
// escolhem nome e personagem (js/jogadores.js).
function aoEscolherTamanho(evento) {
    escolherJogadores(Number(evento.currentTarget.dataset.tamanho));
}

// Começa uma partida nova entre dois jogadores (com o som de início, de
// js/sons.js). Chamado pela tela de escolha dos jogadores.
function comecarPartida(tamanho) {
    jogo = criarJogo(tamanho);
    partidaDoMestre = null; // partida entre dois jogadores
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
}

// Espaço que sobra para o tabuleiro na janela, em pixels da página.
// Mede de verdade o que os textos e botões ocupam (a página inteira
// menos o próprio tabuleiro), em vez de reservar um espaço fixo.
function ladoDisponivel() {
    const alturaPagina = document.body.getBoundingClientRect().height;
    const alturaTabuleiro = canvas.getBoundingClientRect().height;
    const resto = alturaPagina - alturaTabuleiro;
    let lado = Math.min(window.innerWidth - 32, window.innerHeight - resto - FOLGA);
    // Celular em pé: a largura manda. O tabuleiro ocupa a tela de lado a
    // lado (até onde a altura da janela deixar) e os botões ficam embaixo,
    // rolando a página, em vez de o tabuleiro encolher para caber tudo.
    if (window.innerWidth <= 560) {
        const topo = canvas.getBoundingClientRect().top + window.scrollY;
        lado = Math.max(lado, Math.min(window.innerWidth - 16, window.innerHeight - topo - FOLGA));
    }
    // Fica entre o mínimo e o máximo.
    return Math.min(LADO_MAXIMO, Math.max(LADO_MINIMO, lado));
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
    const escalaTela = window.devicePixelRatio || 1;
    const disponivel = Math.floor(ladoDisponivel() * escalaTela);

    const [casaMenor, casaMaior] = casasPossiveis(jogo.tamanho);
    let melhorLado = 0;
    for (let casa = casaMenor; casa <= casaMaior; casa++) {
        const ladoArte = 2 * MOLDURA + casa * (jogo.tamanho + 1);
        const ampliacao = Math.max(1, Math.floor(disponivel / ladoArte));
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
        arte.width = arte.height = LADO_ARTE;
    }
    if (canvas.width !== LADO_ARTE * AMPLIACAO) {
        canvas.width = canvas.height = LADO_ARTE * AMPLIACAO;
    }
    canvas.style.width = canvas.style.height = (canvas.width / escalaTela) + "px";
    // O Mestre do canto se posiciona ao lado do tabuleiro (css/estilo.css).
    document.documentElement.style.setProperty("--lado-tabuleiro", canvas.style.width);
    // Os personagens dos jogadores começam na altura do topo do tabuleiro.
    document.documentElement.style.setProperty("--topo-tabuleiro", `${canvas.getBoundingClientRect().top + window.scrollY}px`);
}

// Se os textos mudaram de tamanho (por exemplo, a explicação da
// contagem aparece) e a página passou da altura da janela, ou se
// sobrou espaço, ajusta o tabuleiro de novo.
function reencaixarTabuleiro() {
    const ladoAntes = canvas.width;
    const casaAntes = CASA;
    ajustarTamanho();
    if (canvas.width !== ladoAntes || CASA !== casaAntes) {
        desenhar();
    }
}

window.addEventListener("load", iniciar);
