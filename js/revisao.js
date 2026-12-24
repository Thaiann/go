// @ts-check
// =====================================================================
// revisao.js - Revisão de lances: ver a partida lance por lance.
// Serve para a partida em andamento (botão "Revisar lances") e para um
// arquivo .sgf aberto na tela inicial, com as variações dele. O tabuleiro
// é só para olhar; para jogar de novo, use "Jogar a partir daqui".
// =====================================================================

import { app } from "./app.js";
import { biblioteca, partidaTerminada } from "./biblioteca.js";
import { caminhoAte, caminhoPor, continuacaoDe, criarArvore, lancesDe, linhaDe, proximosDe, todosOsNos } from "./arvore.js";
import { iniciarBarraChance, mostrarBarraChance, pararBarraChance } from "./barrachance.js";
import { esquecerDiscordancia } from "./contagem.js";
import { comentarNaRevisao, esconderMestreDoCanto } from "./dica.js";
import { elemento } from "./dom.js";
import { escolherJogadores } from "./jogadores.js";
import { nomeDaCor, refazerLances } from "./regras.js";
import { lerPartidaSalva } from "./salvar.js";
import { importarSgf } from "./sgf.js";
import { resumoParaSom, somDaAcao, tocarSom } from "./sons.js";
import { abrirTelaBiblioteca } from "./telabiblioteca.js";
import { ajustarTamanho, areaJogo, atualizarTudo, desenhar, mostrarMensagem, mostrarPartida, mostrarTelaNovoJogo, reencaixarTabuleiro, telaNovoJogo, textoResultado, textoVez } from "./tela.js";

/** @typedef {import("./arvore.js").Arvore} Arvore */
/** @typedef {import("./arvore.js").No} No */
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./salvar.js").PartidaGuardada} PartidaGuardada */

/**
 * Estado da revisão (fica em app.revisao; null = fora da revisão).
 * @typedef {object} Revisao
 * @property {"partida" | "arquivo" | "biblioteca"} origem "partida" veio da partida em andamento; "arquivo", de um .sgf; "biblioteca", de uma terminada em "Minhas partidas".
 * @property {PartidaGuardada | null} guardada A partida terminada, quando veio da biblioteca.
 * @property {Arvore} arvore A partida revisada, com as variações.
 * @property {ReadonlySet<No>} partida Os nós da partida de verdade; os outros são variações.
 * @property {No[]} linha O caminho que "Voltar" e "Avançar" seguem: da raiz até o fim da partida ou de uma variação.
 * @property {number} posicao Onde a revisão está nesse caminho (0 = o começo).
 * @property {boolean} entreIrmaos Acabou de escolher um caminho: a escolha segue entre os mesmos, até andar para os lados.
 * @property {Map<No, No>} lembrados O próximo escolhido em cada nó por onde já se passou: voltar a um caminho segue a escolha de antes.
 * @property {boolean} temVariacoes Há mais de um caminho em algum ponto?
 * @property {boolean} temComentarios Algum nó traz um comentário do arquivo?
 * @property {Jogo | null} jogoAntes A partida aberta antes de entrar na revisão (volta para ela ao sair).
 */

// Mostra ou esconde a barra de revisão, no lugar dos botões da partida.
/** @param {boolean} naRevisao */
export function mostrarControlesDaRevisao(naRevisao) {
    elemento("botoes").hidden = naRevisao;
    elemento("botoesExtras").hidden = naRevisao;
    elemento("barraRevisao").hidden = !naRevisao;
}

// O nó mostrado agora e os lances da partida até ele.
/** @param {Revisao} revisao */
const noAtual = ({ linha, posicao }) => linha[posicao];
/** @param {Revisao} revisao */
const lancesAteAqui = revisao => lancesDe(caminhoAte(noAtual(revisao)));

// Entra na revisão mostrando a "posicao" da partida (Infinity = o fim).
/**
 * @param {Revisao["origem"]} origem
 * @param {Arvore} arvore
 * @param {number} posicao
 * @param {PartidaGuardada | null} [guardada]
 */
