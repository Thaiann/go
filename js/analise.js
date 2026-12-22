// @ts-check
// =====================================================================
// analise.js - O que o Mestre consegue PROVAR numa posição.
// Só lógica, sem desenho: a dica para o jogador da vez (dicaPara) e os
// comentários de um lance na revisão (comentarLance).
// O Mestre não "adivinha" a melhor jogada (isso pediria uma IA de rede
// neural). Ele só afirma o que as regras mostram com certeza: grupos em
// atari, capturas possíveis, capturas perdidas, auto-atari e ko.
// =====================================================================

import { VAZIO, chaveDe, copiarTabuleiro, criarJogo, grupoDe, jogar, nomeDaCor, outraCor, pontosDeEstrela, repetePosicao, vizinhos } from "./regras.js";

/** @typedef {import("./regras.js").Cor} Cor */
/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./regras.js").Lance} Lance */
/** @typedef {import("./regras.js").Grupo} Grupo */
/** @typedef {import("./regras.js").Posicao} Posicao */
/** @typedef {import("./regras.js").Coordenada} Ponto Um ponto `[linha, coluna]`. */
/** @typedef {import("./mestre.js").Fala} Fala */

/**
 * Retângulo do tabuleiro (as bordas entram).
 * @typedef {{ linhaMin: number, linhaMax: number, colunaMin: number, colunaMax: number }} Regiao
 */

/**
 * Um comentário do Mestre sobre um lance; no tabuleiro, `ponto` é marcado e
 * `pedras`, as pedras de que ele fala, são contornadas.
 * @typedef {Fala & { ponto?: Ponto, pedras?: Ponto[] }} Comentario
 */

/**
 * A dica para o jogador da vez.
 * @typedef {object} Dica
 * @property {"capturar" | "salvar" | "atari" | "canto" | "nada"} tipo
 * @property {Ponto | null} ponto O ponto recomendado (null no "nada").
 * @property {Ponto[]} pedras As pedras destacadas no 1º clique ([] sem grupo).
 * @property {Regiao | null} regiao A região do 1º clique, só no "canto".
 * @property {Fala | null} falaOndeOlhar Fala do 1º clique (sem o ponto).
 * @property {Fala} falaPonto Fala do 2º clique (o ponto, com o porquê).
 * @property {Fala | null} aviso Segunda fala do 1º clique: as pedras em atari
 *     de quem joga que nenhum lance salva agora (por isso a dica é outra).
 */

// ---------------------------------------------------------------------
// 1. Ajudantes: grupos, simulação de lances e regiões
// ---------------------------------------------------------------------

// Lista todos os grupos de uma cor, sem repetir:
// [{ pedras: [[l, c], ...], liberdades: [[l, c], ...] }, ...].
/**
 * @param {Posicao} jogo
 * @param {Cor} cor
 * @returns {Grupo[]}
 */
export function gruposDaCor(jogo, cor) {
    /** @type {Set<string>} */
    const vistos = new Set();
    /** @type {Grupo[]} */
    const grupos = [];
    jogo.tabuleiro.forEach((linhaDoTabuleiro, linha) => {
        linhaDoTabuleiro.forEach((valor, coluna) => {
            if (valor !== cor || vistos.has(chaveDe(linha, coluna))) {
                return;
            }
            const grupo = grupoDe(jogo, linha, coluna);
            for (const [l, c] of grupo.pedras) {
                vistos.add(chaveDe(l, c));
            }
            grupos.push(grupo);
        });
    });
    return grupos;
}

/**
 * Grupos da cor que estão em atari (com uma liberdade só).
 * @param {Posicao} jogo
 * @param {Cor} cor
 */
export const gruposEmAtari = (jogo, cor) => gruposDaCor(jogo, cor).filter(grupo => grupo.liberdades.length === 1);

// Testa o lance da cor em (linha, coluna) numa cópia leve do jogo
// (sem histórico), com as regras de verdade (suicídio e ko incluídos).
// O superko olha o histórico do jogo de verdade, quando ele vem junto.
// Devolve { jogo, capturadas } se o lance é permitido, ou null se não é.
/**
 * @param {Pick<Jogo, "tamanho" | "tabuleiro" | "posicaoAnterior"> & Partial<Pick<Jogo, "historico">>} jogo
 * @param {Cor} cor
 * @param {number} linha
 * @param {number} coluna
 * @returns {{ jogo: Jogo, capturadas: number } | null}
 */
