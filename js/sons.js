// @ts-check
// =====================================================================
// sons.js - Sons curtos estilo 8 bits, gerados por código com a Web
// Audio API (sem arquivos de áudio), e o botão de mudo.
// Não sabe nada das regras: tela.js diz qual som tocar. A escolha do som
// a partir do que mudou no jogo (somDaAcao) fica aqui, sem depender da
// página, para os testes poderem usá-la.
// =====================================================================

import { BRANCO, PRETO } from "./regras.js";

/** @typedef {import("./regras.js").Jogo} Jogo */

// Gaveta do localStorage onde fica a escolha do mudo.
export const CHAVE_MUDO = "jogoDeGo.mudo";

// Volume geral (0 a 1). Ondas quadradas são fortes: fica baixo.
export const VOLUME_GERAL = 0.25;

// Contexto de áudio, criado só no primeiro som: os navegadores só deixam
// tocar depois de um clique do jogador. null enquanto não for criado.
/** @type {AudioContext | null} */
export let contextoAudio = null;
/** @type {GainNode | null} */
export let saidaAudio = null;

// Liga ou desliga todos os sons (lido do localStorage ao carregar).
export let mudo = lerMudo();

// ---------------------------------------------------------------------
// Qual som tocar
// ---------------------------------------------------------------------

// Resumo do jogo com só o que importa para escolher o som. tela.js tira
// um resumo antes e outro depois de cada ação e compara os dois.
/** @typedef {ReturnType<typeof resumoParaSom>} ResumoParaSom */
/** @param {Jogo} jogo */
export function resumoParaSom(jogo) {
    return {
        lances: jogo.lances.length,
        ultimoFoiPasse: jogo.lances.at(-1)?.passe === true,
        capturas: jogo.capturas[PRETO] + jogo.capturas[BRANCO],
        fim: jogo.fim,
        motivoFim: jogo.motivoFim,
        contagemConfirmada: jogo.contagemConfirmada
    };
}

// Escolhe o som de uma ação comparando o jogo antes e depois dela.
// "motivo" é o que a ação devolveu: "" quando deu certo, ou o motivo de
// ela ser proibida. Devolve o nome do som (uma chave de SONS).
/**
 * @param {ResumoParaSom} antes
 * @param {ResumoParaSom} depois
 * @param {string} motivo
 * @returns {NomeDoSom}
 */
export function somDaAcao(antes, depois, motivo) {
    if (motivo !== "") {
        return "proibida";
    }
    const venceu = (depois.contagemConfirmada && !antes.contagemConfirmada) ||
        (depois.motivoFim === "desistencia" && antes.motivoFim !== "desistencia");
    if (venceu) {
        return "vitoria";
    }
    if (depois.fim && !antes.fim) {
        return "fim"; // dois passes seguidos: hora de contar
    }
    if (depois.lances < antes.lances) {
        return "desfazer";
    }
    if (depois.lances > antes.lances) {
        if (depois.capturas > antes.capturas) {
            return "captura";
        }
        return depois.ultimoFoiPasse ? "passe" : "pedra";
    }
    // Marcar ou desmarcar grupos mortos, concordar, continuar jogando.
    return "marcar";
}

// ---------------------------------------------------------------------
// Síntese dos sons
// ---------------------------------------------------------------------

// Cria o contexto de áudio na primeira vez. Devolve false se o
// navegador não tiver Web Audio.
export function prepararAudio() {
    if (contextoAudio === null) {
        if (typeof AudioContext === "undefined") {
            return false;
        }
        contextoAudio = new AudioContext();
        saidaAudio = contextoAudio.createGain();
        saidaAudio.gain.value = VOLUME_GERAL;
        saidaAudio.connect(contextoAudio.destination);
    }
    // Alguns navegadores começam o contexto "suspenso" até um clique.
    if (contextoAudio.state === "suspended") {
        contextoAudio.resume();
    }
    return true;
}

/**
 * O contexto e a saída de áudio já preparados (só se chama depois de
 * prepararAudio() dar certo; tocarSom garante isso).
 * @returns {{ contexto: AudioContext, saida: GainNode }}
 */
function audioPronto() {
    if (!contextoAudio || !saidaAudio) {
        throw new Error("O áudio ainda não foi preparado.");
    }
    return { contexto: contextoAudio, saida: saidaAudio };
}

/**
 * Envelope de volume: começa em "volume" e some até quase zero em
 * "duracao" segundos (o "plim" curto dos jogos antigos).
 * @param {number} inicio Hora no relógio do áudio (segundos).
 * @param {number} duracao
 * @param {number} volume
 */
export function envelope(inicio, duracao, volume) {
    const { contexto, saida } = audioPronto();
    const ganho = contexto.createGain();
    ganho.gain.setValueAtTime(volume, inicio);
    ganho.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);
    ganho.connect(saida);
    return ganho;
}

