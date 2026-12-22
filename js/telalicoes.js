// @ts-check
// =====================================================================
// telalicoes.js - A TELA das lições e da partida contra o Mestre.
// 1. Lista de lições (com o progresso salvo) e a partida contra o
//    Mestre, liberada quando todas as lições estão feitas.
// 2. Modo lição: o tabuleiro da partida mostra a posição do exercício,
//    a barra da lição fica embaixo dele e o Mestre fala no canto.
// 3. Partida contra o Mestre: o jogador é o Preto; o Mestre joga de
//    Branco sozinho e comenta os lances perigosos.
// Os dados das lições ficam em js/licoes.js e a lógica em
// js/tutorial.js. Usa tela.js, dica.js (Mestre do canto) e sons.js.
// =====================================================================

import { app } from "./app.js";
import { abrirMestreDoCanto, esconderMestreDoCanto } from "./dica.js";
import { elemento } from "./dom.js";
import { LICOES, PARTIDA_DO_MESTRE } from "./licoes.js";
import { BRANCO, VAZIO, copiarTabuleiro, criarJogo, grupoDe, jogar, passar } from "./regras.js";
import { resumoParaSom, somDaAcao, tocarSom } from "./sons.js";
import { depoisDe } from "./relogio.js";
import { atualizarTudo, comSom, mostrarMensagem, mostrarPartida, mostrarTelaNovoJogo } from "./tela.js";
import { agirNaLicao, comentarioNaPartida, escolherLanceDoMestre, iniciarExercicio, opcoesDoPlacar, passoAtual, todasAsLicoesFeitas } from "./tutorial.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./licoes.js").Fala} Fala */
/** @typedef {import("./relogio.js").Cancelar} Cancelar */
/** @typedef {import("./tela.js").MarcasDoMestre} MarcasDoMestre */
/** @typedef {import("./tutorial.js").AcaoNaLicao} AcaoNaLicao */
/** @typedef {import("./tutorial.js").NivelDoMestre} NivelDoMestre */

// Gaveta do localStorage com as lições já feitas (lista de ids).
export const CHAVE_LICOES = "jogoDeGo.licoesFeitas";

/**
 * Lição aberta agora (fica em app.licao; null fora das lições).
 * @typedef {object} LicaoAberta
 * @property {number} numero Posição da lição na lista LICOES.
 * @property {number} exercicio Exercício aberto dentro da lição.
 * @property {import("./tutorial.js").EstadoDoExercicio} estado Estado devolvido por iniciarExercicio (tutorial.js).
 * @property {Fala[]} [falasDoFim] O que o Mestre disse quando o exercício terminou (para ouvir de novo).
 */

/**
 * Partida contra o Mestre (fica em app.partidaDoMestre; null numa
 * partida entre dois jogadores).
 * @typedef {object} PartidaDoMestre
 * @property {Cor} cor A cor do Mestre.
 * @property {NivelDoMestre} nivel Nível do Mestre.
 */

// A partida que estava aberta antes de entrar nas lições, para voltar a
// ela depois (as lições usam o mesmo tabuleiro).
/** @type {Jogo | null} */
export let jogoForaDasLicoes = null;

// Relógio do lance do Mestre (ele "pensa" um pouquinho antes de jogar).
// É uma tarefa do relógio único (relogio.js): com a aba escondida, ele
// espera a aba voltar para jogar.
/** @type {Cancelar | null} */
export let relogioDoMestre = null;

/** Tira o lance do Mestre que estava agendado (se havia um). */
export function cancelarLanceDoMestre() {
    relogioDoMestre?.();
    relogioDoMestre = null;
}
export const TEMPO_DO_MESTRE = 700;

// ---------------------------------------------------------------------
// Progresso
// ---------------------------------------------------------------------

/** @returns {string[]} */
export function lerLicoesFeitas() {
    try {
        /** @type {unknown} */
        const lista = JSON.parse(localStorage.getItem(CHAVE_LICOES) ?? "[]");
        return Array.isArray(lista) ? lista.filter(id => typeof id === "string") : [];
    } catch {
        return [];
    }
}

/** @param {string[]} lista */
export function salvarLicoesFeitas(lista) {
    try {
        localStorage.setItem(CHAVE_LICOES, JSON.stringify(lista));
    } catch {
        // Sem localStorage: o progresso vale só até fechar a página.
    }
}

/** @param {string} id */
export function marcarLicaoFeita(id) {
    const feitas = lerLicoesFeitas();
    if (!feitas.includes(id)) {
        salvarLicoesFeitas([...feitas, id]);
    }
}

// ---------------------------------------------------------------------
// 1. Tela com a lista de lições
// ---------------------------------------------------------------------

