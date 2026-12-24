// @ts-check
// =====================================================================
// jogadores.js - A tela dos personagens (etapa 14).
// 1. Escolha "Quem vai jogar?" (a lógica fica em js/escolha.js): depois
//    do tamanho do tabuleiro, cada jogador digita o nome e escolhe um dos
//    4 personagens. A escolha fica guardada no localStorage. Contra o
//    computador, um dos cartões vira o dele, e aparecem a cor e o nível.
// 2. Na partida entre dois jogadores ou contra o computador, os dois personagens ficam ao lado
//    do tabuleiro: o da vez fica em destaque. Eles comemoram capturas,
//    levam susto quando perdem pedras e reagem à vitória e à derrota.
// Desenhos e lógica pura em js/personagens.js. Para saber o modo da
// tela, olha app.revisao, app.licao, app.partidaDoMestre e app.computador
// (js/app.js).
// =====================================================================

import { app } from "./app.js";
import { DESCRICAO_DO_NIVEL, NOME_DO_COMPUTADOR, comOComputador } from "./computador.js";
import { dentroDe, elemento } from "./dom.js";
import { escolhaEmTexto, escolherPersonagem, lerEscolha, rascunhoAtual, trocarModo, trocarSuaCor } from "./escolha.js";
import { IDS_DOS_PERSONAGENS, PERSONAGENS, Personagem, expressaoDoJogador, lerJogadores, limparNome, reacoesDoLance, resumoParaPersonagens } from "./personagens.js";
import { NIVEIS } from "./niveis.js";
import { BRANCO, PRETO, nomeDaCor, outraCor } from "./regras.js";
import { pedirConfirmacao } from "./revisao.js";
import { areaJogo, comecarPartida, mostrarTelaNovoJogo, turnoDoComputador } from "./tela.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./niveis.js").NumeroDoNivel} NumeroDoNivel */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./personagens.js").ResumoParaPersonagens} ResumoParaPersonagens */
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */

/**
 * Uma partida que continua de uma posição pronta (o lance de um .sgf), em
 * vez de começar do tabuleiro vazio.
 * @typedef {object} Continuacao
 * @property {number} lance De qual lance ela continua.
 * @property {string} aviso O que se perde ao começar, para perguntar antes ("" = nada).
 * @property {(computador: PartidaDoComputador | null) => void} aoComecar
 * @property {() => void} aoVoltar
 */

// As duas cores, na ordem da tela.
/** @type {readonly Cor[]} */
const CORES = [PRETO, BRANCO];

// Gaveta do localStorage com a escolha dos jogadores.
export const CHAVE_JOGADORES = "jogoDeGo.jogadores";

// Gaveta com o modo da última partida e a cor, o nível, os nomes e os
// personagens contra o computador.
export const CHAVE_ESCOLHA = "jogoDeGo.escolha";

// Jogadores da partida entre dois: { [PRETO]: { personagem, nome }, [BRANCO]: { ... } }.
app.jogadores = lerJogadores(lerTextoGuardado(CHAVE_JOGADORES));

// O que está sendo escolhido na tela. São cópias: só valem quando a partida
// começa, para não trocar os nomes de uma partida aberta ou salva.
export const escolha = lerEscolha(lerTextoGuardado(CHAVE_ESCOLHA), app.jogadores);

// Tamanho escolhido na tela "Novo jogo", esperando a escolha dos jogadores.
export let tamanhoEscolhido = 9;

// De onde a partida continua; null = partida nova, do tabuleiro vazio.
/** @type {Continuacao | null} */
let continuacao = null;

// Personagens animados: os 4 de cada cor na tela de escolha
// (cor → Map de id → Personagem) e os 2 da partida (cor → Personagem).
/** @type {Record<Cor, Map<string, Personagem>>} */
export const opcoesNaEscolha = { [PRETO]: new Map(), [BRANCO]: new Map() };
/** @type {Partial<Record<Cor, Personagem>>} */
export const personagensNaPartida = {};

// Escala dos desenhos (pixels da página por pixel de arte).
export const ESCALA_NA_ESCOLHA = 2;
export const ESCALA_NA_PARTIDA = 2;

/**
 * @param {string} chave
 * @returns {string | null}
 */
export function lerTextoGuardado(chave) {
    try {
        return localStorage.getItem(chave);
    } catch {
        return null;
    }
}

