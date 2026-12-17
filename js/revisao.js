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
let revisao = null;

// Mostra ou esconde a barra de revisão, no lugar dos botões da partida.
function mostrarControlesDaRevisao(naRevisao) {
    elemento("botoes").hidden = naRevisao;
    elemento("botoesExtras").hidden = naRevisao;
    elemento("barraRevisao").hidden = !naRevisao;
}

// Entra na revisão mostrando o lance "posicao".
function entrarRevisao(origem, tamanho, lances, posicao) {
    revisao = { origem, tamanho, lances, posicao, jogoAntes: jogo };
    mostrarMensagem("");
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    mostrarControlesDaRevisao(true);
    irParaLance(posicao, false);
    ajustarTamanho();
    desenhar();
}

// Mostra a posição depois de "numero" lances, refazendo a partida do
// zero com as regras (assim as capturas aparecem certas).
// Números fora da partida ficam no começo ou no fim.
// Com "tocar", toca o som da mudança, como na partida: avançar toca o som
// do lance (pedra, captura, passe ou fim) e voltar toca o de desfazer
// (somDaAcao, em sons.js, compara o jogo antes e depois).
function irParaLance(numero, tocar = true) {
    const destino = Math.min(Math.max(numero, 0), revisao.lances.length);
    // Já está nesse lance (por exemplo, seta para a direita no fim): nada muda.
    if (tocar && destino === revisao.posicao) {
        return;
    }
    const antes = tocar ? resumoParaSom(jogo) : null;
    revisao.posicao = destino;
    jogo = refazerLances(revisao.tamanho, revisao.lances, destino).jogo;
    if (tocar) {
        tocarSom(somDaAcao(antes, resumoParaSom(jogo), ""));
    }
    // O Mestre comenta o lance, se os comentários estão ligados (js/dica.js).
    comentarNaRevisao();
    atualizarTudo(); // na revisão, mostrarVez chama mostrarBarraRevisao
}

// Atualiza os textos e os botões da barra de revisão.
function mostrarBarraRevisao() {
    const total = revisao.lances.length;
    const n = revisao.posicao;
    let texto = "";
    if (n === 0) {
        texto = `Início da partida (tabuleiro vazio). ${total} lances no total.`;
    } else {
        const lance = revisao.lances[n - 1];
        const acao = lance.passe ? "passou a vez." : "jogou (marcado com o quadradinho amarelo).";
        texto = `Lance ${n} de ${total}: ${nomeDaCor(lance.cor)} ${acao}`;
    }
    if (n === total && jogo.fim) {
        texto += " Dois passes seguidos: fim da partida.";
    }
    textoVez.textContent = "Revisão de lances";
    textoResultado.textContent = "";
    elemento("textoRevisao").textContent = texto;

    elemento("botaoRevisaoInicio").disabled = n === 0;
    elemento("botaoRevisaoVoltar").disabled = n === 0;
    elemento("botaoRevisaoAvancar").disabled = n === total;
    elemento("botaoRevisaoFim").disabled = n === total;
}

// Sai do modo revisão e volta os botões normais da partida.
function fecharRevisao() {
    revisao = null;
    // O comentário do Mestre era sobre um lance da revisão: some junto.
    pontoDoComentario = null;
    esconderMestreDoCanto();
    mostrarControlesDaRevisao(false);
    mostrarMensagem("");
}

// Botão "Sair da revisão": volta para onde estava, sem mudar nada.
// Da partida, volta para a partida; de um arquivo, volta para a tela inicial.
function aoSairRevisao() {
    const origem = revisao.origem;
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
    const n = revisao.posicao;
    const total = revisao.lances.length;
    let aviso = "";

    if (revisao.origem === "partida") {
        if (n === total) {
            // Nada muda: é a própria partida.
            aoSairRevisao();
            return;
        }
        aviso = `Continuar jogando a partir do lance ${n}? Os ${total - n} lances depois dele serão apagados desta partida.`;
    } else if (revisao.jogoAntes !== null || lerPartidaSalva() !== null) {
        aviso = `Continuar jogando a partir do lance ${n} deste arquivo? A partida que estava em andamento (ou salva) será substituída.`;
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
    const n = revisao.posicao;
    const novo = refazerLances(revisao.tamanho, revisao.lances, n).jogo;
    // Um arquivo vira partida entre dois jogadores; a partida contra o
    // Mestre continua contra ele.
    if (revisao.origem !== "partida") {
        partidaDoMestre = null;
    }
    fecharRevisao();
    jogo = novo;
    mostrarPartida(); // também salva a partida
    mostrarMensagem(`Partida continuada a partir do lance ${n}.`, "info");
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
    let lido = null;
    try {
        lido = importarSgf(texto);
    } catch (erro) {
        return String(erro);
    }
    elemento("mensagemNovoJogo").textContent = "";
    entrarRevisao("arquivo", lido.jogo.tamanho, lido.jogo.lances, 0);
    if (lido.aviso !== "") {
        mostrarMensagem(lido.aviso, "info");
    }
    return "";
}

// ---------------------------------------------------------------------
// Caixa de confirmação dentro da página (no lugar da janela do
// navegador, que alguns navegadores bloqueiam)
// ---------------------------------------------------------------------

// O que fazer quando o jogador clicar em "Sim" (null = caixa fechada).
let acaoAoConfirmar = null;

// Abre a caixa com a pergunta "texto". Se o jogador clicar em "Sim",
// a função "aoSim" é chamada; em "Não" (ou Esc), nada acontece.
function pedirConfirmacao(texto, aoSim) {
    acaoAoConfirmar = aoSim;
    elemento("textoConfirmar").textContent = texto;
    elemento("painelConfirmar").hidden = false;
}

// Fecha a caixa de confirmação sem fazer nada.
function fecharConfirmacao() {
    acaoAoConfirmar = null;
    elemento("painelConfirmar").hidden = true;
}

// Liga os botões e o teclado quando a página termina de carregar.
window.addEventListener("load", () => {
    elemento("botaoRevisar").addEventListener("click", aoRevisarPartida);
    elemento("botaoRevisaoInicio").addEventListener("click", () => irParaLance(0));
    elemento("botaoRevisaoVoltar").addEventListener("click", () => irParaLance(revisao.posicao - 1));
    elemento("botaoRevisaoAvancar").addEventListener("click", () => irParaLance(revisao.posicao + 1));
    elemento("botaoRevisaoFim").addEventListener("click", () => irParaLance(revisao.lances.length));
    elemento("botaoJogarDaqui").addEventListener("click", aoJogarDaqui);
    elemento("botaoSairRevisao").addEventListener("click", aoSairRevisao);

    elemento("botaoConfirmarSim").addEventListener("click", () => {
        const acao = acaoAoConfirmar;
        fecharConfirmacao();
        acao?.();
    });
    elemento("botaoConfirmarNao").addEventListener("click", fecharConfirmacao);

    // Teclado na revisão: setas, Home e End. Esc fecha a confirmação.
    // Cada tecla diz para qual lance ir, a partir da posição atual.
    const teclas = {
        ArrowLeft: posicao => posicao - 1,
        ArrowRight: posicao => posicao + 1,
        Home: () => 0,
        End: () => revisao.lances.length
    };
    document.addEventListener("keydown", evento => {
        if (!elemento("painelConfirmar").hidden) {
            if (evento.key === "Escape") {
                fecharConfirmacao();
            }
            return;
        }
        const destino = teclas[evento.key];
        if (revisao === null || !destino) {
            return;
        }
        irParaLance(destino(revisao.posicao));
        evento.preventDefault();
    });
});