// Mostra a lista. Se uma lição estava aberta, sai dela e devolve a
// partida que estava aberta antes.
export function abrirTelaLicoes() {
    sairDoModoLicao();
    elemento("telaNovoJogo").hidden = true;
    elemento("areaJogo").hidden = true;
    elemento("telaLicoes").hidden = false;
    montarListaDeLicoes();
}

// Volta da lista para a tela inicial.
export function voltarDasLicoes() {
    elemento("telaLicoes").hidden = true;
    mostrarTelaNovoJogo();
}

export function montarListaDeLicoes() {
    const feitas = lerLicoesFeitas();
    const lista = elemento("listaLicoes");
    lista.replaceChildren(...LICOES.map(({ id, titulo, resumo }, numero) => {
        const item = document.createElement("li");
        const feita = feitas.includes(id);
        item.innerHTML = `
            <button type="button" class="${feita ? "" : "botaoDourado"}">${numero + 1}. ${titulo}</button>
            <span class="resumoLicao">${resumo}</span>
            <span class="marcaLicao">${feita ? "✓ Concluída" : ""}</span>`;
        item.querySelector("button")?.addEventListener("click", () => comecarLicao(numero));
        return item;
    }));

    // A partida contra o Mestre só é liberada com todas as lições feitas.
    const liberada = todasAsLicoesFeitas(feitas);
    elemento("textoPartidaMestre").textContent = liberada
        ? "Aplique o que aprendeu numa partida no 9x9. Você joga de Preto."
        : `${PARTIDA_DO_MESTRE.trancada} Concluídas: ${LICOES.filter(({ id }) => feitas.includes(id)).length} de ${LICOES.length}.`;
    for (const botao of elemento("caixaPartidaMestre").querySelectorAll("button[data-nivel]")) {
        if (botao instanceof HTMLButtonElement) {
            botao.disabled = !liberada;
        }
    }
}

// ---------------------------------------------------------------------
// 2. Modo lição
// ---------------------------------------------------------------------

// Liga ou desliga o modo lição: os botões da partida dão lugar à barra
// da lição.
/** @param {boolean} naLicao */
export function mostrarControlesDaLicao(naLicao) {
    elemento("botoes").hidden = naLicao;
    elemento("botoesExtras").hidden = naLicao;
    elemento("barraLicao").hidden = !naLicao;
}

// Começa a lição número "numero" (a partir de 0), no exercício indicado.
/**
 * @param {number} numero
 * @param {number} [exercicio]
 */
export function comecarLicao(numero, exercicio = 0) {
    if (app.licao === null) {
        jogoForaDasLicoes = app.jogo;
    }
    cancelarLanceDoMestre();
    const estado = iniciarExercicio(LICOES[numero].exercicios[exercicio]);
    app.licao = { numero, exercicio, estado };
    app.jogo = estado.jogo;
    elemento("telaLicoes").hidden = true;
    mostrarControlesDaLicao(true);
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
    ouvirOMestre();
}

// Sai do modo lição (se estiver nele) e devolve a partida de antes.
export function sairDoModoLicao() {
    if (app.licao === null) {
        return;
    }
    app.licao = null;
    // (jogoForaDasLicoes só é null se não havia partida: aí fica o tabuleiro
    // da lição, que ninguém vê até começar uma partida nova.)
    app.jogo = jogoForaDasLicoes ?? app.jogo;
    jogoForaDasLicoes = null;
    mostrarControlesDaLicao(false);
    mostrarMensagem("");
    esconderMestreDoCanto();
}

// O Mestre fala (de novo, se pedir) a explicação do passo em que o
// jogador está: no 1º passo, as falas do exercício; nos outros, as do
// passo (ou as do exercício, se o passo não tiver); com o exercício
// concluído, o que ele disse no fim.
export function ouvirOMestre() {
    if (app.licao === null) {
        return;
    }
    const { estado, falasDoFim } = app.licao;
    const passo = passoAtual(estado);
    const falas = estado.concluido
        ? falasDoFim
        : estado.passo > 0 && passo?.falas ? passo.falas : estado.exercicio.falas;
    abrirMestreDoCanto(falas ?? estado.exercicio.falas, "licao");
}