export function entrarRevisao(origem, arvore, posicao, guardada = null) {
    const nos = [...todosOsNos(arvore.raiz)];
    app.revisao = {
        origem,
        guardada,
        arvore,
        partida: new Set(linhaDe(arvore.raiz)),
        linha: caminhoPor(arvore.raiz),
        posicao: 0,
        entreIrmaos: false,
        lembrados: new Map(),
        temVariacoes: nos.some(no => no.filhos.length > 1),
        temComentarios: nos.some(no => no.comentario !== ""),
        jogoAntes: app.jogo
    };
    mostrarMensagem("");
    telaNovoJogo.hidden = true;
    areaJogo.hidden = false;
    mostrarControlesDaRevisao(true);
    irParaLance(posicao, false);
    ajustarTamanho();
    desenhar();
}

// Mostra a posição "numero" do caminho atual, refazendo a partida do
// zero com as regras (assim as capturas aparecem certas).
// Números fora do caminho ficam no começo ou no fim.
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
    const destino = Math.min(Math.max(numero, 0), revisao.linha.length - 1);
    // Já está nesse lance (por exemplo, seta para a direita no fim): nada muda.
    if (!tocar || destino !== revisao.posicao) {
        revisao.entreIrmaos = false;
        mostrarPosicao(revisao, destino, tocar);
    }
}

/**
 * O jogo logo antes do lance mostrado, para o som de uma troca de variação:
 * o lance novo entra no lugar do outro e toca o som dele. Um comentário
 * sem lance não tem "antes": toca o som de marcar.
 * @param {Revisao} revisao
 */
export function resumoAntesDoLance(revisao) {
    const lances = lancesAteAqui(revisao);
    const anteriores = noAtual(revisao).lance === null ? lances : lances.slice(0, -1);
    return resumoParaSom(refazerLances(revisao.arvore.tamanho, anteriores, Infinity).jogo);
}

/**
 * @param {Revisao} revisao
 * @param {number} destino Uma posição que existe em revisao.linha.
 * @param {boolean} tocar
 */
function mostrarPosicao(revisao, destino, tocar) {
    // Ao entrar na revisão (sem "tocar") pode não haver partida nenhuma:
    // um .sgf aberto logo na tela inicial encontra app.jogo ainda null.
    const antes = tocar ? resumoParaSom(app.jogo) : null;
    const trocouDeVariacao = destino === revisao.posicao;
    revisao.posicao = destino;
    app.jogo = refazerLances(revisao.arvore.tamanho, lancesAteAqui(revisao), Infinity).jogo;
    if (antes !== null) {
        tocarSom(somDaAcao(trocouDeVariacao ? resumoAntesDoLance(revisao) : antes, resumoParaSom(app.jogo), ""));
    }
    // O Mestre comenta o lance, se os comentários estão ligados (js/dica.js).
    comentarNaRevisao();
    atualizarTudo(); // na revisão, mostrarVez chama mostrarBarraRevisao
}

// ---------------------------------------------------------------------
// Variações
// ---------------------------------------------------------------------

/**
 * Os caminhos que os botões mostram: os que saem daqui ou, se daqui sai um
 * só, os que podiam ter vindo no lugar do lance mostrado. Logo depois de
 * uma escolha a ordem é a contrária: senão, num caminho que também se
 * divide, as setas para cima e para baixo não voltariam ao anterior.
 * "escolhido" é o que "Avançar" segue ou o que está no tabuleiro (nenhum,
 * se a partida acaba aqui e só há variações); "daqui" diz se são os que
 * saem da posição mostrada.
 * @param {Revisao} revisao
 * @returns {{ caminhos: No[], escolhido: No | undefined, daqui: boolean }}
 */
