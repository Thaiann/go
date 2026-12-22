// @ts-check
// =====================================================================
// busca.js - Busca do adversário computador: Monte Carlo Tree Search
// (MCTS) com RAVE, sobre o motor rápido (js/motor.js).
// A cada "playout":
//   1. seleção: desce pela árvore escolhendo em cada nó o filho com a
//      melhor nota (taxa de vitória misturada com a nota RAVE);
//   2. expansão: um nó visitado pela 2ª vez ganha filhos (os lances
//      permitidos, menos tapar o próprio olho), cada um com uma "nota de
//      partida" (prior) vinda das heurísticas: capturar, salvar grupo,
//      padrão 3x3, perto do último lance (sobe); auto-atari, 1ª e 2ª
//      linhas longe de tudo (desce);
//   3. simulação: joga até o fim com a política de js/heuristicas.js e
//      conta pela regra chinesa (área), com komi;
//   4. retropropagação: soma a vitória ou derrota em cada nó do caminho
//      e, no RAVE (AMAF, "todos os lances como se fossem o primeiro"),
//      em cada filho cujo lance a mesma cor jogou mais tarde na partida.
// O RAVE faz a busca aprender rápido com poucos playouts; com muitos,
// a taxa de vitória de verdade passa a mandar (peso beta).
// Fim por dois passes dentro da árvore: conta sem as pedras mortas (js/mortas.js),
// senão uma pedra morta "salvaria" quem a perdeu. Se o adversário acabou de
// passar, o computador passa também se já ganhou de verdade: a contagem dá a
// vitória e uma busca confirma que o adversário, jogando primeiro (é ele quem
// joga depois de "Continuar jogando"), não vira a partida. Senão, a busca trata
// o passe como mais um lance, com o adversário podendo responder.
// A árvore tem um teto de nós (`maxNos`): cheia, a busca segue sem crescer.
// `buscarEmPartes` para de tempos em tempos, para o Worker (js/trabalhador.js)
// poder ouvir um cancelamento; os níveis ficam em js/niveis.js.
// O motor volta exatamente como estava quando a busca termina.
// =====================================================================

import { combinaComPadrao, criarSorteio, ehOlhoVerdadeiro, lanceDoPlayout } from "./heuristicas.js";
import { estimarPosicao, passarGanha, pedrasMortas } from "./mortas.js";
import { PASSE } from "./motor.js";
import { BRANCO, KOMI, PRETO, VAZIO } from "./regras.js";

/** @typedef {import("./motor.js").Motor} Motor */
/** @typedef {import("./regras.js").Cor} Cor */

/**
 * Quantos playouts o RAVE "vale" antes de a taxa de vitória de verdade
 * pesar o mesmo que ele (o valor do programa michi, de Petr Baudiš).
 */
export const RAVE_EQUIVALENTE = 3500;

/** Playouts da busca que confere se passar é seguro (iguais em todos os níveis). */
const PLAYOUTS_DA_CONFERENCIA = 800;

/** Passar é seguro se a chance do adversário, jogando primeiro, ficar abaixo disto. */
const CHANCE_SEGURA = 0.4;

/** Com menos playouts que isto (aparelho lento, tempo no fim), a conferência não vale e o computador joga. */
const MINIMO_DA_CONFERENCIA = 200;

/** Partidas de estimativa sem as quais o computador nem pensa em passar para ganhar. */
const MINIMO_DA_ESTIMATIVA = 64;

/** Teto padrão de nós da árvore (perto de 100 bytes cada um). */
export const MAX_NOS = 500_000;

