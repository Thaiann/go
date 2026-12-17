// =====================================================================
// musica.js - Música de fundo: uma flauta chinesa (parecida com a dízi)
// tocando frases calmas na escala pentatônica, com notas de cítara
// (guzheng) de vez em quando. Tudo gerado por código com a Web Audio API,
// sem arquivos de áudio. As frases nunca se repetem: são inventadas na
// hora, a partir de regras simples (passos curtos, fim numa nota de
// repouso).
//
// Também cria o botão de ligar/desligar no canto de cima à direita, em
// todas as páginas que carregam este arquivo. A escolha fica salva.
// Uma página sem música (como a de testes) usa <body data-sem-musica>.
//
// A parte que inventa as frases (frequenciaDoGrau, criarFrase,
// duracaoDaFrase) é pura, sem som, e tem testes no testes.html.
// =====================================================================

// Gaveta do localStorage com a escolha ("sim" = ligada, "nao" = desligada).
const CHAVE_MUSICA = "jogoDeGo.musica";

// Volume geral da música (0 a 1): bem baixinho, só para dar o clima.
const VOLUME_MUSICA = 0.1;

// Escala pentatônica chinesa no modo yǔ (o "menor" das cinco notas):
// lá, dó, ré, mi, sol. Cada número é a distância em semitons do lá.
const SEMITONS_DA_ESCALA = [0, 3, 5, 7, 10];

// Nota mais grave da flauta: lá 440 Hz. Os graus vão de 0 (esse lá) até
// GRAU_MAIS_AGUDO, duas oitavas acima.
const FREQUENCIA_BASE = 440;
const GRAU_MAIS_AGUDO = 10;

// Graus de "repouso", onde uma frase pode terminar: lá e mi, em qualquer
// oitava. Terminar neles soa como fim de frase, e não como pergunta.
const GRAUS_DE_REPOUSO = [0, 3, 5, 8, 10];

// Duração de uma batida, em segundos (andamento bem calmo).
const SEGUNDOS_POR_BATIDA = 0.62;

// ---------------------------------------------------------------------
// Parte pura: inventar as frases
// ---------------------------------------------------------------------

// Frequência (Hz) de um grau da escala. Grau 0 = lá 440; cada 5 graus
// sobem uma oitava (o dobro da frequência). Aceita graus negativos (as
// notas graves da cítara).
function frequenciaDoGrau(grau, base = FREQUENCIA_BASE) {
    const oitava = Math.floor(grau / 5);
    const passo = SEMITONS_DA_ESCALA[grau - oitava * 5];
    return base * 2 ** ((oitava * 12 + passo) / 12);
}

// Sorteia um item de uma lista com pesos: [[valor, peso], ...].
function sortearComPeso(opcoes, sortear) {
    const total = opcoes.reduce((soma, [, peso]) => soma + peso, 0);
    let alvo = sortear() * total;
    for (const [valor, peso] of opcoes) {
        alvo -= peso;
        if (alvo < 0) {
            return valor;
        }
    }
    return opcoes.at(-1)[0];
}

// Mantém um grau dentro da extensão da flauta (0 a GRAU_MAIS_AGUDO).
const limitarGrau = grau => Math.max(0, Math.min(GRAU_MAIS_AGUDO, grau));

// Inventa uma frase da flauta. "sortear" devolve números entre 0 e 1
// (Math.random no jogo; um sorteador com semente nos testes). "inicio" é
// o grau onde a frase começa (perto de onde a anterior terminou).
// Devolve uma lista de notas { grau, batidas, deslizar, enfeite }:
// - deslizar: a nota "escorrega" da anterior até ela (glissando, muito
//   comum na flauta chinesa);
// - enfeite: uma notinha rápida logo acima, antes da nota (ornamento).
// Regras: passos de no máximo 2 graus, sem sair da extensão, e a última
// nota é longa e cai num grau de repouso.
function criarFrase(sortear, inicio = 5) {
    const quantas = 4 + Math.floor(sortear() * 5); // de 4 a 8 notas
    const notas = [];
    let grau = limitarGrau(inicio);
    for (let i = 0; i < quantas; i++) {
        if (i > 0) {
            const passo = sortearComPeso([[-2, 1], [-1, 3], [0, 0.5], [1, 3], [2, 1]], sortear);
            // Perto das pontas, a melodia volta para o meio.
            grau = limitarGrau(grau <= 1 ? grau + Math.abs(passo) : grau >= GRAU_MAIS_AGUDO - 1 ? grau - Math.abs(passo) : grau + passo);
        }
        const anterior = notas.at(-1);
        notas.push({
            grau,
            batidas: sortearComPeso([[0.5, 2], [1, 4], [1.5, 2], [2, 1]], sortear),
            deslizar: anterior !== undefined && Math.abs(anterior.grau - grau) === 1 && sortear() < 0.3,
            enfeite: grau < GRAU_MAIS_AGUDO && sortear() < 0.15
        });
    }
    // Fim da frase: o grau de repouso mais perto da última nota, longo.
    const ultima = notas.at(-1);
    const repouso = GRAUS_DE_REPOUSO.reduce((melhor, g) => Math.abs(g - ultima.grau) < Math.abs(melhor - ultima.grau) ? g : melhor);
    if (repouso === ultima.grau) {
        ultima.batidas = 3 + Math.floor(sortear() * 2);
    } else {
        const penultima = notas.at(-2);
        // Se o repouso fica a mais de 2 graus da nota de antes, ele entra
        // como uma nota a mais em vez de virar um salto grande.
        const passoGrande = penultima !== undefined && Math.abs(penultima.grau - repouso) > 2;
        if (passoGrande) {
            notas.push({ grau: repouso, batidas: 3, deslizar: Math.abs(ultima.grau - repouso) === 1, enfeite: false });
        } else {
            Object.assign(ultima, { grau: repouso, batidas: 3, deslizar: false });
        }
    }
    return notas;
}