function escolhaDeAgora({ linha, posicao, entreIrmaos }) {
    for (const base of entreIrmaos ? [posicao - 1, posicao] : [posicao, posicao - 1]) {
        const caminhos = base < 0 ? [] : proximosDe(linha[base]);
        // Um caminho só também é escolha quando é variação: a partida acaba ali.
        if (caminhos.length > 1 || (caminhos.length === 1 && caminhos[0] !== continuacaoDe(linha[base]))) {
            return { caminhos, escolhido: linha[base + 1], daqui: base === posicao };
        }
    }
    return { caminhos: [], escolhido: undefined, daqui: false };
}

// Guarda o caminho de agora, antes de trocar por outro.
/** @param {Revisao} revisao */
function lembrarEscolhas({ linha, lembrados }) {
    linha.forEach((no, indice) => {
        const proximo = linha[indice + 1];
        if (proximo) {
            lembrados.set(no, proximo);
        } else {
            lembrados.delete(no);
        }
    });
}

// Vai para um nó da escolha; "Avançar" passa a seguir por ele.
/** @param {No} no */
function seguirPor(no) {
    const { revisao } = app;
    if (revisao !== null && no !== noAtual(revisao)) {
        lembrarEscolhas(revisao);
        revisao.linha = caminhoPor(no, revisao.lembrados);
        revisao.entreIrmaos = true;
        mostrarPosicao(revisao, revisao.linha.indexOf(no), true);
    }
}

// Setas para cima e para baixo: põe no tabuleiro o lance do caminho
// anterior ou do seguinte. Devolve false quando não há escolha.
/** @param {1 | -1} passo */
export function trocarVariacao(passo) {
    const { revisao } = app;
    if (revisao === null) {
        return false;
    }
    const { caminhos, escolhido } = escolhaDeAgora(revisao);
    if (caminhos.length === 0) {
        return false;
    }
    // Sem escolhido, para baixo vai ao primeiro e para cima, ao último.
    const agora = escolhido === undefined ? (passo === 1 ? -1 : 0) : caminhos.indexOf(escolhido);
    seguirPor(caminhos[(agora + passo + caminhos.length) % caminhos.length]);
    return true;
}

// Botão "Voltar à partida": volta ao último lance antes da variação, e
// "Avançar" segue de novo a partida.
export function aoVoltarAPartida() {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    const daPartida = revisao.linha.slice(0, revisao.posicao + 1).findLastIndex(no => revisao.partida.has(no));
    lembrarEscolhas(revisao);
    revisao.linha = caminhoPor(revisao.linha[daPartida]);
    irParaLance(daPartida);
}

/**
 * Onde pôr a letra de cada caminho no tabuleiro (desenharVariacoes, em
 * tela.js). Vazio fora da revisão e quando os botões não mostram os
 * caminhos que saem daqui. Passes e comentários não têm ponto; depois da
 * letra Z, só os botões.
 * @returns {{ linha: number, coluna: number, indice: number, escolhida: boolean }[]}
 */
export function marcasDasVariacoes() {
    const { revisao } = app;
    if (revisao === null) {
        return [];
    }
    const { caminhos, escolhido, daqui } = escolhaDeAgora(revisao);
    return !daqui ? [] : caminhos.slice(0, 26).flatMap((no, indice) =>
        no.lance === null || no.lance.passe ? [] : {
            linha: no.lance.linha,
            coluna: no.lance.coluna,
            indice,
            escolhida: no === escolhido
        });
}

// Os botões dos caminhos: "A: partida", "B: variação"...
/** @param {Revisao} revisao */
function mostrarEscolhaDeVariacao(revisao) {
    const { partida, temVariacoes } = revisao;
    const { caminhos, escolhido } = escolhaDeAgora(revisao);
    elemento("escolhaVariacao").hidden = !temVariacoes;
    elemento("botaoVoltarAPartida").hidden = partida.has(noAtual(revisao));
    elemento("opcoesVariacao").replaceChildren(...caminhos.map((no, indice) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "botaoDeOpcao";
        const nome = indice < 26 ? String.fromCharCode(65 + indice) : String(indice + 1);
        const tipo = partida.has(no) ? "partida" : "variação";
        const semPonto = no.lance === null ? " (comentário)" : no.lance.passe ? " (passe)" : "";
        botao.textContent = `${nome}: ${tipo}${semPonto}`;
        botao.setAttribute("aria-pressed", String(no === escolhido));
        botao.addEventListener("click", () => seguirPor(no));
        return botao;
    }));
}

