// @ts-check
// =====================================================================
// revisao.js - Revisão de lances: ver a partida lance por lance.
// Serve para a partida em andamento (botão "Revisar lances") e para um
// arquivo .sgf aberto na tela inicial. Durante a revisão o tabuleiro é
// só para olhar; para jogar de novo, use "Jogar a partir daqui".
// =====================================================================

import { app } from "./app.js";
import { esquecerDiscordancia } from "./contagem.js";
import { comentarNaRevisao, esconderMestreDoCanto } from "./dica.js";
import { elemento } from "./dom.js";
import { nomeDaCor, refazerLances } from "./regras.js";
import { lerPartidaSalva } from "./salvar.js";
import { importarSgf } from "./sgf.js";
import { resumoParaSom, somDaAcao, tocarSom } from "./sons.js";
import { ajustarTamanho, areaJogo, atualizarTudo, desenhar, mostrarMensagem, mostrarPartida, mostrarTelaNovoJogo, telaNovoJogo, textoResultado, textoVez } from "./tela.js";

/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */

/**
 * Estado da revisão (fica em app.revisao; null = fora da revisão).
 * @typedef {object} Revisao
 * @property {"partida" | "arquivo"} origem "partida" veio da partida em andamento; "arquivo", de um .sgf.
 * @property {number} tamanho Tamanho do tabuleiro.
 * @property {Lance[]} lances A lista de lances da partida revisada.
 * @property {number} posicao Quantos lances estão aplicados agora (0 = tabuleiro vazio).
 * @property {Jogo | null} jogoAntes A partida aberta antes de entrar na revisão (volta para ela ao sair).
 */

// Mostra ou esconde a barra de revisão, no lugar dos botões da partida.
/** @param {boolean} naRevisao */
export function mostrarControlesDaRevisao(naRevisao) {
    elemento("botoes").hidden = naRevisao;
    elemento("botoesExtras").hidden = naRevisao;
    elemento("barraRevisao").hidden = !naRevisao;
}

// Entra na revisão mostrando o lance "posicao".
/**
 * @param {Revisao["origem"]} origem
 * @param {number} tamanho
 * @param {Lance[]} lances
 * @param {number} posicao
 */