// Quanto tempo (em batidas) a frase dura.
const duracaoDaFrase = frase => frase.reduce((soma, { batidas }) => soma + batidas, 0);

// ---------------------------------------------------------------------
// Som: a flauta e a cítara
// ---------------------------------------------------------------------

// Estado da música na página.
const musica = {
    ligada: lerMusicaLigada(),
    contexto: null,      // AudioContext (criado no primeiro gesto)
    saida: null,         // volume geral (faz o "fade" ao ligar/desligar)
    eco: null,           // reverberação (o som num salão de madeira)
    ruido: null,         // buffer de ruído para o sopro da flauta
    tocando: false,      // se as frases estão sendo agendadas
    timer: 0,            // setTimeout da próxima frase
    proximoInicio: 0,    // quando (no relógio do áudio) começa a próxima frase
    ultimoGrau: 5,       // onde a última frase terminou
    fontes: new Set()    // osciladores ainda tocando, para parar ao desligar
};

// Lê a escolha salva. Sem escolha, a música começa ligada.
function lerMusicaLigada() {
    try {
        return localStorage.getItem(CHAVE_MUSICA) !== "nao";
    } catch {
        return true;
    }
}

// Reverberação feita na hora: um "eco" de ruído que vai sumindo, em
// estéreo (cada lado diferente), como um salão grande e calmo.
function criarEco(contexto) {
    const segundos = 2.8;
    const tamanho = Math.ceil(contexto.sampleRate * segundos);
    const resposta = contexto.createBuffer(2, tamanho, contexto.sampleRate);
    for (let canal = 0; canal < 2; canal++) {
        const dados = resposta.getChannelData(canal);
        for (let i = 0; i < tamanho; i++) {
            dados[i] = (Math.random() * 2 - 1) * (1 - i / tamanho) ** 3;
        }
    }
    const eco = contexto.createConvolver();
    eco.buffer = resposta;
    return eco;
}

// Cria o contexto de áudio e as ligações fixas, na primeira vez.
// Devolve false se o navegador não tiver Web Audio.
function prepararMusica() {
    if (musica.contexto) {
        return true;
    }
    const Contexto = window.AudioContext ?? window.webkitAudioContext;
    if (!Contexto) {
        return false;
    }
    const contexto = new Contexto();
    const saida = contexto.createGain();
    saida.gain.value = 0;
    saida.connect(contexto.destination);
    // Metade seca e metade com eco: a flauta parece tocar ao longe.
    const eco = criarEco(contexto);
    const volumeDoEco = contexto.createGain();
    volumeDoEco.gain.value = 0.55;
    eco.connect(volumeDoEco).connect(saida);
    // Um segundo de ruído, repetido em loop, vira o sopro da flauta.
    const ruido = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate);
    const dados = ruido.getChannelData(0);
    for (let i = 0; i < dados.length; i++) {
        dados[i] = Math.random() * 2 - 1;
    }
    Object.assign(musica, { contexto, saida, eco, ruido });
    return true;
}

// Liga um nó ao som seco e ao eco.
function ligarNaSaida(no) {
    no.connect(musica.saida);
    no.connect(musica.eco);
}