// ---------------------------------------------------------------------
// Barra da revisão e saída
// ---------------------------------------------------------------------

// Atualiza os textos e os botões da barra de revisão.
export function mostrarBarraRevisao() {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    const { linha, posicao, partida, temComentarios } = revisao;
    // Os botões das variações são refeitos: quem está neles pelo teclado
    // não pode perder o lugar.
    const focoNasVariacoes = elemento("escolhaVariacao").contains(document.activeElement);
    const { lance, comentario } = noAtual(revisao);
    const total = lancesDe(linha).length;
    const n = lancesAteAqui(revisao).length;
    let texto = "";
    if (lance !== null) {
        const acao = lance.passe ? "passou a vez." : "jogou (marcado com o quadradinho amarelo).";
        texto = `${partida.has(noAtual(revisao)) ? "Lance" : "Variação, lance"} ${n} de ${total}: ${nomeDaCor(lance.cor)} ${acao}`;
    } else if (posicao === 0) {
        texto = `Início da partida (tabuleiro vazio). ${total} lances no total.`;
    } else {
        texto = n === 0 ? "Comentário antes do primeiro lance." : `Comentário depois do lance ${n} de ${total}.`;
    }
    const noFim = posicao === linha.length - 1;
    if (noFim && app.jogo.fim) {
        texto += " Dois passes seguidos: fim da partida.";
    }
    textoVez.textContent = "Revisão de lances";
    textoResultado.textContent = "";
    elemento("textoRevisao").textContent = texto;
    mostrarEscolhaDeVariacao(revisao);

    const caixa = elemento("comentarioRevisao");
    caixa.hidden = !temComentarios;
    caixa.textContent = comentario === "" ? "Sem comentário do arquivo neste lance." : `Comentário do arquivo: ${comentario}`;
    caixa.scrollTop = 0;

    elemento("botaoRevisaoInicio", HTMLButtonElement).disabled = posicao === 0;
    elemento("botaoRevisaoVoltar", HTMLButtonElement).disabled = posicao === 0;
    elemento("botaoRevisaoAvancar", HTMLButtonElement).disabled = noFim;
    elemento("botaoRevisaoFim", HTMLButtonElement).disabled = noFim;

    mostrarBarraChance(); // quem está ganhando, se ligada (js/barrachance.js)

    if (focoNasVariacoes) {
        const escolhida = elemento("opcoesVariacao").querySelector("button[aria-pressed=true]");
        const destino = escolhida instanceof HTMLElement ? escolhida : elemento(noFim ? "botaoRevisaoVoltar" : "botaoRevisaoAvancar");
        destino.focus({ preventScroll: true });
    }
}

// Sai do modo revisão e volta os botões normais da partida.
export function fecharRevisao() {
    app.revisao = null;
    pararBarraChance();
    // O comentário do Mestre era sobre um lance da revisão: some junto.
    app.comentario = null;
    esconderMestreDoCanto();
    mostrarControlesDaRevisao(false);
    mostrarMensagem("");
}

// Botão "Sair da revisão": volta para onde estava, sem mudar nada. Da
// partida, volta para a partida; de um arquivo, para a tela inicial; da
// biblioteca, para a lista.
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
    } else if (origem === "biblioteca") {
        abrirTelaBiblioteca();
    } else {
        mostrarTelaNovoJogo();
    }
}