/** Notas de partida (em playouts de mentira): cada uma soma visitas e vitórias. */
export const PRIORS = Object.freeze({
    /** Todo lance começa com 10 visitas e 5 vitórias (50%). */
    igual: 10,
    /** Capturar 1 pedra: +15 vitórias em 15 visitas. */
    capturaUma: 15,
    /** Capturar 2 ou mais pedras. */
    capturaVarias: 30,
    /** Salvar um grupo próprio que estava em atari (fica com 2+ liberdades). */
    salvar: 20,
    /** Combina com um padrão 3x3. */
    padrao: 10,
    /** Encostado (ou na diagonal) no último lance. */
    perto: 10,
    /** Auto-atari sem capturar: +10 derrotas. */
    autoAtari: 10,
    /** 1ª ou 2ª linha sem nenhuma pedra a até 3 casas: +10 derrotas. */
    beiraVazia: 10,
    /**
     * Vitórias do passe em 10 visitas (20%): ele existe em todo nó (em seki,
     * passar é o certo; quando o adversário passou, passar termina a
     * partida), mas só é olhado de verdade quando os lances ficam abaixo disso.
     */
    passe: 2,
    /** O mesmo, quando o adversário acabou de passar (50%: vale conferir se passar já ganha). */
    passeResposta: 5,
});

/** Um lance na árvore da busca. */
class No {
    /** O ponto do lance (ou PASSE; 0 na raiz). */
    lance;
    /** A cor que fez o lance (as vitórias contam para ela). @type {Cor} */
    cor;
    /** Visitas e vitórias, já com a nota de partida. */
    visitas = 0;
    vitorias = 0;
    /** Visitas e vitórias RAVE (AMAF), também com a nota de partida. */
    raveVisitas = 0;
    raveVitorias = 0;
    /** Playouts de verdade que passaram por aqui (sem a nota de partida). */
    reais = 0;
    /** Os filhos, ou null enquanto o nó não foi expandido. @type {No[] | null} */
    filhos = null;

    /**
     * @param {number} lance
     * @param {Cor} cor
     */
    constructor(lance, cor) {
        this.lance = lance;
        this.cor = cor;
    }

    /**
     * Soma uma nota de partida: `visitas` playouts de mentira, dos quais
     * `vitorias` ganhos, na taxa normal e no RAVE.
     * @param {number} visitas
     * @param {number} vitorias
     */
    somarPrior(visitas, vitorias) {
        this.visitas += visitas;
        this.vitorias += vitorias;
        this.raveVisitas += visitas;
        this.raveVitorias += vitorias;
    }

    /** A nota usada na seleção: taxa de vitória misturada com a do RAVE. */
    get nota() {
        const taxa = this.vitorias / this.visitas;
        if (this.raveVisitas === 0) {
            return taxa;
        }
        const taxaRave = this.raveVitorias / this.raveVisitas;
        const beta = this.raveVisitas / (this.raveVisitas + this.visitas + this.visitas * this.raveVisitas / RAVE_EQUIVALENTE);
        return beta * taxaRave + (1 - beta) * taxa;
    }
}

/**
 * @typedef {object} OpcoesDaBusca
 * @property {number} [playouts] Máximo de playouts (padrão 1.000).
 * @property {number} [milissegundos] Tempo máximo (padrão: sem limite de tempo).
 * @property {number} [komi] Pontos do branco (padrão KOMI, 7,5).
 * @property {number} [semente] Semente do sorteio (padrão 1): mesma semente, mesmo lance.
 * @property {() => number} [agora] Relógio em ms (padrão performance.now).
 * @property {number} [maxNos] Teto de nós da árvore (padrão MAX_NOS).
 * @property {number} [quantosMelhores] Tamanho da lista `melhores` (padrão 5).
 * @property {boolean} [tudoVivo] A contagem não tira pedras mortas (padrão false):
 *     depois de uma discordância na contagem, só sai do tabuleiro o que for capturado.
 * @property {number} [fatia] Em `buscarEmPartes`: ms de trabalho entre duas pausas (padrão 20).
 */

/**
 * @typedef {object} LanceAvaliado
 * @property {number} ponto Ponto do motor, ou PASSE.
 * @property {number} linha -1 no passe.
 * @property {number} coluna -1 no passe.
 * @property {number} visitas Playouts de verdade por este lance.
 * @property {number} taxa Chance de vitória estimada para quem joga (0 a 1), só
 *     dos playouts de verdade (sem a nota de partida).
 */

/**
 * @typedef {LanceAvaliado & { playouts: number, nos: number, melhores: LanceAvaliado[] }} ResultadoDaBusca
 * O lance escolhido (o mais visitado), quantos playouts a busca fez, quantos
 * nós a árvore teve e os lances mais visitados (até `quantosMelhores`).
 */