export function simularLance(jogo, cor, linha, coluna) {
    const copia = {
        ...criarJogo(jogo.tamanho),
        tabuleiro: copiarTabuleiro(jogo.tabuleiro),
        vez: cor,
        posicaoAnterior: jogo.posicaoAnterior
    };
    return jogar(copia, linha, coluna) === "" && !repetePosicao(jogo, copia.tabuleiro)
        ? { jogo: copia, capturadas: copia.capturas[cor] }
        : null;
}

// Liberdades do grupo que contém a pedra (linha, coluna); 0 se o ponto
// estiver vazio (por exemplo, o grupo foi capturado).
/**
 * @param {Posicao} jogo
 * @param {number} linha
 * @param {number} coluna
 * @returns {number}
 */
export const liberdadesEm = (jogo, linha, coluna) =>
    jogo.tabuleiro[linha][coluna] === VAZIO ? 0 : grupoDe(jogo, linha, coluna).liberdades.length;

/** "1 pedra", "3 pedras". @param {number} quantas */
export const pedrasEmTexto = quantas => `${quantas} ${quantas === 1 ? "pedra" : "pedras"}`;

// ---------------------------------------------------------------------
// 2. Os lances que dá para provar
// ---------------------------------------------------------------------

// Capturas que a cor pode fazer agora: para cada grupo adversário em
// atari, o ponto da última liberdade, se o lance ali é permitido.
// Devolve [{ ponto, capturadas, grupo }], da maior captura para a menor.
/**
 * @param {Jogo} jogo
 * @param {Cor} cor
 * @returns {{ ponto: Ponto, capturadas: number, grupo: Grupo }[]}
 */
export function capturasPossiveis(jogo, cor) {
    return gruposEmAtari(jogo, outraCor(cor))
        .flatMap(grupo => {
            const [linha, coluna] = grupo.liberdades[0];
            const lance = simularLance(jogo, cor, linha, coluna);
            return lance ? [{ ponto: /** @type {Ponto} */ ([linha, coluna]), capturadas: lance.capturadas, grupo }] : [];
        })
        .sort((a, b) => b.capturadas - a.capturadas);
}

// Jeitos de tirar do atari um grupo da cor: estender na última liberdade
// ou capturar um grupo adversário encostado nele (que também esteja em
// atari). Só valem lances que deixam o grupo com 2 ou mais liberdades.
// Devolve [{ ponto, liberdades, capturadas }], do melhor para o pior
// (mais liberdades primeiro; no empate, o que captura).
/**
 * @param {Jogo} jogo
 * @param {Cor} cor
 * @param {Grupo} grupo
 * @returns {{ ponto: Ponto, liberdades: number, capturadas: number }[]}
 */
export function salvamentosPossiveis(jogo, cor, grupo) {
    const [pedraL, pedraC] = grupo.pedras[0];
    const doGrupo = new Set(grupo.pedras.map(([l, c]) => chaveDe(l, c)));

    // Candidatos: a última liberdade e a última liberdade de cada grupo
    // adversário em atari que encosta no grupo.
    const candidatos = new Map([[chaveDe(...grupo.liberdades[0]), grupo.liberdades[0]]]);
    for (const vizinho of gruposEmAtari(jogo, outraCor(cor))) {
        const encosta = vizinho.pedras.some(([l, c]) =>
            vizinhos(jogo, l, c).some(([vl, vc]) => doGrupo.has(chaveDe(vl, vc))));
        if (encosta) {
            candidatos.set(chaveDe(...vizinho.liberdades[0]), vizinho.liberdades[0]);
        }
    }

    return [...candidatos.values()]
        .flatMap(([linha, coluna]) => {
            const lance = simularLance(jogo, cor, linha, coluna);
            return lance ? [{ ponto: /** @type {Ponto} */ ([linha, coluna]), liberdades: liberdadesEm(lance.jogo, pedraL, pedraC), capturadas: lance.capturadas }] : [];
        })
        .filter(opcao => opcao.liberdades >= 2)
        .sort((a, b) => b.liberdades - a.liberdades || b.capturadas - a.capturadas);
}