export function guardarEscolha() {
    try {
        localStorage.setItem(CHAVE_JOGADORES, JSON.stringify(app.jogadores));
        localStorage.setItem(CHAVE_ESCOLHA, escolhaEmTexto(escolha));
    } catch {
        // Sem localStorage: a escolha vale só até fechar a página.
    }
}

// Jogadores que valem para os textos da partida atual. Contra o Mestre,
// ninguém tem nome nem personagem: os textos usam as cores. Contra o
// computador, a cor dele se chama "Computador".
/** @returns {Jogadores | null} */
export function jogadoresDaPartida() {
    if (app.partidaDoMestre !== null) {
        return null;
    }
    return app.computador === null ? app.jogadores : comOComputador(app.computador.jogadores, app.computador.cor);
}

// ---------------------------------------------------------------------
// 1. Tela de escolha
// ---------------------------------------------------------------------

// Mostra a tela de escolha: depois do clique num tamanho de tabuleiro ou,
// com "deOnde", para continuar de um lance de um arquivo (js/revisao.js).
/**
 * @param {number} tamanho
 * @param {Continuacao | null} [deOnde]
 */
export function escolherJogadores(tamanho, deOnde = null) {
    tamanhoEscolhido = tamanho;
    continuacao = deOnde;
    elemento("telaNovoJogo").hidden = true;
    areaJogo.hidden = true;
    elemento("telaJogadores").hidden = false;
    mostrarNomes();
    atualizarEscolha();
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.continuar());
    }
    // Abre do começo: no celular, vindo do fim de outra tela, "Contra quem
    // jogar" ficaria escondido acima.
    campoDoNome(escolha.contraComputador ? escolha.suaCor : PRETO).focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

// Põe nos campos os nomes do rascunho.
export function mostrarNomes() {
    const rascunho = rascunhoAtual(escolha);
    for (const cor of CORES) {
        campoDoNome(cor).value = rascunho[cor].nome;
    }
}

// Passa os nomes digitados nos campos para o rascunho.
export function lerNomes() {
    const rascunho = rascunhoAtual(escolha);
    for (const cor of CORES) {
        rascunho[cor].nome = limparNome(campoDoNome(cor).value);
    }
}

// Escolheu a cor contra o computador: o jogador leva o nome e o
// personagem dele para a cor nova.
/** @param {Cor} cor */
export function aoEscolherCor(cor) {
    lerNomes();
    trocarSuaCor(escolha, cor);
    mostrarNomes();
    atualizarEscolha();
}

// Escolheu contra quem jogar: cada modo tem os seus nomes e personagens.
/** @param {boolean} contraComputador */
export function aoEscolherModo(contraComputador) {
    lerNomes();
    trocarModo(escolha, contraComputador);
    mostrarNomes();
    atualizarEscolha();
}

// Mostra contra quem é a partida: os botões marcados, a caixa da cor e do
// nível, e qual dos dois cartões é o do computador (sem campo de nome).
export function atualizarAdversario() {
    const { contraComputador, suaCor, nivel } = escolha;
    /** @type {(seletor: string, marcado: (botao: HTMLElement) => boolean) => void} */
    const marcar = (seletor, marcado) => {
        for (const botao of elemento("telaJogadores").querySelectorAll(seletor)) {
            if (botao instanceof HTMLElement) {
                botao.setAttribute("aria-pressed", String(marcado(botao)));
            }
        }
    };
    marcar("[data-modo]", botao => (botao.dataset.modo === "computador") === contraComputador);
    marcar("[data-sua-cor]", botao => Number(botao.dataset.suaCor) === suaCor);
    marcar("[data-nivel]", botao => Number(botao.dataset.nivel) === nivel);
    elemento("opcoesComputador").hidden = !contraComputador;
    elemento("textoNivel").textContent = `Nível ${nivel}: ${DESCRICAO_DO_NIVEL[nivel]}`;
    elemento("textoTamanhoEscolhido").textContent = `Tabuleiro ${tamanhoEscolhido}x${tamanhoEscolhido}${continuacao === null ? "" : `, continuando do lance ${continuacao.lance} do arquivo`}. ${contraComputador
        ? "Digite o seu nome e escolha os personagens, a sua cor e o nível."
        : "Cada jogador digita o nome e escolhe um personagem."}`;
    for (const cor of CORES) {
        const doComputador = contraComputador && cor !== suaCor;
        dentroDe(cartaoDaEscolha(cor), "label").hidden = doComputador;
        const texto = dentroDe(cartaoDaEscolha(cor), ".computadorNoCartao");
        texto.hidden = !doComputador;
        texto.textContent = `${NOME_DO_COMPUTADOR}, nível ${nivel}`;
    }
}