// Faz uma ação na lição, toca o som e mostra o que o Mestre disse.
/** @param {AcaoNaLicao} acao */
export function agirETocar(acao) {
    const { licao } = app;
    if (licao === null || licao.estado.concluido) {
        return;
    }
    const antes = resumoParaSom(app.jogo);
    const { certo, falas, motivo } = agirNaLicao(licao.estado, acao);
    // Erro ou jogada recusada pelas regras: som de proibida. Senão, o som
    // do que aconteceu no tabuleiro (pedra, captura, passe, marcar...).
    tocarSom(certo === false || motivo !== "" ? "proibida" : somDaAcao(antes, resumoParaSom(app.jogo), ""));
    mostrarMensagem(motivo);

    const falasDoMestre = [...falas];
    if (licao.estado.concluido) {
        falasDoMestre.push(...falasDoFimDoExercicio(licao));
    }
    if (falasDoMestre.length > 0) {
        abrirMestreDoCanto(falasDoMestre, "licao");
        // Com o exercício concluído, "Ouvir o Mestre de novo" repete isto
        // (o elogio, a explicação da conta, o fim da lição).
        if (licao.estado.concluido) {
            licao.falasDoFim = falasDoMestre;
        }
    }
    atualizarTudo();
}

// Exercício concluído: se era o último da lição, ela fica marcada como
// feita (e, se era a última que faltava, a partida contra o Mestre é
// liberada).
/**
 * @param {LicaoAberta} licao
 * @returns {Fala[]}
 */
export function falasDoFimDoExercicio({ numero, exercicio }) {
    const dados = LICOES[numero];
    if (exercicio < dados.exercicios.length - 1) {
        return [{ texto: "Clique em Próximo exercício para continuar.", pose: "apontando" }];
    }
    const jaEstavamTodas = todasAsLicoesFeitas(lerLicoesFeitas());
    marcarLicaoFeita(dados.id);
    tocarSom("vitoria");
    if (!jaEstavamTodas && todasAsLicoesFeitas(lerLicoesFeitas())) {
        return [{ texto: "Gōngxǐ, parabéns! Você completou todas as lições. A partida contra o Mestre está liberada na lista de lições.", expressao: "feliz" }];
    }
    return [{ texto: `Lição "${dados.titulo}" completa! Muito bem.`, expressao: "feliz" }];
}

// Clique no tabuleiro durante a lição (chamado por tela.js).
/**
 * @param {number} linha
 * @param {number} coluna
 */
export function aoClicarNaLicao(linha, coluna) {
    agirETocar({ tipo: "ponto", linha, coluna });
}

// Botão "Próximo exercício" (ou "Próxima lição", no último).
export function aoProximoNaLicao() {
    if (app.licao === null) {
        return;
    }
    const { numero, exercicio } = app.licao;
    if (exercicio < LICOES[numero].exercicios.length - 1) {
        comecarLicao(numero, exercicio + 1);
    } else {
        comecarLicao(numero + 1);
    }
}

// O que o Mestre marca no tabuleiro durante a lição (chamado por
// marcasDoMestre, em dica.js): o ponto do exercício e as liberdades.
/**
 * @param {LicaoAberta} licao
 * @returns {MarcasDoMestre}
 */
export function marcasDaLicao({ estado }) {
    const { exercicio, jogo: jogoDaLicao, concluido } = estado;
    const ponto = !concluido && exercicio.marcar ? exercicio.marcar : null;
    const pedra = exercicio.liberdades;
    const temPedra = pedra !== undefined && jogoDaLicao.tabuleiro[pedra[0]][pedra[1]] !== VAZIO;
    return {
        regiao: null,
        ponto,
        cor: VAZIO,
        liberdades: temPedra ? grupoDe(jogoDaLicao, pedra[0], pedra[1]).liberdades : []
    };
}

// Atualiza os textos e botões da lição (chamado por tela.js a cada
// mudança).
export function mostrarBarraLicao() {
    if (app.licao === null) {
        return;
    }
    const { numero, exercicio, estado } = app.licao;
    const dados = LICOES[numero];
    const passo = estado.concluido ? undefined : passoAtual(estado);
    elemento("vez").textContent = `Lição ${numero + 1}: ${dados.titulo}`;
    elemento("resultado").textContent = passo === undefined
        ? "Exercício concluído!"
        : `Exercício ${exercicio + 1} de ${dados.exercicios.length}: ${passo.objetivo}`;

    // Respostas da pergunta do placar.
    const opcoes = elemento("opcoesLicao");
    if (passo?.meta.tipo === "placar") {
        if (opcoes.childElementCount === 0) {
            opcoes.replaceChildren(...opcoesDoPlacar(estado.jogo).map(({ texto }, indice) => {
                const botao = document.createElement("button");
                botao.type = "button";
                botao.textContent = texto;
                botao.addEventListener("click", () => agirETocar({ tipo: "resposta", indice }));
                return botao;
            }));
        }
    } else {
        opcoes.replaceChildren();
    }

    elemento("botaoLicaoPassar", HTMLButtonElement).disabled = estado.concluido || estado.jogo.fim;
    const ultimoExercicio = exercicio === dados.exercicios.length - 1;
    // Depois do último exercício da última lição, só sobra "Voltar às lições".
    const proximo = elemento("botaoLicaoProximo");
    proximo.hidden = !estado.concluido || (ultimoExercicio && numero === LICOES.length - 1);
    proximo.textContent = ultimoExercicio ? "Próxima lição" : "Próximo exercício";
}