// Ataris que a cor pode dar: lances que deixam um grupo adversário (que
// hoje tem 2 liberdades) com uma só, sem deixar a pedra nova em atari.
// Devolve [{ ponto, grupo }], do maior grupo para o menor.
/**
 * @param {Jogo} jogo
 * @param {Cor} cor
 */
export function atarisPossiveis(jogo, cor) {
    const adversario = outraCor(cor);
    /** @type {{ ponto: Ponto, grupo: Grupo }[]} */
    const opcoes = [];
    for (const grupo of gruposDaCor(jogo, adversario)) {
        if (grupo.liberdades.length !== 2) {
            continue;
        }
        const [pedraL, pedraC] = grupo.pedras[0];
        for (const [linha, coluna] of grupo.liberdades) {
            const lance = simularLance(jogo, cor, linha, coluna);
            if (lance && liberdadesEm(lance.jogo, pedraL, pedraC) === 1 && liberdadesEm(lance.jogo, linha, coluna) >= 2) {
                opcoes.push({ ponto: [linha, coluna], grupo });
            }
        }
    }
    return opcoes.sort((a, b) => b.grupo.pedras.length - a.grupo.pedras.length);
}

// Pontos de estrela dos cantos com o canto ainda todo vazio (todas as
// casas até 2 de distância da estrela). Conselho clássico de abertura.
/**
 * @param {Posicao} jogo
 * @returns {Ponto[]}
 */
export function cantosVazios(jogo) {
    const meio = (jogo.tamanho - 1) / 2;
    return pontosDeEstrela(jogo.tamanho)
        // Só as estrelas de canto (as da linha ou coluna do meio são do
        // lado ou do centro).
        .filter(([l, c]) => l !== meio && c !== meio)
        .filter(([l, c]) => {
            for (let dl = -2; dl <= 2; dl++) {
                for (let dc = -2; dc <= 2; dc++) {
                    if (jogo.tabuleiro[l + dl]?.[c + dc] !== VAZIO) {
                        return false;
                    }
                }
            }
            return true;
        });
}

/**
 * Região do canto de um ponto de estrela: da borda até 2 casas depois dele.
 * @param {number} tamanho
 * @param {Ponto} ponto
 * @returns {Regiao}
 */
export function regiaoDoCanto(tamanho, [linha, coluna]) {
    const ultima = tamanho - 1;
    /** @param {number} indice @returns {[number, number]} */
    const lado = (indice) => indice < tamanho / 2 ? [0, indice + 2] : [indice - 2, ultima];
    const [linhaMin, linhaMax] = lado(linha);
    const [colunaMin, colunaMax] = lado(coluna);
    return { linhaMin, linhaMax, colunaMin, colunaMax };
}

// ---------------------------------------------------------------------
// 3. Dica para o jogador da vez
// ---------------------------------------------------------------------

// Curta de propósito: no celular o balão fica em cima da tela do jogo.
/**
 * @param {number} quantas
 * @returns {Fala}
 */
const falaDasPerdidas = quantas => ({
    texto: quantas === 1
        ? "Já a sua pedra em atari não dá para salvar agora: nenhum lance dá a ela duas liberdades."
        : `Já as suas ${quantas} pedras em atari não dá para salvar agora: nenhum lance dá a elas duas liberdades.`,
    pose: "explicando",
    expressao: "preocupado"
});

// Escolhe a dica para quem joga agora. Devolve
// {
//   tipo: "capturar", "salvar", "atari", "canto" ou "nada",
//   ponto: [linha, coluna] ou null (no "nada"),
//   pedras: as pedras de que a dica fala, [[linha, coluna], ...],
//   regiao: { linhaMin, linhaMax, colunaMin, colunaMax } (só no "canto") ou null,
//   falaOndeOlhar: fala do 1º clique (sem o ponto) ou null (no "nada"),
//   falaPonto: fala do 2º clique (o ponto, com o porquê),
//   aviso: fala sobre as próprias pedras em atari sem salvação, ou null
// }
// As falas têm o formato do balão: { texto, pose, expressao }.
// Prioridade: o que vale mais pedras entre capturar e salvar (no empate,
// capturar, que muitas vezes também salva); depois dar atari; depois,
// com algum canto vazio, o conselho de abertura.
/**
 * @param {Jogo} jogo
 * @returns {Dica | null} null quando a partida já acabou.
 */