// Esconde a tela de escolha e para as animações dela.
export function fecharEscolha() {
    elemento("telaJogadores").hidden = true;
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.parar());
    }
}

/** @type {(cor: Cor) => HTMLInputElement} */
export const campoDoNome = cor => elemento(cor === PRETO ? "nomePreto" : "nomeBranco", HTMLInputElement);
/** @type {(cor: Cor) => HTMLElement} */
export const cartaoDaEscolha = cor => dentroDe(document, `#telaJogadores .cartaoEscolha[data-cor="${cor}"]`);

// Marca o personagem escolhido de cada cor e desliga, em cada cor, o
// personagem que o outro jogador já pegou.
export function atualizarEscolha() {
    atualizarAdversario();
    const rascunho = rascunhoAtual(escolha);
    for (const cor of CORES) {
        const escolhido = rascunho[cor].personagem;
        const doOutro = rascunho[outraCor(cor)].personagem;
        for (const botao of cartaoDaEscolha(cor).querySelectorAll(".opcaoPersonagem")) {
            if (!(botao instanceof HTMLButtonElement)) {
                continue;
            }
            const personagem = botao.dataset.personagem ?? "";
            botao.setAttribute("aria-pressed", String(personagem === escolhido));
            botao.disabled = personagem === doOutro;
            botao.title = personagem === doOutro ? "Já escolhido pelo outro jogador" : PERSONAGENS[personagem]?.descricao ?? "";
        }
        const { nome, descricao } = PERSONAGENS[escolhido];
        dentroDe(cartaoDaEscolha(cor), ".personagemEscolhido").textContent = `${nome}: ${descricao.toLowerCase()}`;
    }
}

// Clique num personagem: ele fica com essa cor e dá um pulinho.
/**
 * @param {Cor} cor
 * @param {string} id
 */
export function aoEscolherPersonagem(cor, id) {
    escolherPersonagem(escolha, cor, id);
    atualizarEscolha();
    opcoesNaEscolha[cor].get(id)?.reagir("escolhido");
}

// Botão "Começar a partida" (ou Enter no nome): pergunta antes, se for
// perder a partida que estava aberta.
export function aoComecarPartida() {
    const aviso = continuacao?.aviso ?? "";
    if (aviso === "") {
        comecarComAEscolha();
    } else {
        pedirConfirmacao(aviso, comecarComAEscolha);
    }
}

// Começa a partida com o que foi escolhido na tela.
function comecarComAEscolha() {
    lerNomes();
    fecharEscolha();
    escolha.clicados = [];
    const { contraComputador, suaCor, nivel } = escolha;
    const jogadores = structuredClone(rascunhoAtual(escolha));
    if (!contraComputador) {
        app.jogadores = jogadores;
    }
    guardarEscolha();
    const computador = contraComputador ? { cor: outraCor(suaCor), nivel, jogadores } : null;
    if (continuacao === null) {
        comecarPartida(tamanhoEscolhido, computador); // js/tela.js
    } else {
        continuacao.aoComecar(computador);
    }
}