/**
 * Procura o melhor lance para a cor da vez no motor.
 * @param {Motor} motor Volta como estava no fim.
 * @param {OpcoesDaBusca} [opcoes]
 * @returns {ResultadoDaBusca}
 */
export function buscar(motor, opcoes = {}) {
    const busca = buscarEmPartes(motor, { ...opcoes, fatia: Infinity });
    let passo = busca.next();
    while (!passo.done) {
        passo = busca.next();
    }
    return passo.value;
}

/**
 * A mesma busca, em partes: a cada `fatia` ms de trabalho ela para num
 * `yield`, com o motor na posição de partida. Quem chama continua com
 * `next()` ou abandona a busca.
 * @param {Motor} motor Volta como estava no fim (e em cada pausa).
 * @param {OpcoesDaBusca} [opcoes]
 * @returns {Generator<void, ResultadoDaBusca, void>}
 */
export function* buscarEmPartes(motor, opcoes = {}) {
    const {
        playouts = 1000,
        milissegundos = Infinity,
        komi = KOMI,
        semente = 1,
        agora = () => performance.now(),
        maxNos = MAX_NOS,
        quantosMelhores = 5,
        fatia = 20,
        tudoVivo = false,
    } = opcoes;
    const sortear = criarSorteio(semente);
    const inicio = motor.lances;
    const limiteDoPlayout = 3 * motor.tamanho * motor.tamanho;
    const comeco = agora();
    const fimDoTempo = comeco + milissegundos;

    // Sequência de lances de cada playout (árvore + simulação), para o RAVE.
    let sequencia = new Int32Array(limiteDoPlayout + 64);
    /** Para cada ponto, a cor que jogou nele primeiro (a partir de um nó). */
    const primeiroDono = new Uint8Array(motor.total);
    /** Marca de geração de `primeiroDono` (para não limpar o array a cada playout). */
    const marcaDoDono = new Uint32Array(motor.total);
    let geracao = 0;

    const vezDaRaiz = motor.vez;
    // A partida já acabou (dois passes): não há o que procurar.
    if (motor.fim) {
        return { ponto: PASSE, linha: -1, coluna: -1, visitas: 0, taxa: 0, playouts: 0, nos: 0, melhores: [] };
    }

    /** As pedras mortas da posição da raiz, estimadas só se fizerem falta (contagem prudente para quem joga). @type {Uint8Array | null} */
    let mortas = tudoVivo ? new Uint8Array(motor.total) : null;
    /** A estimativa gasta no máximo 1/4 do tempo (é a única parte sem pausa). */
    const estimar = () => estimarPosicao(motor, undefined, () => agora() < comeco + milissegundos / 4);
    // O adversário passou e a partida já é nossa com folga: passar a termina ganha.
    if (motor.passesSeguidos === 1) {
        const estimativa = estimar();
        mortas ??= pedrasMortas(motor, vezDaRaiz, estimativa);
        const ganhaNaContagem = !tudoVivo || (motor.saldoDeArea() > komi ? PRETO : BRANCO) === vezDaRaiz;
        if (ganhaNaContagem && estimativa.playouts >= MINIMO_DA_ESTIMATIVA && passarGanha(motor, vezDaRaiz, komi, estimativa)) {
            const chanceDoAdversario = yield* chanceSePassar(motor, { milissegundos: fimDoTempo - agora(), komi, agora, fatia, tudoVivo });
            if (chanceDoAdversario < CHANCE_SEGURA) {
                // Vale pela busca toda, para pesar na soma dos Workers.
                const visitas = Number.isFinite(playouts) ? playouts : PLAYOUTS_DA_CONFERENCIA;
                const passe = { ponto: PASSE, linha: -1, coluna: -1, visitas, taxa: 1 - chanceDoAdversario };
                return { ...passe, playouts: visitas, nos: 0, melhores: [passe] };
            }
        }
    }
    // Durante a busca o passe do adversário não conta: se o computador passar,
    // o adversário ainda responde. (Volta ao valor certo nas pausas e no fim.)
    const passesAntes = motor.passesSeguidos;
    motor.passesSeguidos = 0;

    const raiz = new No(0, vezDaRaiz === PRETO ? BRANCO : PRETO);
    let nos = expandir(motor, raiz);
    /** Vitórias da nota de partida de cada lance da raiz (fora da taxa devolvida). */
    const vitoriasDePartida = new Map(raiz.filhos?.map(filho => [filho, filho.vitorias]));

    let feitos = 0;
    /** @type {No[]} */
    const caminho = [];
    let proximaPausa = comeco + fatia;
    while (feitos < playouts) {
        // O relógio só é lido a cada 16 playouts.
        if (feitos % 16 === 0) {
            const momento = agora();
            // Os 16 primeiros saem sempre: sem nenhum, o lance seria só palpite.
            if (feitos > 0 && momento >= fimDoTempo) {
                break;
            }
            if (momento >= proximaPausa) {
                motor.passesSeguidos = passesAntes;
                yield;
                motor.passesSeguidos = 0;
                proximaPausa = agora() + fatia;
            }
        }
        // Uma raiz só com o passe: não há o que procurar.
        if (raiz.filhos?.length === 1 && raiz.filhos[0].lance === PASSE) {
            break;
        }
        caminho.length = 0;
        caminho.push(raiz);
        let tamanhoDaSequencia = 0;
        let no = raiz;

        // 1 e 2. Seleção e expansão.
        while (no.filhos && !motor.fim) {
            const filho = escolherFilho(no.filhos, sortear);
            if (filho.lance === PASSE) {
                motor.passar();
            } else if (!motor.jogar(filho.lance)) {
                // Não deve acontecer (o mesmo caminho dá a mesma partida);
                // por segurança, o lance perde e o playout para aqui.
                filho.somarPrior(1000, 0);
                break;
            }
            if (tamanhoDaSequencia >= sequencia.length) {
                const maior = new Int32Array(sequencia.length * 2);
                maior.set(sequencia);
                sequencia = maior;
            }
            sequencia[tamanhoDaSequencia++] = filho.lance;
            caminho.push(filho);
            no = filho;
            if (no.filhos === null && no.reais >= 1 && nos < maxNos && !motor.fim) {
                nos += expandir(motor, no);
            }
        }

        // Dois passes dentro da árvore: a contagem é sem as pedras mortas da
        // raiz. A 1ª vez volta à raiz para estimá-las e refaz o caminho.
        const fimNaArvore = motor.fim;
        if (fimNaArvore && !mortas) {
            while (motor.lances > inicio) {
                motor.desfazer();
            }
            mortas = pedrasMortas(motor, vezDaRaiz, estimar());
            for (let k = 0; k < tamanhoDaSequencia; k++) {
                sequencia[k] === PASSE ? motor.passar() : motor.jogar(sequencia[k]);
            }
        }

        // 3. Simulação até o fim (ou até o limite de lances).
        const antesDaSimulacao = motor.lances;
        while (!motor.fim && motor.lances - antesDaSimulacao < limiteDoPlayout) {
            if (tamanhoDaSequencia >= sequencia.length) {
                const maior = new Int32Array(sequencia.length * 2);
                maior.set(sequencia);
                sequencia = maior;
            }
            sequencia[tamanhoDaSequencia++] = lanceDoPlayout(motor, sortear);
        }
        // Empate (só com komi inteiro) conta para o branco.
        const vencedor = motor.saldoDeArea(fimNaArvore && mortas ? mortas : undefined) - komi > 0 ? PRETO : BRANCO;

        // 4. Retropropagação. A cor de cada lance da sequência alterna a
        //    partir da vez da raiz (a busca nunca faz dois lances seguidos
        //    da mesma cor).
        if (++geracao === 0xffffffff) {
            marcaDoDono.fill(0);
            geracao = 1;
        }
        for (let k = tamanhoDaSequencia - 1; k >= 0; k--) {
            const ponto = sequencia[k];
            if (ponto > 0) {
                primeiroDono[ponto] = k % 2 === 0 ? vezDaRaiz : (vezDaRaiz === PRETO ? BRANCO : PRETO);
                marcaDoDono[ponto] = geracao;
            }
            // Os filhos do nó caminho[k] são os lances da posição k da
            // sequência em diante: atualiza o RAVE deles.
            const pai = caminho[k];
            if (pai?.filhos) {
                for (const filho of pai.filhos) {
                    if (filho.lance > 0 && marcaDoDono[filho.lance] === geracao && primeiroDono[filho.lance] === filho.cor) {
                        filho.raveVisitas++;
                        if (vencedor === filho.cor) {
                            filho.raveVitorias++;
                        }
                    }
                }
            }
        }
        for (const passou of caminho) {
            passou.visitas++;
            passou.reais++;
            if (vencedor === passou.cor) {
                passou.vitorias++;
            }
        }

        // O motor volta à posição da raiz.
        while (motor.lances > inicio) {
            motor.desfazer();
        }
        feitos++;
    }
    motor.passesSeguidos = passesAntes;

    const filhos = [...(raiz.filhos ?? [])].sort((a, b) => b.reais - a.reais || b.nota - a.nota);
    /** @param {No} filho @returns {LanceAvaliado} */
    const avaliado = filho => ({
        ponto: filho.lance,
        linha: filho.lance === PASSE ? -1 : motor.linhaDe(filho.lance),
        coluna: filho.lance === PASSE ? -1 : motor.colunaDe(filho.lance),
        visitas: filho.reais,
        taxa: filho.reais > 0 ? (filho.vitorias - (vitoriasDePartida.get(filho) ?? 0)) / filho.reais : 0,
    });
    const melhores = filhos.slice(0, quantosMelhores).map(avaliado);
    const escolhido = melhores[0] ?? { ponto: PASSE, linha: -1, coluna: -1, visitas: 0, taxa: 0 };
    return { ...escolhido, playouts: feitos, nos, melhores };
}