export function dicaPara(jogo) {
    if (jogo.fim) {
        return null;
    }
    const cor = jogo.vez;
    const { tamanho } = jogo;

    const capturas = capturasPossiveis(jogo, cor);
    const captura = capturas[0];
    const emAtari = gruposEmAtari(jogo, cor).map(grupo => ({ grupo, opcao: salvamentosPossiveis(jogo, cor, grupo).at(0) }));
    const salvamento = emAtari
        .flatMap(({ grupo, opcao }) => opcao ? [{ grupo, opcao }] : [])
        .sort((a, b) => b.grupo.pedras.length - a.grupo.pedras.length)[0];
    const perdidas = emAtari.reduce((soma, { grupo, opcao }) => opcao ? soma : soma + grupo.pedras.length, 0);
    const aviso = perdidas > 0 ? falaDasPerdidas(perdidas) : null;

    if (captura && (!salvamento || captura.capturadas >= salvamento.grupo.pedras.length)) {
        const { ponto, capturadas } = captura;
        // Um lance só pode capturar mais de um grupo: destaca todos.
        const grupos = capturas.filter(outra => chaveDe(...outra.ponto) === chaveDe(...ponto)).map(({ grupo }) => grupo);
        const dono = nomeDaCor(outraCor(cor));
        const ondeOlhar = grupos.length > 1 ? `estes grupos do ${dono}: cada um tem`
            : capturadas === 1 ? `esta pedra do ${dono}: ela tem`
            : `estas pedras do ${dono}: elas têm`;
        return {
            tipo: "capturar",
            ponto,
            pedras: grupos.flatMap(({ pedras }) => pedras),
            regiao: null,
            falaOndeOlhar: { texto: `Olhe com atenção ${ondeOlhar} uma liberdade só.`, pose: "apontando" },
            falaPonto: { texto: `Tízi, captura! Jogando no ponto marcado, ${capturadas === 1 ? "a pedra sai" : `as ${capturadas} pedras saem`} do tabuleiro.`, pose: "apontando", expressao: "feliz" },
            aviso
        };
    }

    if (salvamento) {
        const { grupo, opcao } = salvamento;
        const comoSalva = opcao.capturadas > 0
            ? `Capturando no ponto marcado, ${pedrasEmTexto(opcao.capturadas)} do adversário saem e o seu grupo fica com ${opcao.liberdades} liberdades.`
            : `Jogue no ponto marcado: o grupo fica com ${opcao.liberdades} liberdades e sai do atari.`;
        return {
            tipo: "salvar",
            ponto: opcao.ponto,
            pedras: grupo.pedras,
            regiao: null,
            falaOndeOlhar: { texto: `Xiǎoxīn, cuidado! ${grupo.pedras.length === 1 ? "Esta pedra sua" : "Este grupo seu"} está em atari, com uma liberdade só.`, pose: "explicando", expressao: "preocupado" },
            falaPonto: { texto: comoSalva, pose: "apontando" },
            aviso
        };
    }

    const atari = atarisPossiveis(jogo, cor)[0];
    if (atari) {
        const { ponto, grupo } = atari;
        return {
            tipo: "atari",
            ponto,
            pedras: grupo.pedras,
            regiao: null,
            falaOndeOlhar: { texto: `${grupo.pedras.length === 1 ? "Esta pedra" : "Estas pedras"} do ${nomeDaCor(outraCor(cor))} ${grupo.pedras.length === 1 ? "tem" : "têm"} só duas liberdades. Onde você jogaria?`, pose: "explicando" },
            falaPonto: { texto: `Jogando no ponto marcado você dá atari: ${grupo.pedras.length === 1 ? "a pedra fica" : "o grupo fica"} com uma liberdade só e o adversário vai ter que se defender.`, pose: "apontando" },
            aviso
        };
    }

    const canto = cantosVazios(jogo)[0];
    if (canto) {
        return {
            tipo: "canto",
            ponto: canto,
            pedras: [],
            regiao: regiaoDoCanto(tamanho, canto),
            falaOndeOlhar: { texto: `${aviso ? "" : "Nenhum grupo está em perigo. "}No começo, os cantos valem mais: ali as bordas ajudam a cercar área. Este canto ainda está vazio.`, pose: "explicando" },
            falaPonto: { texto: "Jīn jiǎo yín biān, canto de ouro, lado de prata! O ponto de estrela marcado é um bom jeito de começar a ocupar o canto.", pose: "apontando", expressao: "feliz" },
            aviso
        };
    }

    return {
        tipo: "nada",
        ponto: null,
        pedras: [],
        regiao: null,
        falaOndeOlhar: null,
        falaPonto: { texto: "Não vejo nada urgente: nenhum grupo para salvar e nenhuma captura. Nàixīn, paciência: procure uma área grande que ainda está vazia ou reforce um grupo fraco.", pose: "maos" },
        aviso
    };
}

