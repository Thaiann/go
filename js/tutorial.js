// @ts-check
// =====================================================================
// tutorial.js - A LÓGICA das lições e do Mestre como adversário.
// Não desenha nada: monta as posições das lições (dados em
// js/licoes.js), confere se o jogador cumpriu cada objetivo com as
// regras de verdade (js/regras.js) e escolhe os lances do Mestre na
// partida contra ele. A tela fica em js/telalicoes.js.
// =====================================================================

import { comentarLance, dicaPara, liberdadesEm, simularLance } from "./analise.js";
import { LICOES } from "./licoes.js";
/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */
/** @typedef {import("./licoes.js").Exercicio} Exercicio */
/** @typedef {import("./licoes.js").Passo} Passo */
/** @typedef {import("./licoes.js").Meta} Meta */
/** @typedef {import("./licoes.js").Fala} Fala */
/** @typedef {import("./licoes.js").Ponto} Ponto */
/** @typedef {import("./licoes.js").Licao} Licao */
/** @typedef {import("./mestre.js").Fala} FalaCompleta */
/** @typedef {import("./analise.js").Comentario} Comentario */

/**
 * O andamento de um exercício aberto.
 * @typedef {object} EstadoDoExercicio
 * @property {Exercicio} exercicio Os dados do exercício (licoes.js).
 * @property {Jogo} jogo O tabuleiro do exercício.
 * @property {Cor} cor A cor do jogador (o Mestre fica com a outra).
 * @property {number} passo O passo que o jogador está fazendo.
 * @property {boolean} concluido Todos os passos foram cumpridos.
 */

/**
 * Uma ação do jogador na lição.
 * @typedef {{ tipo: "ponto", linha: number, coluna: number }
 *   | { tipo: "passe" }
 *   | { tipo: "resposta", indice: number }} AcaoNaLicao
 */

/**
 * O que acontece depois de uma ação na lição.
 * @typedef {object} ResultadoDaAcao
 * @property {boolean | null} certo true (cumpriu o passo), false (errou) ou null (nada a dizer).
 * @property {Fala[]} falas O que o Mestre diz.
 * @property {string} motivo O motivo das regras, quando a jogada foi recusada.
 */

/** @typedef {(fala?: Fala, motivo?: string) => ResultadoDaAcao} Errou */
/** @typedef {(motivo?: string) => ResultadoDaAcao} Acertou */

/** @typedef {"mestre" | "aprendiz"} NivelDoMestre */

/**
 * Uma resposta da pergunta do placar.
 * @typedef {{ texto: string, certa: boolean, erro?: Fala }} OpcaoDoPlacar
 */

/**
 * Uma área vazia: quantos pontos tem e quais cores encostam nela.
 * @typedef {{ tamanho: number, cores: Set<Cor> }} AreaVazia
 */

import { BRANCO, KOMI, PRETO, VAZIO, calcularPontos, chaveDe, criarGrade, criarJogo, desfazer, formatarPontos, grupoDe, jogar, marcarGrupoMorto, nomeDaCor, outraCor, passar, vidaGarantida, vizinhos } from "./regras.js";

// ---------------------------------------------------------------------
// 1. Montar um exercício
// ---------------------------------------------------------------------

// "preto"/"branco" (como está nos dados) para a cor.
/** @type {(texto: string) => Cor} */
export const corDoTexto = texto => texto === "branco" ? BRANCO : PRETO;

// Monta o jogo do exercício: o desenho, a vez e os lances de antes
// (feitos com as regras, para o ko ficar certo). Sempre 9x9.
/**
 * @param {Partial<Pick<Exercicio, "desenho" | "vez" | "lancesAntes">>} exercicio
 * @returns {Jogo}
 */
export function montarExercicio({ desenho = [], vez = "preto", lancesAntes = [] }) {
    const jogo = criarJogo(9);
    desenho.forEach((texto, linha) => {
        [...texto].forEach((letra, coluna) => {
            if (letra === "X" || letra === "O") {
                jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : BRANCO;
            }
        });
    });
    jogo.vez = corDoTexto(vez);
    for (const [linha, coluna] of lancesAntes) {
        const motivo = jogar(jogo, linha, coluna);
        if (motivo !== "") {
            throw new Error(`Lance de antes ${linha},${coluna} não é permitido: ${motivo}`);
        }
    }
    return jogo;
}

// Começa um exercício. O jogador fica com a cor da vez (depois dos
// lances de antes); o Mestre, com a outra.
/**
 * @param {Exercicio} exercicio
 * @returns {EstadoDoExercicio}
 */
