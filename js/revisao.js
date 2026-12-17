// =====================================================================
// revisao.js - Revisão de lances: ver a partida lance por lance.
// Serve para a partida em andamento (botão "Revisar lances") e para um
// arquivo .sgf aberto na tela inicial. Durante a revisão o tabuleiro é
// só para olhar; para jogar de novo, use "Jogar a partir daqui".
// Precisa de regras.js, sgf.js, tela.js e salvar.js carregados antes.
// =====================================================================

// Estado da revisão. null = fora da revisão. Durante a revisão:
// {
//   origem: "partida" (veio da partida em andamento) ou "arquivo" (.sgf),
//   tamanho: tamanho do tabuleiro,
//   lances: a lista de lances da partida revisada,
//   posicao: quantos lances estão aplicados agora (0 = tabuleiro vazio),
//   jogoAntes: a partida que estava aberta antes de entrar na revisão
//              (volta para ela ao sair; pode ser null)
// }
var revisao = null;

// Entra na revisão mostrando o lance "posicao".
function entrarRevisao(origem, tamanho, lances, posicao) {
    revisao = {
        origem: origem,
        tamanho: tamanho,
        lances: lances,
        posicao: posicao,
        jogoAntes: jogo
    };
    textoMensagem.textContent = "";
    textoMensagem.className = "";
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    document.getElementById("botoes").hidden = true;
    document.getElementById("botoesExtras").hidden = true;
    document.getElementById("barraRevisao").hidden = false;
    irParaLance(posicao);
    ajustarTamanho();
    desenhar();
}

// Mostra a posição depois de "numero" lances, refazendo a partida do
// zero com as regras (assim as capturas aparecem certas).
function irParaLance(numero) {
    if (numero < 0) {
        numero = 0;
    }
    if (numero > revisao.lances.length) {
        numero = revisao.lances.length;
    }
    revisao.posicao = numero;
    jogo = refazerLances(revisao.tamanho, revisao.lances, numero).jogo;
    desenhar();
    mostrarVez(); // na revisão, chama mostrarBarraRevisao
}

// Atualiza os textos e os botões da barra de revisão.
function mostrarBarraRevisao() {
    var total = revisao.lances.length;
    var n = revisao.posicao;
    var texto = "";
    if (n === 0) {
        texto = "Início da partida (tabuleiro vazio). " + total + " lances no total.";
    } else {
        var lance = revisao.lances[n - 1];
        var acao = " jogou (marcado com o quadradinho amarelo).";
        if (lance.passe) {
            acao = " passou a vez.";
        }
        texto = "Lance " + n + " de " + total + ": " + nomeDaCor(lance.cor) + acao;
    }
    if (n === total && jogo.fim) {
        texto = texto + " Dois passes seguidos: fim da partida.";
    }
    textoVez.textContent = "Revisão de lances";
    textoResultado.textContent = "";
    document.getElementById("textoRevisao").textContent = texto;

    document.getElementById("botaoRevisaoInicio").disabled = (n === 0);
    document.getElementById("botaoRevisaoVoltar").disabled = (n === 0);
    document.getElementById("botaoRevisaoAvancar").disabled = (n === total);
    document.getElementById("botaoRevisaoFim").disabled = (n === total);
}

// Sai do modo revisão e volta os botões normais da partida.
function fecharRevisao() {
    revisao = null;
    document.getElementById("barraRevisao").hidden = true;
    document.getElementById("botoes").hidden = false;
    document.getElementById("botoesExtras").hidden = false;
    textoMensagem.textContent = "";
    textoMensagem.className = "";
}

// Botão "Sair da revisão": volta para onde estava, sem mudar nada.
// Da partida, volta para a partida; de um arquivo, volta para a tela inicial.
function aoSairRevisao() {
    var origem = revisao.origem;
    jogo = revisao.jogoAntes;
    fecharRevisao();
    if (origem === "partida") {
        mostrarPartida();
    } else {
        mostrarTelaNovoJogo();
    }
}

// Botão "Jogar a partir daqui": a posição revisada vira a partida e o
// jogo continua dali. Pede confirmação quando algo vai ser perdido.
function aoJogarDaqui() {
    var n = revisao.posicao;
    var total = revisao.lances.length;
    var aviso = "";

    if (revisao.origem === "partida") {
        if (n === total) {
            // Nada muda: é a própria partida.
            aoSairRevisao();
            return;
        }
        aviso = "Continuar jogando a partir do lance " + n + "? Os " + (total - n) + " lances depois dele serão apagados desta partida.";
    } else {
        if (revisao.jogoAntes !== null || lerPartidaSalva() !== null) {
            aviso = "Continuar jogando a partir do lance " + n + " deste arquivo? A partida que estava em andamento (ou salva) será substituída.";
        }
    }

    if (aviso === "") {
        jogarDaPosicaoRevisada();
    } else {
        pedirConfirmacao(aviso, jogarDaPosicaoRevisada);
    }
}