// ---------------------------------------------------------------------
// 3. Partida contra o Mestre
// ---------------------------------------------------------------------

// Começa a partida (botões "Aprendiz" e "Mestre" da lista de lições).
/** @param {NivelDoMestre} nivel */
export function comecarPartidaDoMestre(nivel) {
    sairDoModoLicao();
    cancelarLanceDoMestre();
    app.jogo = criarJogo(9);
    app.partidaDoMestre = { cor: BRANCO, nivel };
    app.computador = null;
    elemento("telaLicoes").hidden = true;
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
    abrirMestreDoCanto(PARTIDA_DO_MESTRE.inicio, "partida");
}

// Clique do jogador na partida contra o Mestre (chamado por tela.js).
// Depois do lance, o Mestre comenta se viu algum perigo.
/**
 * @param {number} linha
 * @param {number} coluna
 */
export function jogarContraOMestre(linha, coluna) {
    if (app.partidaDoMestre === null || app.jogo.vez === app.partidaDoMestre.cor || app.jogo.fim) {
        return; // vez do Mestre
    }
    const antes = { ...app.jogo, tabuleiro: copiarTabuleiro(app.jogo.tabuleiro), capturas: { ...app.jogo.capturas } };
    const motivo = comSom(() => jogar(app.jogo, linha, coluna));
    mostrarMensagem(motivo);
    const lance = app.jogo.lances.at(-1);
    if (motivo === "" && lance !== undefined) {
        const comentario = comentarioNaPartida(antes, app.jogo, lance);
        if (comentario !== null) {
            abrirMestreDoCanto([comentario], "partida");
        }
    }
    atualizarTudo();
}

// Chamado por tela.js a cada mudança na partida contra o Mestre: se é a
// vez dele, ele joga daqui a pouco.
export function acompanharPartidaDoMestre() {
    if (app.partidaDoMestre === null || app.jogo.fim || app.jogo.vez !== app.partidaDoMestre.cor || relogioDoMestre !== null) {
        return;
    }
    const jogoDaVez = app.jogo;
    relogioDoMestre = depoisDe(TEMPO_DO_MESTRE, () => {
        relogioDoMestre = null;
        // Algo mudou enquanto ele pensava (saiu da partida, desfez, abriu
        // a revisão...): não joga.
        const naPartida = !elemento("areaJogo").hidden && app.revisao === null && app.licao === null;
        if (app.jogo !== jogoDaVez || app.partidaDoMestre === null || !naPartida || app.jogo.fim || app.jogo.vez !== app.partidaDoMestre.cor) {
            return;
        }
        fazerLanceDoMestre(app.partidaDoMestre.nivel);
    });
}

// O Mestre joga (ou passa, se não vê mais nada a ganhar).
/** @param {NivelDoMestre} nivel */
export function fazerLanceDoMestre(nivel) {
    const ponto = escolherLanceDoMestre(app.jogo, nivel);
    if (ponto === null) {
        comSom(() => passar(app.jogo));
        mostrarMensagem("O Mestre passou a vez.", "info");
        abrirMestreDoCanto([{ texto: PARTIDA_DO_MESTRE.passe, pose: "explicando" }], "partida");
    } else {
        comSom(() => jogar(app.jogo, ...ponto));
        mostrarMensagem("");
    }
    atualizarTudo();
}

// ---------------------------------------------------------------------
// Ligações dos botões
// ---------------------------------------------------------------------

export function iniciarLicoes() {
    elemento("botaoLicoes").addEventListener("click", abrirTelaLicoes);
    elemento("botaoVoltarLicoes").addEventListener("click", voltarDasLicoes);
    for (const botao of elemento("caixaPartidaMestre").querySelectorAll("button[data-nivel]")) {
        if (botao instanceof HTMLElement) {
            const nivel = botao.dataset.nivel === "aprendiz" ? "aprendiz" : "mestre";
            botao.addEventListener("click", () => comecarPartidaDoMestre(nivel));
        }
    }

    elemento("botaoLicaoPassar").addEventListener("click", () => agirETocar({ tipo: "passe" }));
    elemento("botaoLicaoOuvir").addEventListener("click", ouvirOMestre);
    elemento("botaoLicaoRecomecar").addEventListener("click", () => {
        if (app.licao !== null) {
            comecarLicao(app.licao.numero, app.licao.exercicio);
        }
    });
    elemento("botaoLicaoProximo").addEventListener("click", aoProximoNaLicao);
    elemento("botaoLicaoSair").addEventListener("click", abrirTelaLicoes);
}