export function iniciarExercicio(exercicio) {
    const jogo = montarExercicio(exercicio);
    return { exercicio, jogo, cor: jogo.vez, passo: 0, concluido: false };
}

// O passo que o jogador está fazendo agora (undefined se acabou).
/** @type {(estado: EstadoDoExercicio) => Passo | undefined} */
export const passoAtual = estado => estado.exercicio.passos[estado.passo];

// ---------------------------------------------------------------------
// 2. Conferir as ações do jogador
// ---------------------------------------------------------------------

// Falas usadas quando o passo não tem uma fala própria.
/** @type {FalaCompleta} */
export const FALA_ERRO_PADRAO = { texto: "Ainda não é isso. Leia o objetivo embaixo do tabuleiro e tente de novo.", expressao: "preocupado" };
/** @type {FalaCompleta} */
export const FALA_NAO_PASSE = { texto: "Ainda não é hora de passar a vez: ainda há o que fazer no tabuleiro. Leia o objetivo.", expressao: "preocupado" };
/** @type {FalaCompleta} */
export const FALA_HORA_DE_PASSAR = { texto: "Aqui não há mais nada a ganhar no tabuleiro. Clique em Passar a vez.", pose: "apontando" };
/** @type {FalaCompleta} */
export const FALA_ESCOLHA = { texto: "Escolha uma das respostas embaixo do tabuleiro.", pose: "apontando" };

// Fala do Mestre para uma jogada que as regras recusaram.
/** @type {(motivo: string) => FalaCompleta} */
export const falaDoMotivo = motivo => ({ texto: `Bù xíng, não pode. ${motivo}`, expressao: "preocupado" });

// Faz uma ação do jogador na lição e diz se ele acertou.
// "acao" é { tipo: "ponto", linha, coluna } (clique no tabuleiro),
// { tipo: "passe" } ou { tipo: "resposta", indice } (pergunta do placar).
// Devolve { certo, falas, motivo }:
//   certo: true (cumpriu o passo), false (errou) ou null (nada a dizer);
//   falas: o que o Mestre diz;
//   motivo: o motivo das regras, quando a jogada foi recusada.
// Um lance errado é desfeito na hora: o tabuleiro volta a como estava.
/**
 * @param {EstadoDoExercicio} estado
 * @param {AcaoNaLicao} acao
 * @returns {ResultadoDaAcao}
 */
export function agirNaLicao(estado, acao) {
    const passo = passoAtual(estado);
    if (estado.concluido || passo === undefined) {
        return { certo: null, falas: [], motivo: "" };
    }
    const { meta } = passo;
    const { jogo } = estado;
    /** @type {Errou} */
    const errou = (fala = passo.erro ?? FALA_ERRO_PADRAO, motivo = "") => ({ certo: false, falas: [fala], motivo });
    /** @type {Acertou} */
    const acertou = (motivo = "") => cumprirPasso(estado, motivo);

    if (acao.tipo === "passe") {
        if (meta.tipo !== "passar") {
            return errou(FALA_NAO_PASSE);
        }
        passar(jogo);
        return acertou();
    }

    if (acao.tipo === "resposta") {
        if (meta.tipo !== "placar") {
            return { certo: null, falas: [], motivo: "" };
        }
        const opcao = opcoesDoPlacar(jogo)[acao.indice];
        return opcao?.certa ? acertou() : errou(opcao?.erro);
    }

    // Daqui para baixo: clique num ponto do tabuleiro.
    const { linha, coluna } = acao;
    switch (meta.tipo) {
        case "placar":
            return errou(FALA_ESCOLHA);
        case "passar":
            return errou(passo.erro ?? FALA_HORA_DE_PASSAR);
        case "marcarMortos":
            return marcarNaLicao(estado, linha, coluna, errou, acertou);
        case "proibida": {
            const [pl, pc] = meta.ponto;
            if (linha !== pl || coluna !== pc) {
                return errou();
            }
            const motivo = jogar(jogo, linha, coluna);
            if (motivo === "") {
                // Não deveria acontecer com os dados certos: desfaz.
                desfazer(jogo);
                return errou();
            }
            return motivo.includes(meta.motivo) ? acertou(motivo) : errou(falaDoMotivo(motivo), motivo);
        }
        default: {
            const capturasAntes = jogo.capturas[estado.cor];
            const motivo = jogar(jogo, linha, coluna);
            if (motivo !== "") {
                return errou(falaDoMotivo(motivo), motivo);
            }
            if (cumpriuMeta(meta, jogo, estado.cor, linha, coluna, jogo.capturas[estado.cor] - capturasAntes)) {
                return acertou();
            }
            desfazer(jogo);
            return errou(passo.errosEm?.[chaveDe(linha, coluna)]);
        }
    }
}