/**
 * @typedef {object} Nota
 * @property {number} freq Frequência em Hz.
 * @property {number} [atraso] Segundos depois de agora.
 * @property {number} [duracao] Segundos.
 * @property {OscillatorType} [tipo] Forma da onda.
 * @property {number} [volume] 0 a 1.
 * @property {number} [freqFinal] A nota escorrega até essa frequência.
 */

// Uma nota: onda "tipo" (square = quadrada, a cara do 8 bits; triangle =
// mais suave) na frequência "freq" (Hz), começando "atraso" segundos
// depois de agora. Com "freqFinal", a nota escorrega até essa frequência.
/** @param {Nota} nota */
export function nota({ freq, atraso = 0, duracao = 0.08, tipo = "square", volume = 0.3, freqFinal }) {
    const { contexto } = audioPronto();
    const inicio = contexto.currentTime + atraso;
    const oscilador = contexto.createOscillator();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(freq, inicio);
    if (freqFinal) {
        oscilador.frequency.exponentialRampToValueAtTime(freqFinal, inicio + duracao);
    }
    oscilador.connect(envelope(inicio, duracao, volume));
    oscilador.start(inicio);
    oscilador.stop(inicio + duracao + 0.02);
}

// Um chiado curto (ruído filtrado): o "toc" da pedra batendo na madeira.
/** @param {{ atraso?: number, duracao?: number, volume?: number, freq?: number }} ruido */
export function ruido({ atraso = 0, duracao = 0.03, volume = 0.5, freq = 1800 }) {
    const { contexto } = audioPronto();
    const inicio = contexto.currentTime + atraso;
    const amostras = Math.ceil(contexto.sampleRate * duracao);
    const buffer = contexto.createBuffer(1, amostras, contexto.sampleRate);
    const dados = buffer.getChannelData(0);
    for (let i = 0; i < amostras; i++) {
        dados[i] = Math.random() * 2 - 1;
    }
    const fonte = contexto.createBufferSource();
    fonte.buffer = buffer;
    const filtro = contexto.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = freq;
    fonte.connect(filtro).connect(envelope(inicio, duracao, volume));
    fonte.start(inicio);
}

/** O "toc" da pedra: chiado curto mais uma nota grave que cai. */
export function tocPedra(atraso = 0) {
    ruido({ atraso });
    nota({ freq: 320, freqFinal: 140, atraso, duracao: 0.06, volume: 0.25 });
}

// Cada som do jogo. As notas usam frequências da escala de dó
// (523 Hz = dó, 659 = mi, 784 = sol, 1047 = dó agudo).
export const SONS = {
    // Início de partida (nova ou continuada): escadinha suave subindo
    // e um "plim" no fim, como a abertura de um jogo antigo.
    inicio: () => {
        [392, 523, 659].forEach((freq, i) => nota({ freq, atraso: i * 0.08, duracao: 0.08, tipo: "triangle", volume: 0.4 }));
        nota({ freq: 784, atraso: 0.24, duracao: 0.3, tipo: "triangle", volume: 0.4 });
        nota({ freq: 1568, atraso: 0.24, duracao: 0.15, volume: 0.08 });
    },
    // Pedra colocada.
    pedra: () => tocPedra(),
    // Captura: o toc da pedra e uma escadinha subindo.
    captura: () => {
        tocPedra();
        [659, 880, 1319].forEach((freq, i) => nota({ freq, atraso: 0.05 + i * 0.06, duracao: 0.07, volume: 0.2 }));
    },
    // Jogada proibida: dois "buh" graves.
    proibida: () => {
        nota({ freq: 196, duracao: 0.1, volume: 0.3 });
        nota({ freq: 147, atraso: 0.12, duracao: 0.18, volume: 0.3 });
    },
    // Passar a vez: duas notas suaves descendo.
    passe: () => {
        nota({ freq: 523, duracao: 0.08, tipo: "triangle", volume: 0.4 });
        nota({ freq: 392, atraso: 0.09, duracao: 0.12, tipo: "triangle", volume: 0.4 });
    },
    // Fim dos lances (dois passes): "dim-dom" para começar a contagem.
    fim: () => {
        nota({ freq: 784, duracao: 0.2, tipo: "triangle", volume: 0.45 });
        nota({ freq: 523, atraso: 0.2, duracao: 0.4, tipo: "triangle", volume: 0.45 });
    },
    // Resultado final (contagem aceita ou desistência): fanfarra.
    vitoria: () => {
        [523, 659, 784].forEach((freq, i) => nota({ freq, atraso: i * 0.1, duracao: 0.09, volume: 0.22 }));
        nota({ freq: 1047, atraso: 0.3, duracao: 0.45, volume: 0.22 });
        nota({ freq: 262, atraso: 0.3, duracao: 0.45, tipo: "triangle", volume: 0.45 });
    },
    // Desfazer: uma nota escorregando para baixo, como "voltar a fita".
    desfazer: () => nota({ freq: 660, freqFinal: 220, duracao: 0.1, volume: 0.18 }),
    // Marcar grupo morto, concordar, continuar: um tique curtinho.
    marcar: () => nota({ freq: 1047, duracao: 0.04, volume: 0.15 }),
    // Letra aparecendo no balão do Mestre: "blip" bem curto e baixo, com
    // a altura variando um pouco (parece uma voz).
    letra: () => nota({ freq: 520 + Math.random() * 160, duracao: 0.03, volume: 0.07 })
};