// Começa e agenda o fim de uma fonte de som, guardando-a para poder
// parar tudo de uma vez ao desligar a música.
function tocarFonte(fonte, inicio, fim) {
    musica.fontes.add(fonte);
    fonte.onended = () => musica.fontes.delete(fonte);
    fonte.start(inicio);
    fonte.stop(fim);
}

// Toca uma frase inteira da flauta a partir de "inicio" (segundos no
// relógio do áudio). É uma voz só, em legato: os mesmos osciladores
// mudam de nota, e o volume dá uma "respirada" curta entre as notas,
// como a língua do flautista. Devolve a duração em segundos.
function tocarFrase(frase, inicio) {
    const { contexto } = musica;
    const batida = SEGUNDOS_POR_BATIDA;
    const duracao = duracaoDaFrase(frase) * batida;
    const fim = inicio + duracao;

    // Timbre: seno (o corpo da flauta) + um pouco de triângulo (brilho)
    // + a oitava acima bem fraquinha (o "ar" no som).
    const corpo = contexto.createOscillator();
    corpo.type = "sine";
    const brilho = contexto.createOscillator();
    brilho.type = "triangle";
    const oitava = contexto.createOscillator();
    oitava.type = "sine";
    const volumeBrilho = contexto.createGain();
    volumeBrilho.gain.value = 0.18;
    const volumeOitava = contexto.createGain();
    volumeOitava.gain.value = 0.1;

    // Vibrato: um oscilador lento (5,3 vezes por segundo) que balança a
    // afinação. Começa sem balanço em cada nota e vai crescendo.
    const vibrato = contexto.createOscillator();
    vibrato.frequency.value = 5.3;
    const fundoDoVibrato = contexto.createGain();
    fundoDoVibrato.gain.value = 0;
    vibrato.connect(fundoDoVibrato);
    fundoDoVibrato.connect(corpo.frequency);
    fundoDoVibrato.connect(brilho.frequency);

    // Sopro: ruído com filtro em volta de 2,5 kHz, bem baixinho.
    const sopro = contexto.createBufferSource();
    sopro.buffer = musica.ruido;
    sopro.loop = true;
    const filtroSopro = contexto.createBiquadFilter();
    filtroSopro.type = "bandpass";
    filtroSopro.frequency.value = 2500;
    filtroSopro.Q.value = 0.8;
    const volumeSopro = contexto.createGain();
    volumeSopro.gain.value = 0.05;

    // Envelope comum: o "fôlego" da frase inteira.
    const folego = contexto.createGain();
    folego.gain.setValueAtTime(0, inicio);
    corpo.connect(folego);
    brilho.connect(volumeBrilho).connect(folego);
    oitava.connect(volumeOitava).connect(folego);
    sopro.connect(filtroSopro).connect(volumeSopro).connect(folego);
    ligarNaSaida(folego);

    // Agenda cada nota: afinação, ataque, vibrato.
    let tempo = inicio;
    let freqAnterior = null;
    const mudarNota = (freq, quando, escorregar) => {
        for (const [osc, multiplo] of [[corpo, 1], [brilho, 1], [oitava, 2]]) {
            if (escorregar && freqAnterior) {
                osc.frequency.setValueAtTime(freqAnterior * multiplo, quando);
                osc.frequency.exponentialRampToValueAtTime(freq * multiplo, quando + 0.14);
            } else {
                osc.frequency.setValueAtTime(freq * multiplo, quando);
            }
        }
        freqAnterior = freq;
    };
    frase.forEach(({ grau, batidas, deslizar, enfeite }, i) => {
        let comeco = tempo;
        const segundos = batidas * batida;
        // Volume de cada nota: um leve crescendo até o meio da frase.
        const volume = 0.32 + 0.08 * Math.sin(Math.PI * (i + 0.5) / frase.length);
        // Respirada antes da nota (menos quando ela escorrega da anterior).
        if (i === 0) {
            folego.gain.setTargetAtTime(volume, comeco, 0.05);
        } else if (!deslizar) {
            folego.gain.setTargetAtTime(volume * 0.35, comeco - 0.04, 0.012);
            folego.gain.setTargetAtTime(volume, comeco, 0.03);
        }
        // Enfeite: notinha rápida um grau acima, tirada do tempo da nota.
        if (enfeite) {
            mudarNota(frequenciaDoGrau(grau + 1), comeco, false);
            comeco += 0.07;
        }
        const freq = frequenciaDoGrau(grau);
        mudarNota(freq, comeco, deslizar);
        // Notas longas perdem um pouco de força (o ar acabando).
        folego.gain.setTargetAtTime(volume * 0.8, comeco + 0.15, segundos * 0.6);
        // Vibrato: zero no começo da nota, crescendo depois.
        fundoDoVibrato.gain.setValueAtTime(0, comeco);
        fundoDoVibrato.gain.linearRampToValueAtTime(freq * 0.007, comeco + Math.min(0.45, segundos * 0.7));
        tempo += segundos;
    });
    // Fim da frase: o som some devagar.
    folego.gain.setTargetAtTime(0, fim - 0.1, 0.15);

    for (const fonte of [corpo, brilho, oitava, vibrato, sopro]) {
        tocarFonte(fonte, inicio, fim + 1);
    }
    return duracao;
}