// O lance já feito em (linha, coluna) cumpriu a meta?
/**
 * @param {Meta} meta
 * @param {Jogo} jogo
 * @param {Cor} cor
 * @param {number} linha
 * @param {number} coluna
 * @param {number} capturadas Pedras capturadas pelo lance.
 * @returns {boolean}
 */
export function cumpriuMeta(meta, jogo, cor, linha, coluna, capturadas) {
    switch (meta.tipo) {
        case "jogar":
            return true;
        case "pontos":
            return meta.pontos.some(([l, c]) => l === linha && c === coluna);
        case "capturar":
            return capturadas >= meta.pedras;
        case "vida":
            return vidaGarantida(jogo, cor)[chaveDe(linha, coluna)] === true;
        default:
            return false;
    }
}

// Clique na contagem: marca (ou desmarca) o grupo. Acerta quando as
// pedras marcadas são exatamente as da meta; marcar um grupo vivo é erro
// (e a marcação é desfeita).
/**
 * @param {EstadoDoExercicio} estado
 * @param {number} linha
 * @param {number} coluna
 * @param {Errou} errou
 * @param {Acertou} acertou
 * @returns {ResultadoDaAcao}
 */
export function marcarNaLicao(estado, linha, coluna, errou, acertou) {
    const { jogo } = estado;
    const motivo = marcarGrupoMorto(jogo, linha, coluna);
    if (motivo !== "") {
        return errou(falaDoMotivo(motivo), motivo);
    }
    const { meta } = estado.exercicio.passos[estado.passo];
    const pedrasDaMeta = meta.tipo === "marcarMortos" ? meta.pedras : [];
    const alvo = new Set(pedrasDaMeta
        .flatMap(([l, c]) => grupoDe(jogo, l, c).pedras.map(([pl, pc]) => chaveDe(pl, pc))));
    if (!alvo.has(chaveDe(linha, coluna))) {
        marcarGrupoMorto(jogo, linha, coluna); // desmarca o grupo errado
        return errou();
    }
    const marcadas = Object.keys(jogo.mortas);
    return marcadas.length === alvo.size && marcadas.every(chave => alvo.has(chave))
        ? acertou()
        : { certo: null, falas: [], motivo: "" };
}

// O jogador cumpriu o passo: o Mestre elogia, responde (se o passo
// manda) e o exercício segue para o próximo passo, que o Mestre explica
// (as falas do próximo passo, se houver).
/**
 * @param {EstadoDoExercicio} estado
 * @param {string} motivo
 * @returns {ResultadoDaAcao}
 */
export function cumprirPasso(estado, motivo) {
    const passo = estado.exercicio.passos[estado.passo];
    /** @type {Fala[]} */
    const falas = [...passo.acerto];
    if (passo.meta.tipo === "placar") {
        falas.push({ texto: explicacaoDoPlacar(estado.jogo), pose: "explicando" });
    }
    responderNaLicao(estado.jogo, passo.resposta);
    estado.passo++;
    estado.concluido = estado.passo === estado.exercicio.passos.length;
    falas.push(...(passoAtual(estado)?.falas ?? []));
    return { certo: true, falas, motivo };
}

// O lance do Mestre depois de um acerto: "passe" ou o primeiro ponto
// permitido da lista.
/**
 * @param {Jogo} jogo
 * @param {Passo["resposta"]} resposta
 */
export function responderNaLicao(jogo, resposta) {
    if (resposta === "passe") {
        passar(jogo);
    } else if (Array.isArray(resposta)) {
        resposta.some(([linha, coluna]) => jogar(jogo, linha, coluna) === "");
    }
}

// ---------------------------------------------------------------------
// 3. Pergunta do placar
// ---------------------------------------------------------------------

// "Preto vence por 1,5".
/** @type {(cor: Cor, diferenca: number) => string} */
export const textoDeVitoria = (cor, diferenca) => `${nomeDaCor(cor)} vence por ${formatarPontos(diferenca)}`;

// As respostas para "quem venceu?", em ordem alfabética:
// [{ texto, certa, erro }]. Uma é a certa (calcularPontos); as erradas
// são o resultado esquecendo o komi e o outro jogador vencendo.
/**
 * @param {Jogo} jogo
 * @returns {OpcaoDoPlacar[]}
 */
