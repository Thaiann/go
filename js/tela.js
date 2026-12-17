// =====================================================================
// tela.js - Desenho do tabuleiro e cliques do mouse.
// Usa as funções de regras.js, que precisa ser carregado antes,
// e as de salvar.js (salvar a partida) e revisao.js (revisão de lances),
// carregados logo depois.
// =====================================================================

// Tamanho do desenho do tabuleiro, em pixels. Muda com o tamanho da
// janela (veja ajustarTamanho).
var LADO_CANVAS = 540;

// Quantos pixels da tela física cabem em 1 pixel da página (telas de
// celular e notebooks modernos têm 2 ou mais). Usado para o desenho ficar nítido.
var ESCALA_TELA = 1;

// Limites do lado do tabuleiro na página, em pixels.
var LADO_MINIMO = 280;
var LADO_MAXIMO = 900;

// Espaço reservado acima e abaixo do tabuleiro (textos e botões).
var ESPACO_TEXTOS = 280;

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
var botaoDesfazer = null;
var botaoPretoConcorda = null;
var botaoBrancoConcorda = null;
var botaoContinuar = null;
var telaNovoJogo = null;
var areaJogo = null;
var botaoCancelarNovoJogo = null;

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
    contexto.lineWidth = ESCALA_TELA;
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

    // Pedras. As marcadas como mortas na contagem ficam apagadas e com um X.
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var cor = jogo.tabuleiro[linha][coluna];
            if (cor !== VAZIO) {
                if (jogo.mortas[linha + "," + coluna] === true) {
                    contexto.globalAlpha = 0.35;
                    desenharPedra(linha, coluna, cor);
                    contexto.globalAlpha = 1;
                    desenharX(linha, coluna);
                } else {
                    desenharPedra(linha, coluna, cor);
                }
            }
        }
    }

    // Na contagem (e depois dela), mostra o território de cada um.
    if (jogo.fim && jogo.motivoFim === "passes") {
        desenharTerritorio(pontosParaMostrar().donos);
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

// Desenha um X vermelho em cima de uma pedra marcada como morta.
function desenharX(linha, coluna) {
    var x = posicaoEmPixels(coluna);
    var y = posicaoEmPixels(linha);
    var meio = tamanhoDaCasa() * 0.25;
    contexto.strokeStyle = "#c62828";
    contexto.lineWidth = 3 * ESCALA_TELA;
    contexto.beginPath();
    contexto.moveTo(x - meio, y - meio);
    contexto.lineTo(x + meio, y + meio);
    contexto.moveTo(x + meio, y - meio);
    contexto.lineTo(x - meio, y + meio);
    contexto.stroke();
    contexto.lineWidth = ESCALA_TELA;
}

// Desenha um quadradinho da cor do dono em cada ponto de território.
function desenharTerritorio(donos) {
    var lado = tamanhoDaCasa() * 0.3;
    for (var linha = 0; linha < jogo.tamanho; linha++) {
        for (var coluna = 0; coluna < jogo.tamanho; coluna++) {
            var dono = donos[linha][coluna];
            if (dono === VAZIO) {
                continue;
            }
            if (dono === PRETO) {
                contexto.fillStyle = "#111111";
            } else {
                contexto.fillStyle = "#f4f4f4";
            }
            var x = posicaoEmPixels(coluna) - lado / 2;
            var y = posicaoEmPixels(linha) - lado / 2;
            contexto.fillRect(x, y, lado, lado);
            contexto.strokeStyle = "#000000";
            contexto.strokeRect(x, y, lado, lado);
        }
    }
}

// Pontos a mostrar: o resultado final, se a contagem já foi confirmada,
// ou a conta de agora, enquanto os grupos mortos ainda estão sendo marcados.
function pontosParaMostrar() {
    if (jogo.contagemConfirmada) {
        return jogo.resultado;
    }
    return calcularPontos(jogo);
}

// Texto do placar de pontos, por exemplo "Preto 45 x 36,5 Branco".
function textoDosPontos(pontos) {
    return "Preto " + formatarPontos(pontos.total[PRETO]) + " x " + formatarPontos(pontos.total[BRANCO]) + " Branco";
}

// Atualiza o texto que diz de quem é a vez (ou a contagem e o resultado,
// no fim), o placar de capturas e os botões.
function mostrarVez() {
    // Na revisão de lances, os textos e botões são outros (revisao.js),
    // e a posição revisada não é salva por cima da partida.
    mostrarPlacar();
    if (revisao !== null) {
        mostrarBarraRevisao();
        return;
    }

    // Toda mudança na partida passa por aqui, então é a hora de salvar
    // (salvarPartida fica em js/salvar.js).
    salvarPartida();

    botaoPretoConcorda.hidden = true;
    botaoBrancoConcorda.hidden = true;
    botaoContinuar.hidden = true;
    botaoDesfazer.disabled = !podeDesfazer(jogo);

    if (jogo.fim) {
        botaoPassar.disabled = true;
        botaoDesistir.disabled = true;

        if (jogo.motivoFim === "desistencia") {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = nomeDaCor(outraCor(jogo.vencedor)) + " desistiu. " + nomeDaCor(jogo.vencedor) + " venceu! Clique em Novo jogo para jogar de novo.";
            return;
        }

        var pontos = pontosParaMostrar();
        if (jogo.contagemConfirmada) {
            textoVez.textContent = "Fim de jogo";
            textoResultado.textContent = textoDosPontos(pontos) + ". " + nomeDaCor(pontos.vencedor) + " venceu por " + formatarPontos(pontos.diferenca) + " pontos! Clique em Novo jogo para jogar de novo.";
        } else {
            textoVez.textContent = "Contagem de pontos";
            textoResultado.textContent = "Marquem só as pedras presas na área do outro, sem saída (clique de novo desmarca). Os dois precisam concordar; se não, cliquem em Continuar jogando. Pontos agora: " + textoDosPontos(pontos) + " (o branco tem " + formatarPontos(KOMI) + " de komi). " + textoDoAcordo();
            botaoPretoConcorda.hidden = false;
            botaoBrancoConcorda.hidden = false;
            botaoContinuar.hidden = false;
            // Quem já concordou fica com o botão desligado.
            botaoPretoConcorda.disabled = jogo.acordo[PRETO];
            botaoBrancoConcorda.disabled = jogo.acordo[BRANCO];
        }
        return;
    }

    textoVez.textContent = "Vez do " + nomeDaCor(jogo.vez);
    textoResultado.textContent = "";
    // Se todas as jogadas seriam suicídio (ou ko), avisa que o jeito é passar.
    if (!temJogadaPermitida(jogo)) {
        textoResultado.textContent = nomeDaCor(jogo.vez) + " não tem nenhuma jogada permitida (todas seriam suicídio ou ko). Clique em Passar a vez.";
    }
    botaoPassar.disabled = false;
    botaoDesistir.disabled = false;
}

// Mostra o placar de pedras capturadas por cada jogador.
function mostrarPlacar() {
    textoPlacar.textContent = "Capturas: Preto " + jogo.capturas[PRETO] + " x " + jogo.capturas[BRANCO] + " Branco";
}

// Texto que diz quem já concordou com a contagem.
function textoDoAcordo() {
    var preto = "aguardando";
    var branco = "aguardando";
    if (jogo.acordo[PRETO]) {
        preto = "concordou";
    }
    if (jogo.acordo[BRANCO]) {
        branco = "concordou";
    }
    return "Preto: " + preto + ". Branco: " + branco + ".";
}

// Botões "Preto concorda" e "Branco concorda".
function aoConcordar(cor) {
    textoMensagem.textContent = concordar(jogo, cor);
    textoMensagem.className = "";
    desenhar();
    mostrarVez();
}

// Botão "Desfazer": volta a última jogada ou passe.
function aoDesfazer() {
    var motivo = desfazer(jogo);
    if (motivo !== "") {
        textoMensagem.textContent = motivo;
        textoMensagem.className = "";
    } else {
        textoMensagem.textContent = "Jogada desfeita.";
        textoMensagem.className = "info";
    }
    desenhar();
    mostrarVez();
}

// Botão "Continuar jogando": apaga as marcações e volta à partida.
function aoContinuar() {
    var motivo = continuarJogando(jogo);
    if (motivo !== "") {
        textoMensagem.textContent = motivo;
        textoMensagem.className = "";
    } else {
        textoMensagem.textContent = "Partida retomada para resolver a dúvida no tabuleiro.";
        textoMensagem.className = "info";
    }
    desenhar();
    mostrarVez();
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
    // Na revisão de lances o tabuleiro é só para olhar (veja revisao.js).
    if (revisao !== null) {
        return;
    }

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

    // Na contagem, o clique marca ou desmarca grupos mortos.
    // No resto do tempo, o clique é uma jogada.
    var motivo = "";
    if (emContagem(jogo)) {
        motivo = marcarGrupoMorto(jogo, linha, coluna);
    } else {
        motivo = jogar(jogo, linha, coluna);
    }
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
    botaoPretoConcorda = document.getElementById("botaoPretoConcorda");
    botaoBrancoConcorda = document.getElementById("botaoBrancoConcorda");
    botaoContinuar = document.getElementById("botaoContinuar");
    botaoDesfazer = document.getElementById("botaoDesfazer");
    botaoDesfazer.addEventListener("click", aoDesfazer);
    botaoPretoConcorda.addEventListener("click", function () { aoConcordar(PRETO); });
    botaoBrancoConcorda.addEventListener("click", function () { aoConcordar(BRANCO); });
    botaoContinuar.addEventListener("click", aoContinuar);

    canvas.addEventListener("click", aoClicar);

    // Tela "Novo jogo".
    telaNovoJogo = document.getElementById("telaNovoJogo");
    areaJogo = document.getElementById("areaJogo");
    botaoCancelarNovoJogo = document.getElementById("botaoCancelarNovoJogo");
    var botoesTamanho = telaNovoJogo.querySelectorAll("button[data-tamanho]");
    for (var i = 0; i < botoesTamanho.length; i++) {
        botoesTamanho[i].addEventListener("click", aoEscolherTamanho);
    }
    botaoCancelarNovoJogo.addEventListener("click", mostrarPartida);
    document.getElementById("botaoNovoJogo").addEventListener("click", mostrarTelaNovoJogo);

    // Painel do resumo rápido das regras: abre pelo botão "Regras" e fecha
    // pelo botão do painel, pela tecla Esc ou clicando fora da caixa.
    var painelResumo = document.getElementById("painelResumo");
    document.getElementById("botaoRegras").addEventListener("click", function () {
        painelResumo.hidden = false;
    });
    document.getElementById("botaoFecharResumo").addEventListener("click", function () {
        painelResumo.hidden = true;
    });
    painelResumo.addEventListener("click", function (evento) {
        // Só fecha se o clique foi no fundo escuro, não dentro da caixa.
        if (evento.target === painelResumo) {
            painelResumo.hidden = true;
        }
    });
    document.addEventListener("keydown", function (evento) {
        if (evento.key === "Escape") {
            painelResumo.hidden = true;
        }
    });

    // Quando a janela muda de tamanho, o tabuleiro acompanha.
    window.addEventListener("resize", function () {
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
    botaoCancelarNovoJogo.hidden = (jogo === null);
    // Se há uma partida salva de outra visita, pergunta se quer continuar.
    mostrarAvisoPartidaSalva();
}

// Esconde a tela "Novo jogo" e mostra a partida atual.
function mostrarPartida() {
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    ajustarTamanho();
    desenhar();
    mostrarVez();
}

// Clique num dos botões de tamanho: começa uma partida nova.
function aoEscolherTamanho(evento) {
    var tamanho = Number(evento.currentTarget.getAttribute("data-tamanho"));
    jogo = criarJogo(tamanho);
    textoMensagem.textContent = "";
    textoMensagem.className = "";
    mostrarPartida();
}

// Calcula o lado do tabuleiro para caber na janela (largura e altura)
// e ajusta o canvas. O desenho interno usa os pixels físicos da tela,
// para ficar nítido também em celular.
function ajustarTamanho() {
    // Na revisão de lances a barra de botões é mais alta: sobra menos espaço.
    var espaco = ESPACO_TEXTOS;
    if (revisao !== null) {
        espaco = espaco + 110;
    }
    var lado = Math.min(window.innerWidth - 32, window.innerHeight - espaco);
    if (lado > LADO_MAXIMO) {
        lado = LADO_MAXIMO;
    }
    if (lado < LADO_MINIMO) {
        lado = LADO_MINIMO;
    }
    lado = Math.floor(lado);

    ESCALA_TELA = window.devicePixelRatio || 1;
    LADO_CANVAS = Math.floor(lado * ESCALA_TELA);
    canvas.style.width = lado + "px";
    canvas.style.height = lado + "px";
    canvas.width = LADO_CANVAS;
    canvas.height = LADO_CANVAS;
}

window.addEventListener("load", iniciar);