// Uma nota de cítara (guzheng): corda beliscada, que começa forte e vai
// sumindo, com a afinação caindo de leve no ataque.
function tocarCitara(grau, inicio, volume = 0.22) {
    const { contexto } = musica;
    const freq = frequenciaDoGrau(grau);
    const corda = contexto.createOscillator();
    corda.type = "triangle";
    corda.frequency.setValueAtTime(freq * 1.01, inicio);
    corda.frequency.exponentialRampToValueAtTime(freq, inicio + 0.08);
    const filtro = contexto.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(freq * 6, inicio);
    filtro.frequency.exponentialRampToValueAtTime(freq * 1.5, inicio + 1.2);
    const ganho = contexto.createGain();
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.008);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 2.6);
    corda.connect(filtro).connect(ganho);
    ligarNaSaida(ganho);
    tocarFonte(corda, inicio, inicio + 2.7);
}

// Agenda a próxima frase (e as notas de cítara que a acompanham) e
// marca a hora de agendar a seguinte. Só agenda com a página visível e o
// áudio rodando, para não acumular frases enquanto a aba está escondida.
function agendarProximaFrase() {
    const { contexto } = musica;
    if (!musica.tocando || document.hidden || contexto.state !== "running") {
        musica.timer = 0;
        return;
    }
    const sortear = Math.random;
    const inicio = Math.max(contexto.currentTime + 0.1, musica.proximoInicio);
    // A frase nova começa perto de onde a outra parou (às vezes salta).
    const comeco = sortear() < 0.25 ? 2 + Math.floor(sortear() * 6) : musica.ultimoGrau + Math.round(sortear() * 2 - 1);
    const frase = criarFrase(sortear, comeco);
    const duracao = tocarFrase(frase, inicio);
    musica.ultimoGrau = frase.at(-1).grau;
    // Cítara: a nota de repouso grave no começo da frase e, às vezes,
    // a quinta acima dela logo depois (como um acorde dedilhado).
    const grave = (frase[0].grau % 5 < 3 ? 0 : 3) - 10;
    tocarCitara(grave, inicio);
    if (sortear() < 0.5) {
        tocarCitara(grave + 3, inicio + SEGUNDOS_POR_BATIDA, 0.14);
    }
    // Pausa entre frases: de 2,5 a 6 segundos de silêncio (só o eco).
    const pausa = 2.5 + sortear() * 3.5;
    // Na pausa, às vezes uma notinha solta de cítara.
    if (sortear() < 0.4) {
        tocarCitara(musica.ultimoGrau - 5, inicio + duracao + pausa * 0.5, 0.12);
    }
    musica.proximoInicio = inicio + duracao + pausa;
    // Agenda a seguinte um pouco antes da hora, para não atrasar.
    const espera = (musica.proximoInicio - contexto.currentTime - 0.8) * 1000;
    musica.timer = setTimeout(agendarProximaFrase, Math.max(100, espera));
}

// Começa a tocar (com o volume subindo devagar). Precisa ser chamado a
// partir de um gesto do jogador (clique, toque, tecla), senão o
// navegador não deixa o áudio começar.
function comecarMusica() {
    if (!musica.ligada || document.hidden) {
        return;
    }
    try {
        if (!prepararMusica()) {
            return;
        }
        const { contexto, saida } = musica;
        const continuar = () => {
            saida.gain.cancelScheduledValues(contexto.currentTime);
            saida.gain.setTargetAtTime(VOLUME_MUSICA, contexto.currentTime, 0.8);
            if (!musica.tocando) {
                musica.tocando = true;
                musica.proximoInicio = contexto.currentTime + 0.3;
            }
            if (!musica.timer) {
                agendarProximaFrase();
            }
        };
        if (contexto.state === "running") {
            continuar();
        } else {
            contexto.resume().then(continuar).catch(() => {});
        }
    } catch {
        // Música é enfeite: se algo falhar, a página segue sem ela.
    }
}