export function opcoesDoPlacar(jogo) {
    const { total, vencedor, diferenca } = calcularPontos(jogo);
    const brancoSemKomi = total[BRANCO] - KOMI;
    const semKomi = total[PRETO] === brancoSemKomi
        ? "Empate"
        : textoDeVitoria(total[PRETO] > brancoSemKomi ? PRETO : BRANCO, Math.abs(total[PRETO] - brancoSemKomi));
    /** @type {OpcaoDoPlacar[]} */
    const opcoes = [
        { texto: textoDeVitoria(vencedor, diferenca), certa: true },
        { texto: semKomi, certa: false, erro: { texto: `Quase! Não esqueça o komi: o Branco ganha ${formatarPontos(KOMI)} pontos por começar depois.`, expressao: "preocupado" } },
        { texto: textoDeVitoria(outraCor(vencedor), diferenca), certa: false, erro: { texto: "Conte de novo: cada um soma as pedras vivas e os pontos vazios cercados só por ele. As pedras mortas saem antes.", expressao: "preocupado" } }
    ];
    // Sem textos repetidos (a certa fica, por vir primeiro).
    const unicas = opcoes.filter((opcao, i) => opcoes.findIndex(outra => outra.texto === opcao.texto) === i);
    return unicas.sort((a, b) => a.texto.localeCompare(b.texto));
}

// A conta explicada: "Preto: 9 pedras + 36 de território = 45. ...".
/**
 * @param {Jogo} jogo
 * @returns {string}
 */
export function explicacaoDoPlacar(jogo) {
    const { pedras, territorio, total, vencedor, diferenca } = calcularPontos(jogo);
    const f = formatarPontos;
    return `Preto: ${f(pedras[PRETO])} pedras + ${f(territorio[PRETO])} de território = ${f(total[PRETO])}. ` +
        `Branco: ${f(pedras[BRANCO])} + ${f(territorio[BRANCO])} + ${f(KOMI)} de komi = ${f(total[BRANCO])}. ` +
        `${textoDeVitoria(vencedor, diferenca)}.`;
}

// ---------------------------------------------------------------------
// 4. Progresso
// ---------------------------------------------------------------------

// Todas as lições estão na lista de feitas? (Libera a partida.)
/** @type {(feitas: string[], licoes?: Licao[]) => boolean} */
export const todasAsLicoesFeitas = (feitas, licoes = LICOES) => licoes.every(({ id }) => feitas.includes(id));

// ---------------------------------------------------------------------
// 5. O Mestre como adversário
// ---------------------------------------------------------------------
// Sem rede neural: o Mestre joga por prioridades que as regras provam
// (capturar, salvar, dar atari, ocupar canto, as mesmas da Dica, em
// analise.js) e, fora isso, escolhe por pontos simples: liberdades,
// contato com o adversário, distância da borda. Nunca tapa os próprios
// olhos nem se coloca em atari. Quando não vê mais nada a ganhar, passa.
// Níveis: "mestre" sempre segue as prioridades; "aprendiz" às vezes não
// as vê e sorteia mais.

// Até quantos pontos uma área vazia cercada só por uma cor conta como
// território dela (o Mestre não joga dentro). Áreas maiores ainda estão
// abertas.
export const LIMITE_TERRITORIO = 15;

// Para cada ponto vazio, a área vazia (pontos vazios ligados) em que ele
// está: grade de { tamanho, cores: Set das cores que encostam nela }.
/**
 * @param {Jogo} jogo
 * @returns {(AreaVazia | null)[][]}
 */
export function areasVazias(jogo) {
    const areas = criarGrade(jogo.tamanho, /** @type {AreaVazia | null} */ (null));
    jogo.tabuleiro.forEach((linhaDoTabuleiro, linha) => {
        linhaDoTabuleiro.forEach((valor, coluna) => {
            if (valor !== VAZIO || areas[linha][coluna] !== null) {
                return;
            }
            /** @type {AreaVazia} */
            const area = { tamanho: 0, cores: new Set() };
            /** @type {Ponto[]} */
            const aVisitar = [[linha, coluna]];
            areas[linha][coluna] = area;
            for (let proximo = aVisitar.pop(); proximo !== undefined; proximo = aVisitar.pop()) {
                const [l, c] = proximo;
                area.tamanho++;
                for (const [vl, vc] of vizinhos(jogo, l, c)) {
                    const vizinho = jogo.tabuleiro[vl][vc];
                    if (vizinho !== VAZIO) {
                        area.cores.add(vizinho);
                    } else if (areas[vl][vc] === null) {
                        areas[vl][vc] = area;
                        aVisitar.push([vl, vc]);
                    }
                }
            }
        });
    });
    return areas;
}