// ---------------------------------------------------------------------
// 4. Comentários de um lance (revisão)
// ---------------------------------------------------------------------

// Comenta o lance que levou do jogo "antes" ao jogo "depois".
// "lance" é { cor, linha, coluna } ou { cor, passe: true }.
// Devolve no máximo 2 comentários, do mais importante para o menos:
// [{ texto, pose, expressao, ponto?, pedras? }] ("ponto" é marcado no
// tabuleiro e "pedras", contornadas; pedras capturadas já saíram dele).
// Lista vazia = nada que valha comentar.
/**
 * @param {Jogo} antes
 * @param {Jogo} depois
 * @param {Lance} lance
 * @returns {Comentario[]}
 */
export function comentarLance(antes, depois, lance) {
    const { cor } = lance;
    const nome = nomeDaCor(cor);
    const adversario = outraCor(cor);
    const nomeAdversario = nomeDaCor(adversario);
    /** @type {Comentario[]} */
    const comentarios = [];

    if (lance.passe) {
        comentarios.push(depois.fim
            ? { texto: `${nome} também passou: dois passes seguidos e a partida acaba. Hora de marcar as pedras mortas e contar os pontos.`, pose: "explicando" }
            : { texto: `${nome} passou a vez. Passar é dizer "para mim, não há mais nada a ganhar". Se o outro passar também, a partida acaba.`, pose: "explicando" });
        return comentarios;
    }

    const { linha, coluna } = lance;
    const capturadas = depois.capturas[cor] - antes.capturas[cor];
    const liberdadesDaNova = liberdadesEm(depois, linha, coluna);
    const tamanhoDaNova = depois.tabuleiro[linha][coluna] === VAZIO ? 0 : grupoDe(depois, linha, coluna).pedras.length;

    // Grupos da cor que estavam em atari antes do lance e o que aconteceu
    // com cada um depois (pela primeira pedra, que não se move).
    const ameacados = gruposEmAtari(antes, cor).map(grupo => {
        const [l, c] = grupo.pedras[0];
        return { grupo, liberdadesDepois: liberdadesEm(depois, l, c) };
    });
    const salvas = new Set(ameacados.filter(({ liberdadesDepois }) => liberdadesDepois >= 2).map(({ grupo }) => chaveDe(...grupo.pedras[0])));
    const salvou = salvas.size > 0;

    // Ko: capturou exatamente 1 pedra, a pedra nova está sozinha e com uma
    // liberdade só, e essa liberdade é onde estava a pedra capturada. O
    // adversário não pode retomar na hora.
    /** @type {Ponto | undefined} */
    const liberdadeUnica = liberdadesDaNova === 1 ? grupoDe(depois, linha, coluna).liberdades[0] : undefined;
    const tomouKo = capturadas === 1 && tamanhoDaNova === 1 && liberdadeUnica !== undefined &&
        antes.tabuleiro[liberdadeUnica[0]][liberdadeUnica[1]] === adversario &&
        simularLance(depois, adversario, ...liberdadeUnica) === null;

    if (tomouKo) {
        comentarios.push({ texto: `Isso é um ko! ${nome} capturou uma pedra, mas a pedra nova também ficou em atari. O ${nomeAdversario} não pode recapturar agora: precisa jogar em outro lugar primeiro.`, pose: "explicando", expressao: "feliz", ponto: liberdadeUnica, pedras: [[linha, coluna]] });
    } else if (capturadas > 0) {
        comentarios.push({ texto: `Tízi, captura! ${nome} tirou ${pedrasEmTexto(capturadas)} do tabuleiro.`, pose: "apontando", expressao: "feliz" });
    }

    // Auto-atari: o próprio grupo ficou com uma liberdade só, e o
    // adversário pode mesmo capturar ali (fora o caso do ko, já comentado).
    if (!tomouKo && liberdadesDaNova === 1) {
        const { pedras, liberdades: [ponto] } = grupoDe(depois, linha, coluna);
        if (simularLance(depois, adversario, ...ponto)) {
            comentarios.push({ texto: `Xiǎoxīn, cuidado! Com esse lance, ${tamanhoDaNova === 1 ? "a pedra do " + nome + " ficou" : "o grupo do " + nome + " ficou"} em atari: o ${nomeAdversario} pode capturar no ponto marcado.`, pose: "apontando", expressao: "preocupado", ponto, pedras });
        }
    }

    // Grupo abandonado: estava em atari, continua em atari (não é o grupo
    // da pedra nova) e o adversário pode capturar.
    const abandonado = ameacados
        .filter(({ grupo, liberdadesDepois }) => liberdadesDepois === 1 &&
            !grupoDe(depois, ...grupo.pedras[0]).pedras.some(([l, c]) => l === linha && c === coluna))
        .sort((a, b) => b.grupo.pedras.length - a.grupo.pedras.length)[0];
    if (abandonado) {
        const [l, c] = abandonado.grupo.pedras[0];
        const [ponto] = grupoDe(depois, l, c).liberdades;
        if (simularLance(depois, adversario, ...ponto)) {
            const quantas = abandonado.grupo.pedras.length;
            comentarios.push({ texto: `${quantas === 1 ? "Uma pedra do " + nome + " estava" : "Um grupo de " + quantas + " pedras do " + nome + " estava"} em atari e continuou assim: o ${nomeAdversario} pode capturar no ponto marcado.`, pose: "apontando", expressao: "preocupado", ponto, pedras: abandonado.grupo.pedras });
        }
    }

    // Captura perdida: dava para capturar e o lance não capturou nada
    // (nem tirou um grupo próprio do atari, o que poderia ser mais urgente).
    if (capturadas === 0 && !salvou) {
        const capturas = capturasPossiveis(antes, cor);
        const [perdida] = capturas;
        if (perdida) {
            // Um lance só podia capturar mais de um grupo: contorna todos.
            const pedras = capturas.filter(({ ponto }) => chaveDe(...ponto) === chaveDe(...perdida.ponto)).flatMap(({ grupo }) => grupo.pedras);
            comentarios.push({ texto: `Dava para capturar ${pedrasEmTexto(perdida.capturadas)} do ${nomeAdversario} no ponto marcado. Fique de olho nos grupos com uma liberdade só!`, pose: "apontando", expressao: "preocupado", ponto: perdida.ponto, pedras });
        }
    }

    // Deu atari: algum grupo adversário encostado na pedra nova ficou com
    // uma liberdade só.
    const emAtari = gruposEmAtari(depois, adversario)
        .filter(({ pedras }) => pedras.some(([l, c]) => Math.abs(l - linha) + Math.abs(c - coluna) === 1));
    if (emAtari.length > 0 && !tomouKo) {
        comentarios.push({ texto: `Atari! ${nome} deixou pedras do ${nomeAdversario} com uma liberdade só. Agora o ${nomeAdversario} precisa se defender.`, pose: "apontando", pedras: emAtari.flatMap(({ pedras }) => pedras) });
    }

    // Tirou um grupo próprio do atari.
    if (salvou) {
        // O grupo como ficou, já com a pedra nova quando ela se juntou a ele.
        const pedras = gruposDaCor(depois, cor)
            .filter(grupo => grupo.pedras.some(([l, c]) => salvas.has(chaveDe(l, c))))
            .flatMap(grupo => grupo.pedras);
        comentarios.push({ texto: `Boa defesa! ${nome} tirou o grupo do atari: agora ele tem mais de uma liberdade.`, expressao: "feliz", pedras });
    }

    return comentarios.slice(0, 2);
}