// Monta os botões dos personagens de cada cor e liga os eventos.
export function prepararEscolha() {
    for (const cor of CORES) {
        const lista = dentroDe(cartaoDaEscolha(cor), ".opcoesPersonagem");
        for (const id of IDS_DOS_PERSONAGENS) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "opcaoPersonagem";
            botao.dataset.personagem = id;
            const desenho = document.createElement("canvas");
            desenho.setAttribute("aria-hidden", "true");
            const nome = document.createElement("span");
            nome.textContent = PERSONAGENS[id].nome;
            botao.append(desenho, nome);
            botao.addEventListener("click", () => aoEscolherPersonagem(cor, id));
            lista.append(botao);
            const personagem = new Personagem(desenho, id, { escala: ESCALA_NA_ESCOLHA });
            personagem.parar(); // só anima com a tela aberta
            opcoesNaEscolha[cor].set(id, personagem);
        }
        // Enter no nome começa a partida.
        campoDoNome(cor).addEventListener("keydown", evento => {
            if (evento.key === "Enter") {
                // Sem isto, o mesmo Enter clicaria no "Cancelar" da pergunta.
                evento.preventDefault();
                // A tecla mantida apertada não reabre a pergunta.
                if (!evento.repeat) {
                    aoComecarPartida();
                }
            }
        });
    }
    // Um botão para cada nível, e os cliques de contra quem, cor e nível.
    elemento("opcoesNivel").append(...Object.keys(NIVEIS).map(numero => {
        const nivel = /** @type {NumeroDoNivel} */ (Number(numero));
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "botaoDeOpcao";
        botao.dataset.nivel = numero;
        botao.textContent = numero;
        botao.setAttribute("aria-label", `Nível ${numero}: ${DESCRICAO_DO_NIVEL[nivel]}`);
        return botao;
    }));
    elemento("telaJogadores").addEventListener("click", ({ target }) => {
        const botao = target instanceof Element ? target.closest(".botaoDeOpcao") : null;
        if (!(botao instanceof HTMLElement)) {
            return;
        }
        const { modo, suaCor, nivel } = botao.dataset;
        if (suaCor !== undefined) {
            aoEscolherCor(Number(suaCor) === BRANCO ? BRANCO : PRETO);
            return;
        }
        if (modo !== undefined) {
            aoEscolherModo(modo === "computador");
        } else if (nivel !== undefined) {
            escolha.nivel = /** @type {NumeroDoNivel} */ (Number(nivel));
            atualizarAdversario();
        }
    });
    elemento("botaoComecarPartida").addEventListener("click", aoComecarPartida);
    elemento("botaoVoltarJogadores").addEventListener("click", () => {
        lerNomes();
        fecharEscolha();
        if (continuacao === null) {
            mostrarTelaNovoJogo();
        } else {
            continuacao.aoVoltar();
        }
    });
}

// ---------------------------------------------------------------------
// 2. Personagens ao lado do tabuleiro
// ---------------------------------------------------------------------

/** @type {(cor: Cor) => HTMLElement} */
export const cartaoNaPartida = cor => dentroDe(document, `#jogadoresPartida .cartaoJogador[data-cor="${cor}"]`);

// Só aparecem na partida entre dois jogadores ou contra o computador (nem
// na revisão, nem nas lições, nem contra o Mestre).
export const personagensVisiveis = () => app.jogo !== null && app.revisao === null && app.licao === null && app.partidaDoMestre === null;

// Atualiza os personagens da partida (chamado a cada mudança, por
// atualizarTextos em js/tela.js).
export function atualizarJogadoresNaPartida() {
    const painel = elemento("jogadoresPartida");
    const visivel = personagensVisiveis();
    painel.hidden = !visivel;
    if (!visivel) {
        Object.values(personagensNaPartida).forEach(personagem => personagem.parar());
        return;
    }
    const resumo = resumoParaPersonagens(app.jogo);
    for (const cor of CORES) {
        const cartao = cartaoNaPartida(cor);
        const { personagem: id, nome } = (jogadoresDaPartida() ?? app.jogadores)[cor];
        const doComputador = app.computador?.cor === cor;
        // Se o computador falhou, ele não está pensando: espera o "Tentar de novo".
        const parado = doComputador && turnoDoComputador.falhou;
        const expressao = parado ? "neutro" : expressaoDoJogador(resumo, cor);
        // O da vez fica pensando, com o balão de reticências em cima.
        const personagem = personagensNaPartida[cor] ??= new Personagem(dentroDe(cartao, ".desenhoJogador", HTMLCanvasElement), id, {
            escala: ESCALA_NA_PARTIDA,
            expressao,
            bolha: dentroDe(cartao, ".bolhaPensamento", HTMLCanvasElement)
        });
        personagem.mudar({ id, expressao });
        personagem.continuar();
        dentroDe(cartao, ".nomeNoCartao").textContent = nome || PERSONAGENS[id].nome;
        dentroDe(cartao, ".corNoCartao").textContent = doComputador ? `${nomeDaCor(cor)} · nível ${app.computador?.nivel}` : nomeDaCor(cor);
        cartao.classList.toggle("doComputador", doComputador);
        cartao.classList.toggle("daVez", !app.jogo.fim && app.jogo.vez === cor && !parado);
        cartao.classList.toggle("venceu", resumo.acabou && resumo.vencedor === cor);
    }
}

// Reações a uma ação da partida (chamado por comSom, em js/tela.js).
/**
 * @param {ResumoParaPersonagens} antes
 * @param {ResumoParaPersonagens} depois
 */
export function reagirPersonagens(antes, depois) {
    if (!personagensVisiveis()) {
        return;
    }
    const reacoes = reacoesDoLance(antes, depois);
    for (const cor of CORES) {
        const reacao = reacoes[cor];
        if (reacao) {
            personagensNaPartida[cor]?.reagir(reacao);
        }
    }
}