// Transforma a posição revisada na partida atual (com o histórico para
// o "Desfazer") e volta ao modo de jogo.
function jogarDaPosicaoRevisada() {
    var n = revisao.posicao;
    var novo = refazerLances(revisao.tamanho, revisao.lances, n).jogo;
    fecharRevisao();
    jogo = novo;
    mostrarPartida(); // também salva a partida
    textoMensagem.textContent = "Partida continuada a partir do lance " + n + ".";
    textoMensagem.className = "info";
}

// Botão "Revisar lances" da partida: começa no lance atual, para
// voltar e ver como a partida chegou até aqui.
function aoRevisarPartida() {
    entrarRevisao("partida", jogo.tamanho, jogo.lances.slice(), jogo.lances.length);
}

// Abre o texto de um .sgf na revisão, começando do tabuleiro vazio
// (como fazem os programas de Go ao abrir um arquivo).
// Devolve "" quando deu certo, ou o motivo quando não deu para abrir
// (nesse caso nada muda).
function abrirRevisaoDeTexto(texto) {
    var lido = null;
    try {
        lido = importarSgf(texto);
    } catch (erro) {
        return String(erro);
    }
    document.getElementById("mensagemNovoJogo").textContent = "";
    entrarRevisao("arquivo", lido.jogo.tamanho, lido.jogo.lances, 0);
    if (lido.aviso !== "") {
        textoMensagem.textContent = lido.aviso;
        textoMensagem.className = "info";
    }
    return "";
}

// ---------------------------------------------------------------------
// Caixa de confirmação dentro da página (no lugar da janela do
// navegador, que alguns navegadores bloqueiam)
// ---------------------------------------------------------------------

// O que fazer quando o jogador clicar em "Sim" (null = caixa fechada).
var acaoAoConfirmar = null;

// Abre a caixa com a pergunta "texto". Se o jogador clicar em "Sim",
// a função "aoSim" é chamada; em "Não" (ou Esc), nada acontece.
function pedirConfirmacao(texto, aoSim) {
    acaoAoConfirmar = aoSim;
    document.getElementById("textoConfirmar").textContent = texto;
    document.getElementById("painelConfirmar").hidden = false;
}

// Fecha a caixa de confirmação sem fazer nada.
function fecharConfirmacao() {
    acaoAoConfirmar = null;
    document.getElementById("painelConfirmar").hidden = true;
}

// Liga os botões e o teclado quando a página termina de carregar.
window.addEventListener("load", function () {
    document.getElementById("botaoRevisar").addEventListener("click", aoRevisarPartida);
    document.getElementById("botaoRevisaoInicio").addEventListener("click", function () { irParaLance(0); });
    document.getElementById("botaoRevisaoVoltar").addEventListener("click", function () { irParaLance(revisao.posicao - 1); });
    document.getElementById("botaoRevisaoAvancar").addEventListener("click", function () { irParaLance(revisao.posicao + 1); });
    document.getElementById("botaoRevisaoFim").addEventListener("click", function () { irParaLance(revisao.lances.length); });
    document.getElementById("botaoJogarDaqui").addEventListener("click", aoJogarDaqui);
    document.getElementById("botaoSairRevisao").addEventListener("click", aoSairRevisao);

    document.getElementById("botaoConfirmarSim").addEventListener("click", function () {
        var acao = acaoAoConfirmar;
        fecharConfirmacao();
        if (acao !== null) {
            acao();
        }
    });
    document.getElementById("botaoConfirmarNao").addEventListener("click", fecharConfirmacao);

    // Teclado na revisão: setas, Home e End. Esc fecha a confirmação.
    document.addEventListener("keydown", function (evento) {
        if (!document.getElementById("painelConfirmar").hidden) {
            if (evento.key === "Escape") {
                fecharConfirmacao();
            }
            return;
        }
        if (revisao === null) {
            return;
        }
        if (evento.key === "ArrowLeft") {
            irParaLance(revisao.posicao - 1);
        } else if (evento.key === "ArrowRight") {
            irParaLance(revisao.posicao + 1);
        } else if (evento.key === "Home") {
            irParaLance(0);
        } else if (evento.key === "End") {
            irParaLance(revisao.lances.length);
        } else {
            return;
        }
        evento.preventDefault();
    });
});