// Botão "Jogar a partir daqui": a posição revisada vira a partida e o
// jogo continua dali. Pede confirmação quando algo vai ser perdido: com
// a biblioteca, só os lances da partida em andamento e a partida contra o
// Mestre, que não fica guardada. De um arquivo, os jogadores escolhem antes
// quem vai jogar, e a pergunta vem ao começar a partida.
export function aoJogarDaqui() {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    const n = lancesAteAqui(revisao).length;
    let aviso = "";

    if (revisao.origem === "partida") {
        // A partida em andamento não tem variações: só há lances dela.
        const foraDaqui = lancesDe(revisao.linha).length - n;
        if (foraDaqui === 0) {
            // Nada muda: é a própria partida.
            aoSairRevisao();
            return;
        }
        if (continuaEmOutra()) {
            jogarDaPosicaoRevisada();
            return;
        }
        const apagados = foraDaqui === 1
            ? "O último lance da partida será apagado."
            : `Os ${foraDaqui} últimos lances da partida serão apagados.`;
        aviso = `Continuar jogando a partir do lance ${n}? ${apagados}`;
    } else if (biblioteca.disponivel) {
        if (revisao.jogoAntes !== null && app.partidaDoMestre !== null) {
            aviso = `Continuar jogando a partir do lance ${n}? A partida contra o Mestre, que está aberta, será perdida.`;
        }
    } else if (revisao.jogoAntes !== null || lerPartidaSalva() !== null) {
        aviso = `Continuar jogando a partir do lance ${n} deste arquivo? A partida que estava em andamento (ou salva) será substituída.`;
    }

    if (revisao.origem === "arquivo") {
        escolherJogadores(revisao.arvore.tamanho, { lance: n, aviso, aoComecar: jogarDaPosicaoRevisada, aoVoltar: voltarARevisao });
    } else if (aviso === "") {
        jogarDaPosicaoRevisada();
    } else {
        pedirConfirmacao(aviso, jogarDaPosicaoRevisada);
    }
}

// "Voltar" da tela "Quem vai jogar?": a revisão do arquivo reaparece no
// mesmo lance e no mesmo caminho.
function voltarARevisao() {
    const { revisao } = app;
    if (revisao === null) {
        return;
    }
    areaJogo.hidden = false;
    mostrarPosicao(revisao, revisao.posicao, false);
    reencaixarTabuleiro();
    elemento("botaoJogarDaqui").focus();
}

/**
 * A partida aberta já acabou e está na biblioteca? Então jogar de um lance
 * dela começa outra, e ela fica como terminou.
 */
const continuaEmOutra = () => biblioteca.disponivel && app.partidaDoMestre === null
    && app.revisao?.jogoAntes != null && partidaTerminada(app.revisao.jogoAntes);

// Transforma a posição revisada na partida atual (com o histórico para
// o "Desfazer") e volta ao modo de jogo.
/** @param {PartidaDoComputador | null} [computador] Contra quem, de um arquivo (null = dois jogadores, os de app.jogadores). */
export function jogarDaPosicaoRevisada(computador = null) {
    if (app.revisao === null) {
        return;
    }
    const lances = lancesAteAqui(app.revisao);
    const novo = refazerLances(app.revisao.arvore.tamanho, lances, Infinity).jogo;
    // De um arquivo, vale o que foi escolhido na tela; a partida contra o
    // Mestre ou o computador continua contra ele, e a da biblioteca, com os
    // jogadores dela.
    const { origem, guardada } = app.revisao;
    if (origem !== "partida" || continuaEmOutra()) {
        app.registro = null; // outra partida em "Minhas partidas"
    }
    if (origem !== "partida") {
        app.partidaDoMestre = null;
        app.computador = guardada === null ? computador : guardada.computador;
        app.jogadores = guardada?.jogadores ?? app.jogadores;
    }
    fecharRevisao();
    app.jogo = novo;
    esquecerDiscordancia(app.partidaDoMestre ?? app.computador, novo);
    mostrarPartida(); // também salva a partida
    mostrarMensagem(`Partida continuada a partir do lance ${lances.length}.`, "info");
}