/** @typedef {keyof typeof SONS} NomeDoSom */

// Toca o som "nome" (uma chave de SONS), a não ser que esteja no mudo.
// Se o navegador não tiver Web Audio, fica em silêncio sem dar erro.
/** @param {NomeDoSom} nome */
export function tocarSom(nome) {
    if (mudo || !SONS[nome]) {
        return;
    }
    // Antes do primeiro clique ou tecla na página, o navegador não deixa
    // tocar nada (por exemplo, o balão do Mestre escrevendo sozinho ao
    // abrir a página): fica em silêncio, sem guardar sons para depois.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
        return;
    }
    try {
        if (!prepararAudio() || !contextoAudio) {
            return;
        }
        // Contexto ainda "acordando": toca assim que ele estiver rodando,
        // em vez de agendar as notas num relógio que ainda está parado.
        // Se demorar demais, o som já perdeu a hora e é deixado de lado.
        if (contextoAudio.state === "running") {
            SONS[nome]();
        } else {
            const pedido = performance.now();
            contextoAudio.resume()
                .then(() => {
                    if (performance.now() - pedido < 300) {
                        SONS[nome]();
                    }
                })
                .catch(() => {});
        }
    } catch {
        // Som é enfeite: se algo falhar, o jogo segue sem ele.
    }
}

// Deixa o áudio pronto logo no primeiro toque na página (mouse, dedo ou
// tecla), antes do clique terminar. Sem isso, o primeiro som de cada
// página saía com um atrasinho: o navegador só liga o áudio depois de
// uma ação do jogador, e ligar leva um tempo. Um som mudo de 1 amostra
// "destrava" a saída de áudio. No mudo não prepara nada.
export function aquecerAudio() {
    // No mudo, ou com o áudio já rodando, não há o que preparar.
    if (mudo || contextoAudio?.state === "running") {
        return;
    }
    try {
        if (prepararAudio() && contextoAudio) {
            const fonte = contextoAudio.createBufferSource();
            fonte.buffer = contextoAudio.createBuffer(1, 1, contextoAudio.sampleRate);
            fonte.connect(contextoAudio.destination);
            fonte.start();
        }
    } catch {
        // Sem áudio: nada a preparar.
    }
}

for (const tipo of ["pointerdown", "keydown", "touchstart"]) {
    window.addEventListener(tipo, aquecerAudio, { capture: true, passive: true });
}

// ---------------------------------------------------------------------
// Mudo
// ---------------------------------------------------------------------

// Lê a escolha do mudo salva (false se não houver ou se o localStorage
// estiver bloqueado).
export function lerMudo() {
    try {
        return localStorage.getItem(CHAVE_MUDO) === "sim";
    } catch {
        return false;
    }
}

/**
 * Liga ou desliga o mudo e guarda a escolha.
 * @param {boolean} valor
 */
export function definirMudo(valor) {
    mudo = valor;
    try {
        localStorage.setItem(CHAVE_MUDO, valor ? "sim" : "nao");
    } catch {
        // Sem localStorage: vale só até fechar a página.
    }
    mostrarBotaoSom();
}

// Atualiza o texto do botão de som (se a página tiver um).
export function mostrarBotaoSom() {
    const botao = document.getElementById("botaoSom");
    if (botao) {
        // "Efeitos" para não confundir com a música de fundo (js/musica.js),
        // que tem o próprio botão no canto da tela.
        botao.textContent = mudo ? "Efeitos: desligados" : "Efeitos: ligados";
    }
}

// Botão de som: alterna o mudo. Ao ligar, toca um tique para confirmar.
export function aoAlternarSom() {
    definirMudo(!mudo);
    tocarSom("marcar");
}

/** Liga o botão "Efeitos" da página (se houver). */
export function iniciarSons() {
    document.getElementById("botaoSom")?.addEventListener("click", aoAlternarSom);
    mostrarBotaoSom();
}