// Para de tocar: o volume desce em meio segundo e depois os sons que já
// estavam agendados são cortados. "suspender" também pausa o áudio
// (página escondida), para não gastar processamento.
function pararMusica(suspender = false) {
    musica.tocando = false;
    clearTimeout(musica.timer);
    musica.timer = 0;
    const { contexto, saida } = musica;
    if (!contexto) {
        return;
    }
    const agora = contexto.currentTime;
    saida.gain.cancelScheduledValues(agora);
    saida.gain.setTargetAtTime(0, agora, 0.15);
    for (const fonte of musica.fontes) {
        try {
            fonte.stop(agora + 0.8);
        } catch {
            // Já tinha parado.
        }
    }
    if (suspender) {
        setTimeout(() => {
            if (!musica.tocando && contexto.state === "running") {
                contexto.suspend().catch(() => {});
            }
        }, 900);
    }
}

// ---------------------------------------------------------------------
// Botão de ligar/desligar (canto de cima à direita)
// ---------------------------------------------------------------------

// Desenho do alto-falante em pixels (12x10): "#" = pintado. As ondas
// aparecem com a música ligada; o "X", com ela desligada.
const ALTO_FALANTE = [
    "...#........",
    "..##........",
    "###.#.......",
    "#...#.......",
    "#...#.......",
    "#...#.......",
    "#...#.......",
    "###.#.......",
    "..##........",
    "...#........"
];
const ONDAS = [
    "............",
    "........#...",
    "......#..#..",
    ".......#..#.",
    ".......#..#.",
    ".......#..#.",
    ".......#..#.",
    "......#..#..",
    "........#...",
    "............"
];
const XIS = [
    "............",
    "............",
    "......#...#.",
    ".......#.#..",
    "........#...",
    "........#...",
    ".......#.#..",
    "......#...#.",
    "............",
    "............"
];

// Monta um SVG com os pixels "#" das camadas dadas.
function desenhoDoBotao(ligada) {
    const camadas = [ALTO_FALANTE, ligada ? ONDAS : XIS];
    const quadrados = camadas.flatMap(camada => camada.flatMap((linha, y) =>
        [...linha].flatMap((letra, x) => letra === "#" ? [`<rect x="${x}" y="${y}" width="1" height="1"/>`] : [])));
    return `<svg viewBox="0 0 12 10" width="24" height="20" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${quadrados.join("")}</svg>`;
}

// Atualiza o desenho e os textos do botão.
function mostrarBotaoMusica() {
    const botao = document.getElementById("botaoMusica");
    if (!botao) {
        return;
    }
    const { ligada } = musica;
    botao.innerHTML = desenhoDoBotao(ligada);
    botao.setAttribute("aria-pressed", String(ligada));
    const texto = ligada ? "Música de fundo ligada (clique para desligar)" : "Música de fundo desligada (clique para ligar)";
    botao.title = texto;
    botao.setAttribute("aria-label", texto);
    botao.classList.toggle("desligada", !ligada);
}

// Clique no botão: liga ou desliga e guarda a escolha.
function aoAlternarMusica() {
    musica.ligada = !musica.ligada;
    try {
        localStorage.setItem(CHAVE_MUSICA, musica.ligada ? "sim" : "nao");
    } catch {
        // Sem localStorage: vale só até fechar a página.
    }
    musica.ligada ? comecarMusica() : pararMusica();
    mostrarBotaoMusica();
}

// Primeiro gesto na página (clique, toque, tecla): a música começa.
// Gestos no próprio botão ficam para o clique dele.
function aoPrimeiroGesto(evento) {
    if (evento.target?.closest?.("#botaoMusica")) {
        return;
    }
    if (musica.ligada && !musica.tocando) {
        comecarMusica();
    }
}

// Aba escondida: a música pausa; ao voltar, continua.
function aoMudarVisibilidade() {
    if (document.hidden) {
        if (musica.tocando) {
            pararMusica(true);
        }
    } else if (musica.ligada && navigator.userActivation?.hasBeenActive !== false && musica.contexto) {
        comecarMusica();
    }
}

window.addEventListener("load", () => {
    if (document.body.hasAttribute("data-sem-musica")) {
        return;
    }
    const botao = document.createElement("button");
    botao.id = "botaoMusica";
    botao.type = "button";
    botao.addEventListener("click", aoAlternarMusica);
    document.body.append(botao);
    mostrarBotaoMusica();
    for (const tipo of ["pointerdown", "keydown", "touchstart"]) {
        window.addEventListener(tipo, aoPrimeiroGesto, { capture: true, passive: true });
    }
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    // Se a página já recebeu um gesto (alguns navegadores guardam isso ao
    // trocar de página), tenta começar logo.
    if (navigator.userActivation?.hasBeenActive) {
        comecarMusica();
    }
});