// O ponto está num território já fechado (de qualquer cor)?
/** @type {(area: AreaVazia | null) => boolean} */
export const ehTerritorio = area => area !== null && area.cores.size === 1 && area.tamanho <= LIMITE_TERRITORIO;

// Nota de um lance comum (sem captura nem atari): quanto maior, melhor.
/**
 * @param {Jogo} jogo A posição antes do lance.
 * @param {Cor} cor
 * @param {number} linha
 * @param {number} coluna
 * @param {Jogo} depois A posição depois do lance.
 * @returns {number}
 */
export function notaDoLance(jogo, cor, linha, coluna, depois) {
    const ultima = jogo.tamanho - 1;
    const distanciaDaBorda = Math.min(linha, coluna, ultima - linha, ultima - coluna);
    const adversario = outraCor(cor);
    let nota = Math.min(4, grupoDe(depois, linha, coluna).liberdades.length);
    // A 1ª linha quase nunca vale a pena; a 3ª é a linha do território.
    nota += [-3, -1, 1, 0.5][Math.min(distanciaDaBorda, 3)];
    for (const [l, c] of vizinhos(jogo, linha, coluna)) {
        const vizinho = jogo.tabuleiro[l][c];
        if (vizinho === adversario) {
            // Encostar no adversário: melhor ainda se o grupo dele
            // ficar com poucas liberdades.
            nota += 1 + (grupoDe(depois, l, c).liberdades.length <= 2 ? 1 : 0);
        }
    }
    // Perto (mas sem encostar) de uma pedra própria: ligar e expandir.
    const pertoDeUmaPropria = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [-1, 1], [1, -1], [1, 1]]
        .some(([dl, dc]) => jogo.tabuleiro[linha + dl]?.[coluna + dc] === cor);
    return nota + (pertoDeUmaPropria ? 1.5 : 0);
}

// Escolhe o lance do Mestre (a cor da vez). Devolve [linha, coluna], ou
// null para passar. "sortear" devolve um número entre 0 e 1 (Math.random;
// os testes passam um sorteio fixo).
/**
 * @param {Jogo} jogo
 * @param {NivelDoMestre} [nivel]
 * @param {() => number} [sortear]
 * @returns {Ponto | null}
 */
export function escolherLanceDoMestre(jogo, nivel = "mestre", sortear = Math.random) {
    if (jogo.fim) {
        return null;
    }
    const cor = jogo.vez;

    // As prioridades da Dica: capturar, salvar, dar atari, ocupar canto.
    // O aprendiz às vezes não percebe.
    const atento = nivel === "mestre" || sortear() < 0.5;
    if (atento) {
        const dica = dicaPara(jogo);
        if (dica?.ponto) {
            return dica.ponto;
        }
    }

    // Senão, a jogada de maior nota fora dos territórios já fechados.
    const areas = areasVazias(jogo);
    const variacao = nivel === "mestre" ? 1.5 : 4;
    /** @type {Ponto | null} */
    let melhor = null;
    let melhorNota = -Infinity;
    jogo.tabuleiro.forEach((linhaDoTabuleiro, linha) => {
        linhaDoTabuleiro.forEach((valor, coluna) => {
            if (valor !== VAZIO || ehTerritorio(areas[linha][coluna])) {
                return;
            }
            const lance = simularLance(jogo, cor, linha, coluna);
            // Nunca se coloca em atari (a não ser capturando).
            if (lance === null || (lance.capturadas === 0 && liberdadesEm(lance.jogo, linha, coluna) < 2)) {
                return;
            }
            const nota = notaDoLance(jogo, cor, linha, coluna, lance.jogo) + sortear() * variacao;
            if (nota > melhorNota) {
                melhorNota = nota;
                melhor = [linha, coluna];
            }
        });
    });
    return melhor;
}

// Os comentários do Mestre sobre o lance do jogador na partida contra
// ele: só os que ajudam a aprender (perigos, capturas e ko), no máximo 1.
/**
 * @param {Jogo} antes
 * @param {Jogo} depois
 * @param {Lance} lance
 * @returns {Comentario | null}
 */
export function comentarioNaPartida(antes, depois, lance) {
    const [primeiro] = comentarLance(antes, depois, lance)
        .filter(({ texto }) => !texto.startsWith("Atari!") && !texto.startsWith("Boa defesa"));
    return primeiro ?? null;
}