// Botão "Revisar lances" da partida: começa no lance atual, para
// voltar e ver como a partida chegou até aqui.
export function aoRevisarPartida() {
    entrarRevisao("partida", criarArvore(app.jogo.tamanho, app.jogo.lances), Infinity);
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
    entrarRevisao("arquivo", lido.arvore, 0);
    if (lido.aviso !== "") {
        mostrarMensagem(lido.aviso, "info");
        reencaixarTabuleiro(); // o aviso pode ocupar várias linhas
    }
    return "";
}

// ---------------------------------------------------------------------
// Caixa de confirmação dentro da página (no lugar da janela do
// navegador, que alguns navegadores bloqueiam)
// ---------------------------------------------------------------------

// O que fazer quando o jogador clicar em "Sim".
/** @type {(() => void) | null} */
export let acaoAoConfirmar = null;

const painelConfirmar = () => /** @type {HTMLDialogElement} */ (elemento("painelConfirmar"));

// Abre a caixa com a pergunta "texto". Se o jogador clicar em "Sim",
// a função "aoSim" é chamada; em "Cancelar" (ou Esc), nada acontece.
// Como <dialog> modal, ela recebe o foco (em "Cancelar"), o resto da página
// não responde e, ao fechar, o foco volta para onde estava.
/**
 * @param {string} texto
 * @param {() => void} aoSim
 */
export function pedirConfirmacao(texto, aoSim) {
    acaoAoConfirmar = aoSim;
    elemento("textoConfirmar").textContent = texto;
    painelConfirmar().showModal();
}

// Fecha a caixa de confirmação sem fazer nada.
export function fecharConfirmacao() {
    acaoAoConfirmar = null;
    painelConfirmar().close();
}

// Liga os botões e o teclado quando a página termina de carregar.
export function iniciarRevisao() {
    elemento("botaoRevisar").addEventListener("click", aoRevisarPartida);
    elemento("botaoRevisaoInicio").addEventListener("click", () => irParaLance(0));
    elemento("botaoRevisaoVoltar").addEventListener("click", () => irParaLance((app.revisao?.posicao ?? 0) - 1));
    elemento("botaoRevisaoAvancar").addEventListener("click", () => irParaLance((app.revisao?.posicao ?? 0) + 1));
    elemento("botaoRevisaoFim").addEventListener("click", () => irParaLance(Infinity));
    elemento("botaoVoltarAPartida").addEventListener("click", aoVoltarAPartida);
    elemento("botaoJogarDaqui").addEventListener("click", aoJogarDaqui);
    elemento("botaoSairRevisao").addEventListener("click", aoSairRevisao);
    iniciarBarraChance();

    elemento("botaoConfirmarSim").addEventListener("click", () => {
        const acao = acaoAoConfirmar;
        fecharConfirmacao();
        acao?.();
    });
    elemento("botaoConfirmarNao").addEventListener("click", fecharConfirmacao);

    // Teclado na revisão: setas (para cima e para baixo trocam a variação),
    // Home e End.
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
        // Com a confirmação aberta, as teclas são dela (o Esc a fecha sozinho).
        if (painelConfirmar().open) {
            return;
        }
        // Fora da revisão, ou escolhendo quem vai jogar a partir dela, também não.
        if (app.revisao === null || areaJogo.hidden) {
            return;
        }
        // Com um caminho só, ou lendo o comentário do arquivo, as setas para
        // cima e para baixo continuam rolando a página (ou o comentário).
        if (evento.key === "ArrowUp" || evento.key === "ArrowDown") {
            if (evento.target !== elemento("comentarioRevisao") && trocarVariacao(evento.key === "ArrowUp" ? -1 : 1)) {
                evento.preventDefault();
            }
            return;
        }
        const destino = teclas[evento.key];
        if (!destino) {
            return;
        }
        irParaLance(destino(app.revisao.posicao));
        evento.preventDefault();
    });
}