/**
 * A chance de vitória do adversário se a cor da vez passar e ele puder jogar.
 * A semente é fixa, para os Workers concordarem. Sem playouts suficientes, 1.
 * @param {Motor} motor Volta como estava (e em cada pausa).
 * @param {OpcoesDaBusca} opcoes Tempo, komi, relógio, fatia e tudoVivo.
 * @returns {Generator<void, number, void>}
 */
function* chanceSePassar(motor, opcoes) {
    const passar = () => {
        motor.passar();
        motor.passesSeguidos = 0;
    };
    passar();
    const busca = buscarEmPartes(motor, { ...opcoes, playouts: PLAYOUTS_DA_CONFERENCIA });
    let passo = busca.next();
    while (!passo.done) {
        motor.desfazer();
        yield;
        passar();
        passo = busca.next();
    }
    motor.desfazer();
    const { taxa, playouts } = passo.value;
    return playouts < MINIMO_DA_CONFERENCIA ? 1 : taxa;
}

/**
 * O filho com a melhor nota; o empate é decidido pelo sorteio (começa a
 * olhar num filho sorteado).
 * @param {No[]} filhos
 * @param {() => number} sortear
 */
function escolherFilho(filhos, sortear) {
    const quantos = filhos.length;
    const comeco = Math.floor(sortear() * quantos);
    let melhor = filhos[comeco];
    let melhorNota = melhor.nota;
    for (let passo = 1; passo < quantos; passo++) {
        let indice = comeco + passo;
        if (indice >= quantos) {
            indice -= quantos;
        }
        const nota = filhos[indice].nota;
        if (nota > melhorNota) {
            melhor = filhos[indice];
            melhorNota = nota;
        }
    }
    return melhor;
}