export function entrarRevisao(origem, tamanho, lances, posicao) {
    app.revisao = { origem, tamanho, lances, posicao, jogoAntes: app.jogo };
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
/**
 * @param {number} numero
 * @param {boolean} [tocar]
 */
export function irParaLance(numero, tocar = true) {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    const destino = Math.min(Math.max(numero, 0), revisao.lances.length);
    // Já está nesse lance (por exemplo, seta para a direita no fim): nada muda.
    if (tocar && destino === revisao.posicao) {
        return;
    }
    // Ao entrar na revisão (sem "tocar") pode não haver partida nenhuma:
    // um .sgf aberto logo na tela inicial encontra app.jogo ainda null.
    const antes = tocar ? resumoParaSom(app.jogo) : null;
    revisao.posicao = destino;
    app.jogo = refazerLances(revisao.tamanho, revisao.lances, destino).jogo;
    if (antes !== null) {
        tocarSom(somDaAcao(antes, resumoParaSom(app.jogo), ""));
    }
    // O Mestre comenta o lance, se os comentários estão ligados (js/dica.js).
    comentarNaRevisao();
    atualizarTudo(); // na revisão, mostrarVez chama mostrarBarraRevisao
}

// Atualiza os textos e os botões da barra de revisão.
export function mostrarBarraRevisao() {
    if (app.revisao === null) {
        return;
    }
    const total = app.revisao.lances.length;
    const n = app.revisao.posicao;
    let texto = "";
    if (n === 0) {
        texto = `Início da partida (tabuleiro vazio). ${total} lances no total.`;
    } else {
        const lance = app.revisao.lances[n - 1];
        const acao = lance.passe ? "passou a vez." : "jogou (marcado com o quadradinho amarelo).";
        texto = `Lance ${n} de ${total}: ${nomeDaCor(lance.cor)} ${acao}`;
    }
    if (n === total && app.jogo.fim) {
        texto += " Dois passes seguidos: fim da partida.";
    }
    textoVez.textContent = "Revisão de lances";
    textoResultado.textContent = "";
    elemento("textoRevisao").textContent = texto;

    elemento("botaoRevisaoInicio", HTMLButtonElement).disabled = n === 0;
    elemento("botaoRevisaoVoltar", HTMLButtonElement).disabled = n === 0;
    elemento("botaoRevisaoAvancar", HTMLButtonElement).disabled = n === total;
    elemento("botaoRevisaoFim", HTMLButtonElement).disabled = n === total;
}

// Sai do modo revisão e volta os botões normais da partida.
export function fecharRevisao() {
    app.revisao = null;
    // O comentário do Mestre era sobre um lance da revisão: some junto.
    app.pontoDoComentario = null;
    esconderMestreDoCanto();
    mostrarControlesDaRevisao(false);
    mostrarMensagem("");
}

// Botão "Sair da revisão": volta para onde estava, sem mudar nada.
// Da partida, volta para a partida; de um arquivo, volta para a tela inicial.
export function aoSairRevisao() {
    if (app.revisao === null) {
        return;
    }
    const { origem, jogoAntes } = app.revisao;
    // Sem partida antes (arquivo aberto logo ao entrar), volta a não haver
    // nenhuma: se o tabuleiro do arquivo ficasse, o "Voltar para a partida"
    // o salvaria por cima da partida salva.
    app.jogo = /** @type {Jogo} */ (jogoAntes);
    fecharRevisao();
    if (origem === "partida") {
        mostrarPartida();
    } else {
        mostrarTelaNovoJogo();
    }
}

// Botão "Jogar a partir daqui": a posição revisada vira a partida e o
// jogo continua dali. Pede confirmação quando algo vai ser perdido.
export function aoJogarDaqui() {
    if (app.revisao === null) {
        return;
    }
    const n = app.revisao.posicao;
    const total = app.revisao.lances.length;
    let aviso = "";

    if (app.revisao.origem === "partida") {
        if (n === total) {
            // Nada muda: é a própria partida.
            aoSairRevisao();
            return;
        }
        aviso = `Continuar jogando a partir do lance ${n}? Os ${total - n} lances depois dele serão apagados desta partida.`;
    } else if (app.revisao.jogoAntes !== null || lerPartidaSalva() !== null) {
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
export function jogarDaPosicaoRevisada() {
    if (app.revisao === null) {
        return;
    }
    const n = app.revisao.posicao;
    const novo = refazerLances(app.revisao.tamanho, app.revisao.lances, n).jogo;
    // Um arquivo vira partida entre dois jogadores; a partida contra o
    // Mestre ou o computador continua contra ele.
    if (app.revisao.origem !== "partida") {
        app.partidaDoMestre = null;
        app.computador = null;
    }
    fecharRevisao();
    app.jogo = novo;
    esquecerDiscordancia(app.partidaDoMestre ?? app.computador, novo);
    mostrarPartida(); // também salva a partida
    mostrarMensagem(`Partida continuada a partir do lance ${n}.`, "info");
}

// Botão "Revisar lances" da partida: começa no lance atual, para
// voltar e ver como a partida chegou até aqui.
export function aoRevisarPartida() {
    entrarRevisao("partida", app.jogo.tamanho, app.jogo.lances.slice(), app.jogo.lances.length);
}

// Abre o texto de um .sgf na revisão, começando do tabuleiro vazio
// (como fazem os programas de Go ao abrir um arquivo).
// Devolve "" quando deu certo, ou o motivo quando não deu para abrir
// (nesse caso nada muda).
/**
 * @param {string} texto
 * @returns {string}
 */
export function abrirRevisaoDeTexto(texto) {
    let lido;
    try {
        lido = importarSgf(texto);
    } catch (erro) {
        // ErroDeSgf (sgf.js) traz o motivo em português na mensagem.
        return erro instanceof Error ? erro.message : String(erro);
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
/** @type {(() => void) | null} */
export let acaoAoConfirmar = null;

// Abre a caixa com a pergunta "texto". Se o jogador clicar em "Sim",
// a função "aoSim" é chamada; em "Não" (ou Esc), nada acontece.
/**
 * @param {string} texto
 * @param {() => void} aoSim
 */
export function pedirConfirmacao(texto, aoSim) {
    acaoAoConfirmar = aoSim;
    elemento("textoConfirmar").textContent = texto;
    elemento("painelConfirmar").hidden = false;
}

// Fecha a caixa de confirmação sem fazer nada.
export function fecharConfirmacao() {
    acaoAoConfirmar = null;
    elemento("painelConfirmar").hidden = true;
}

// Liga os botões e o teclado quando a página termina de carregar.
export function iniciarRevisao() {
    elemento("botaoRevisar").addEventListener("click", aoRevisarPartida);
    elemento("botaoRevisaoInicio").addEventListener("click", () => irParaLance(0));
    elemento("botaoRevisaoVoltar").addEventListener("click", () => irParaLance((app.revisao?.posicao ?? 0) - 1));
    elemento("botaoRevisaoAvancar").addEventListener("click", () => irParaLance((app.revisao?.posicao ?? 0) + 1));
    elemento("botaoRevisaoFim").addEventListener("click", () => irParaLance(Infinity));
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
    // (Números além do fim ficam no último lance: veja irParaLance.)
    /** @type {Partial<Record<string, (posicao: number) => number>>} */
    const teclas = {
        ArrowLeft: posicao => posicao - 1,
        ArrowRight: posicao => posicao + 1,
        Home: () => 0,
        End: () => Infinity
    };
    document.addEventListener("keydown", evento => {
        if (!elemento("painelConfirmar").hidden) {
            if (evento.key === "Escape") {
                fecharConfirmacao();
            }
            return;
        }
        const destino = teclas[evento.key];
        if (app.revisao === null || !destino) {
            return;
        }
        irParaLance(destino(app.revisao.posicao));
        evento.preventDefault();
    });
}