/**
 * Cria os filhos do nó (a posição atual do motor): todo lance permitido
 * da cor da vez que não tapa o próprio olho, com a nota de partida.
 * Mais o passe, sempre (nota de partida baixa: PRIORS.passe).
 * @param {Motor} motor
 * @param {No} no
 * @returns {number} Quantos filhos criou.
 */
function expandir(motor, no) {
    const cor = motor.vez;
    /** @type {No[]} */
    const filhos = [];
    for (let ponto = 0; ponto < motor.total; ponto++) {
        if (motor.cor(ponto) !== VAZIO || ehOlhoVerdadeiro(motor, ponto, cor)) {
            continue;
        }
        const filho = notaDePartida(motor, ponto);
        if (filho) {
            filhos.push(filho);
        }
    }
    // O passe está sempre entre os filhos, com nota de partida baixa.
    const passe = new No(PASSE, cor);
    passe.somarPrior(PRIORS.igual, motor.passesSeguidos === 1 ? PRIORS.passeResposta : PRIORS.passe);
    filhos.push(passe);
    no.filhos = filhos;
    return filhos.length;
}

/** Liberdades de trabalho da nota de partida. */
const liberdadesDeTrabalho = new Int32Array(2);

/**
 * O filho do lance no ponto com a nota de partida, ou null se o lance não
 * é permitido. Joga e desfaz.
 * @param {Motor} motor
 * @param {number} ponto
 * @returns {No | null}
 */
export function notaDePartida(motor, ponto) {
    const cor = motor.vez;
    const direcoes = motor.direcoes;

    // Antes do lance: algum grupo próprio encostado está em atari?
    let grupoEmPerigo = false;
    for (const direcao of direcoes) {
        const vizinho = ponto + direcao;
        grupoEmPerigo ||= motor.cor(vizinho) === cor && motor.liberdadesEm(vizinho, liberdadesDeTrabalho, 2) === 1;
    }
    const padrao = combinaComPadrao(motor, ponto);
    const ultimo = motor.ultimo;
    const perto = ultimo > 0 && Math.abs(motor.linhaDe(ultimo) - motor.linhaDe(ponto)) <= 1 && Math.abs(motor.colunaDe(ultimo) - motor.colunaDe(ponto)) <= 1;

    const capturasAntes = motor.capturas[cor];
    if (!motor.jogar(ponto)) {
        return null;
    }
    const capturadas = motor.capturas[cor] - capturasAntes;
    const liberdadesDepois = motor.liberdadesEm(ponto, liberdadesDeTrabalho, 2);
    motor.desfazer();

    const filho = new No(ponto, cor);
    filho.somarPrior(PRIORS.igual, PRIORS.igual / 2);
    if (capturadas > 0) {
        const nota = capturadas === 1 ? PRIORS.capturaUma : PRIORS.capturaVarias;
        filho.somarPrior(nota, nota);
    }
    if (grupoEmPerigo && liberdadesDepois >= 2) {
        filho.somarPrior(PRIORS.salvar, PRIORS.salvar);
    }
    if (padrao) {
        filho.somarPrior(PRIORS.padrao, PRIORS.padrao);
    }
    if (perto) {
        filho.somarPrior(PRIORS.perto, PRIORS.perto);
    }
    if (capturadas === 0 && liberdadesDepois < 2) {
        filho.somarPrior(PRIORS.autoAtari, 0);
    }
    // 1ª e 2ª linhas longe de qualquer pedra: quase sempre lance perdido.
    const linha = motor.linhaDe(ponto);
    const coluna = motor.colunaDe(ponto);
    const naBeira = Math.min(linha, coluna, motor.tamanho - 1 - linha, motor.tamanho - 1 - coluna) <= 1;
    if (naBeira && !temPedraPerto(motor, linha, coluna, 3)) {
        filho.somarPrior(PRIORS.beiraVazia, 0);
    }
    return filho;
}

/**
 * Diz se há alguma pedra a até `distancia` casas (distância em "passos de
 * torre", |Δlinha| + |Δcoluna|) do ponto.
 * @param {Motor} motor
 * @param {number} linha
 * @param {number} coluna
 * @param {number} distancia
 */
function temPedraPerto(motor, linha, coluna, distancia) {
    for (let dl = -distancia; dl <= distancia; dl++) {
        const resto = distancia - Math.abs(dl);
        for (let dc = -resto; dc <= resto; dc++) {
            const l = linha + dl;
            const c = coluna + dc;
            if (l >= 0 && c >= 0 && l < motor.tamanho && c < motor.tamanho) {
                const casa = motor.cor(motor.ponto(l, c));
                if (casa === PRETO || casa === BRANCO) {
                    return true;
                }
            }
        }
    }
    return false;
}
