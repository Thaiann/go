// @ts-check
// testes.js - Testes automáticos do jogo (abertos por testes.html).

import { capturasPossiveis, comentarLance, dicaPara, gruposEmAtari, salvamentosPossiveis, simularLance } from "../js/analise.js";
import { moverPetala, novaPetala, perfilDasMontanhas, sorteador, ventoNoTempo } from "../js/fundo.js";
import { LICOES } from "../js/licoes.js";
import { COR_MESTRE, EXPRESSOES, MESTRE_ALTURA, MESTRE_LARGURA, POSES, continuarConversa, criarConversa, ehUltimaFala, escreverLetra, falaAtual, falaCompleta, gradeDoMestre, pularConversa, textoVisivel } from "../js/mestre.js";
import { Motor } from "../js/motor.js";
import { GRAUS_DE_REPOUSO, GRAU_MAIS_AGUDO, criarFrase, duracaoDaFrase, frequenciaDoGrau } from "../js/musica.js";
import { CORPO_DO_PERSONAGEM, CORPO_LARGURA, EXPRESSOES_DO_PERSONAGEM, IDS_DOS_PERSONAGENS, MARGEM_PERSONAGEM, NOME_MAXIMO, PERSONAGEM_ALTURA, PERSONAGEM_LARGURA, PERSONAGENS, coresDoPersonagem, expressaoDoJogador, gradeDaBolha, gradeDoPersonagem, lerJogadores, nomeDoJogador, quemJoga, reacoesDoLance, resumoParaPersonagens, textoDaVezDe } from "../js/personagens.js";
import { BRANCO, PRETO, VAZIO, avaliarJogada, calcularPontos, concordar, continuarJogando, criarJogo, desfazer, desistir, emContagem, fazerLance, formatarPontos, grupoDe, jogar, marcarGrupoMorto, passar, podeDesfazer, pontosDeEstrela, refazerLances, repetePosicao, tabuleiroEmTexto, temJogadaPermitida, vidaGarantida } from "../js/regras.js";
import { aCada, depoisDe, tarefasNoRelogio } from "../js/relogio.js";
import { gerarSgf, importarSgf } from "../js/sgf.js";
import { CHAVE_MUDO, aquecerAudio, contextoAudio, definirMudo, lerMudo, mudo, resumoParaSom, somDaAcao, tocarSom } from "../js/sons.js";
import { agirNaLicao, comentarioNaPartida, escolherLanceDoMestre, iniciarExercicio, opcoesDoPlacar, todasAsLicoesFeitas } from "../js/tutorial.js";

/** @typedef {import("../js/regras.js").Cor} Cor */
/** @typedef {import("../js/regras.js").Jogo} Jogo */
/** @typedef {import("../js/regras.js").Lance} Lance */
/** @typedef {import("../js/licoes.js").Fala} FalaDaLicao */
/** @typedef {import("../js/tutorial.js").EstadoDoExercicio} EstadoDoExercicio */
/** @typedef {import("../js/tutorial.js").AcaoNaLicao} AcaoNaLicao */
/** @typedef {import("../js/tutorial.js").NivelDoMestre} NivelDoMestre */
/** @typedef {import("../js/personagens.js").ExpressaoDoPersonagem} ExpressaoDoPersonagem */
/** @typedef {import("../js/mestre.js").Pose} Pose */
/** @typedef {import("../js/mestre.js").Expressao} Expressao */

// ---------------------------------------------------------------
// Mini sistema de testes: cada teste vira uma linha verde ou vermelha.
// ---------------------------------------------------------------
var totalPassou = 0;
var totalFalhou = 0;

// testes.html?so=<arquivo> (rodar-testes.ps1 -So) roda só um arquivo de
// testes/: "testes" é este aqui; os outros nomes estão em ARQUIVOS, no fim.
const SO = new URLSearchParams(location.search).get("so");

// Roda um teste. Se "funcao" der erro, o teste falhou.
/**
 * @param {string} nome
 * @param {() => void} funcao
 */
function teste(nome, funcao) {
    if (SO !== null && SO !== "testes") {
        return;
    }
    // Progresso para o rodar-testes.ps1 (lê o console do Chrome): se a
    // página travar, ele diz em qual teste parou.
    console.info("[teste] " + nome);
    var item = document.createElement("li");
    try {
        funcao();
        item.className = "passou";
        item.textContent = "OK - " + nome;
        totalPassou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
        totalFalhou++;
    }
    document.getElementById("lista")?.appendChild(item);
}

// Confere se dois valores são iguais; se não forem, gera um erro.
/**
 * @param {unknown} obtido
 * @param {unknown} esperado
 * @param {string} descricao
 */
function igual(obtido, esperado, descricao) {
    if (obtido !== esperado) {
        throw new Error(descricao + " (esperado " + esperado + ", veio " + obtido + ")");
    }
}

// Confere que o valor existe (não é null nem undefined) e o devolve: o
// teste falha aqui, com uma mensagem clara, em vez de mais adiante.
/**
 * @template T
 * @param {T} valor
 * @param {string} [descricao]
 * @returns {NonNullable<T>}
 */
function existe(valor, descricao = "valor") {
    if (valor === null || valor === undefined) {
        throw new Error(descricao + " não existe");
    }
    return valor;
}

// O texto de uma fala das lições (texto solto ou { texto, ... }).
/** @param {FalaDaLicao} fala */
const textoDa = fala => typeof fala === "string" ? fala : fala.texto;

// ---------------------------------------------------------------
// Etapa 1: tabuleiro e pedras alternando
// ---------------------------------------------------------------
teste("Tabuleiro 9x9 começa vazio", function () {
    var jogo = criarJogo(9);
    igual(jogo.tabuleiro.length, 9, "número de linhas");
    for (var l = 0; l < 9; l++) {
        igual(jogo.tabuleiro[l].length, 9, "número de colunas na linha " + l);
        for (var c = 0; c < 9; c++) {
            igual(jogo.tabuleiro[l][c], VAZIO, "ponto " + l + "," + c);
        }
    }
});

teste("Preto começa", function () {
    var jogo = criarJogo(9);
    igual(jogo.vez, PRETO, "primeira vez");
});

teste("As cores alternam: preto, branco, preto", function () {
    var jogo = criarJogo(9);
    igual(jogar(jogo, 0, 0), "", "primeira jogada");
    igual(jogo.tabuleiro[0][0], PRETO, "primeira pedra");
    igual(jogar(jogo, 0, 1), "", "segunda jogada");
    igual(jogo.tabuleiro[0][1], BRANCO, "segunda pedra");
    igual(jogar(jogo, 0, 2), "", "terceira jogada");
    igual(jogo.tabuleiro[0][2], PRETO, "terceira pedra");
    igual(jogo.vez, BRANCO, "vez depois de três jogadas");
});

teste("Não pode jogar onde já tem pedra (e a vez não muda)", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    var motivo = jogar(jogo, 4, 4);
    igual(motivo !== "", true, "a jogada deve ser recusada");
    igual(jogo.tabuleiro[4][4], PRETO, "a pedra preta continua lá");
    igual(jogo.vez, BRANCO, "continua a vez do branco");
});

teste("Não pode jogar fora do tabuleiro", function () {
    var jogo = criarJogo(9);
    igual(jogar(jogo, -1, 0) !== "", true, "linha -1");
    igual(jogar(jogo, 0, 9) !== "", true, "coluna 9");
    igual(jogo.vez, PRETO, "continua a vez do preto");
});

teste("A última jogada fica guardada", function () {
    var jogo = criarJogo(9);
    igual(jogo.ultimaJogada, null, "antes de jogar");
    jogar(jogo, 3, 5);
    igual(jogo.ultimaJogada?.linha, 3, "linha");
    igual(jogo.ultimaJogada?.coluna, 5, "coluna");
});

// ---------------------------------------------------------------
// Ajuda para montar posições: cada texto é uma linha do tabuleiro,
// "X" = preto, "O" = branco, "." = vazio. Linhas que faltarem
// ficam vazias. "vez" diz quem joga em seguida.
// "tamanho" é opcional: sem ele, o tabuleiro é 9x9.
// ---------------------------------------------------------------
/**
 * @param {string[]} linhas
 * @param {Cor} vez
 * @param {number} [tamanho]
 * @returns {Jogo}
 */
function montarPosicao(linhas, vez, tamanho) {
    if (tamanho === undefined) {
        tamanho = 9;
    }
    var jogo = criarJogo(tamanho);
    for (var l = 0; l < linhas.length; l++) {
        for (var c = 0; c < linhas[l].length; c++) {
            var letra = linhas[l].charAt(c);
            if (letra === "X") {
                jogo.tabuleiro[l][c] = PRETO;
            } else if (letra === "O") {
                jogo.tabuleiro[l][c] = BRANCO;
            }
        }
    }
    jogo.vez = vez;
    return jogo;
}

// ---------------------------------------------------------------
// Etapa 2: liberdades, grupos e capturas
// ---------------------------------------------------------------
teste("Pedra no meio tem 4 liberdades, na borda 3, no canto 2", function () {
    var jogo = montarPosicao([
        "X...X....",
        ".........",
        ".........",
        ".........",
        "....X...."
    ], BRANCO);
    igual(grupoDe(jogo, 4, 4).liberdades.length, 4, "meio");
    igual(grupoDe(jogo, 0, 4).liberdades.length, 3, "borda");
    igual(grupoDe(jogo, 0, 0).liberdades.length, 2, "canto");
});

teste("Pedras encostadas formam um grupo e dividem as liberdades", function () {
    var jogo = montarPosicao([
        ".........",
        ".........",
        ".........",
        ".........",
        "...XX...."
    ], BRANCO);
    var grupo = grupoDe(jogo, 4, 3);
    igual(grupo.pedras.length, 2, "pedras no grupo");
    igual(grupo.liberdades.length, 6, "liberdades do grupo");
});

teste("Diagonal não liga pedras", function () {
    var jogo = montarPosicao([
        ".........",
        ".........",
        ".........",
        "...X.....",
        "....X...."
    ], BRANCO);
    igual(grupoDe(jogo, 3, 3).pedras.length, 1, "a pedra fica sozinha no grupo");
});

teste("Captura no meio do tabuleiro", function () {
    var jogo = montarPosicao([
        ".........",
        ".........",
        ".........",
        "....X....",
        "...XO....",
        "....X...."
    ], PRETO);
    igual(jogar(jogo, 4, 5), "", "jogada que captura");
    igual(jogo.tabuleiro[4][4], VAZIO, "a pedra branca saiu");
    igual(jogo.capturas[PRETO], 1, "capturas do preto");
    igual(jogo.capturas[BRANCO], 0, "capturas do branco");
});

teste("Captura na borda", function () {
    var jogo = montarPosicao([
        "...XOX..."
    ], PRETO);
    jogar(jogo, 1, 4);
    igual(jogo.tabuleiro[0][4], VAZIO, "a pedra branca saiu");
    igual(jogo.capturas[PRETO], 1, "capturas do preto");
});

teste("Captura no canto", function () {
    var jogo = montarPosicao([
        "OX......."
    ], PRETO);
    jogar(jogo, 1, 0);
    igual(jogo.tabuleiro[0][0], VAZIO, "a pedra branca saiu");
    igual(jogo.capturas[PRETO], 1, "capturas do preto");
});

teste("Captura de grupo com várias pedras", function () {
    var jogo = montarPosicao([
        "OOO......",
        "XXX......"
    ], PRETO);
    igual(grupoDe(jogo, 0, 0).liberdades.length, 1, "antes: o grupo branco tem só uma liberdade");
    jogar(jogo, 0, 3);
    igual(jogo.tabuleiro[0][0], VAZIO, "primeira pedra saiu");
    igual(jogo.tabuleiro[0][1], VAZIO, "segunda pedra saiu");
    igual(jogo.tabuleiro[0][2], VAZIO, "terceira pedra saiu");
    igual(jogo.capturas[PRETO], 3, "capturas do preto");
});

teste("Pedra com uma liberdade sobrando não é capturada", function () {
    var jogo = montarPosicao([
        ".........",
        ".........",
        ".........",
        "....X....",
        "....O....",
        "....X...."
    ], PRETO);
    jogar(jogo, 4, 3);
    igual(jogo.tabuleiro[4][4], BRANCO, "a pedra branca continua");
    igual(grupoDe(jogo, 4, 4).liberdades.length, 1, "sobrou uma liberdade");
    igual(jogo.capturas[PRETO], 0, "nenhuma captura");
});

teste("Branco também captura e o placar dele sobe", function () {
    var jogo = montarPosicao([
        "XO.......",
        "........."
    ], BRANCO);
    jogar(jogo, 1, 0);
    igual(jogo.tabuleiro[0][0], VAZIO, "a pedra preta saiu");
    igual(jogo.capturas[BRANCO], 1, "capturas do branco");
});

teste("Uma jogada captura dois grupos separados", function () {
    var jogo = montarPosicao([
        ".OX......",
        "OX.......",
        "X........"
    ], PRETO);
    jogar(jogo, 0, 0);
    igual(jogo.tabuleiro[0][1], VAZIO, "pedra branca de cima saiu");
    igual(jogo.tabuleiro[1][0], VAZIO, "pedra branca da esquerda saiu");
    igual(jogo.tabuleiro[0][0], PRETO, "a pedra preta nova ficou");
    igual(jogo.capturas[PRETO], 2, "capturas do preto");
});

// ---------------------------------------------------------------
// Etapa 3: suicídio proibido e ko
// ---------------------------------------------------------------
teste("Suicídio de uma pedra é recusado e nada muda", function () {
    var jogo = montarPosicao([
        ".X.......",
        "X........"
    ], BRANCO);
    var antes = tabuleiroEmTexto(jogo.tabuleiro);
    var motivo = jogar(jogo, 0, 0);
    igual(motivo !== "", true, "a jogada deve ser recusada");
    igual(tabuleiroEmTexto(jogo.tabuleiro), antes, "o tabuleiro não mudou");
    igual(jogo.vez, BRANCO, "continua a vez do branco");
    igual(jogo.ultimaJogada, null, "não conta como jogada");
});

teste("Suicídio de um grupo é recusado", function () {
    var jogo = montarPosicao([
        "OX.......",
        ".X.......",
        "X........"
    ], BRANCO);
    // Branco em (1,0) juntaria com (0,0) e o grupo ficaria sem liberdades.
    igual(jogar(jogo, 1, 0) !== "", true, "a jogada deve ser recusada");
    igual(jogo.tabuleiro[1][0], VAZIO, "a pedra não foi colocada");
    igual(jogo.tabuleiro[0][0], BRANCO, "a pedra branca antiga continua");
});

teste("Parece suicídio mas captura: é permitido", function () {
    var jogo = montarPosicao([
        ".OX......",
        "OX.......",
        "X........"
    ], PRETO);
    // A pedra preta em (0,0) fica cercada, mas captura as duas brancas.
    igual(jogar(jogo, 0, 0), "", "a jogada deve ser aceita");
    igual(jogo.tabuleiro[0][0], PRETO, "a pedra preta ficou");
    igual(jogo.capturas[PRETO], 2, "capturou as duas brancas");
});

// Posição de ko usada nos próximos testes:
//   . X O .
//   X O . O
//   . X O .
// O preto joga no meio (1,2) e captura a branca em (1,1).
function posicaoDeKo() {
    return montarPosicao([
        ".XO......",
        "XO.O.....",
        ".XO......"
    ], PRETO);
}

teste("Ko: recapturar na hora é recusado", function () {
    var jogo = posicaoDeKo();
    igual(jogar(jogo, 1, 2), "", "preto captura");
    igual(jogo.tabuleiro[1][1], VAZIO, "a branca saiu");
    igual(jogo.capturas[PRETO], 1, "capturas do preto");
    var antes = tabuleiroEmTexto(jogo.tabuleiro);
    var motivo = jogar(jogo, 1, 1);
    igual(motivo !== "", true, "a recaptura deve ser recusada");
    igual(tabuleiroEmTexto(jogo.tabuleiro), antes, "o tabuleiro não mudou");
    igual(jogo.vez, BRANCO, "continua a vez do branco");
    igual(jogo.capturas[BRANCO], 0, "o branco não capturou");
});

teste("Ko: depois de jogar em outro lugar, a recaptura é permitida", function () {
    var jogo = posicaoDeKo();
    jogar(jogo, 1, 2);          // preto captura
    jogar(jogo, 8, 8);          // branco joga em outro lugar
    jogar(jogo, 8, 0);          // preto responde em outro lugar
    igual(jogar(jogo, 1, 1), "", "agora o branco pode recapturar");
    igual(jogo.tabuleiro[1][2], VAZIO, "a preta do meio saiu");
    igual(jogo.capturas[BRANCO], 1, "capturas do branco");
});

teste("Recaptura que tira duas pedras não é ko (pode na hora)", function () {
    // Preto em (1,2) captura uma branca, mas fica num grupo de duas
    // pedras com uma liberdade só. O branco recaptura as duas na hora:
    // a posição não se repete, então não é ko.
    var jogo = montarPosicao([
        ".XOO.....",
        "XO.XO....",
        ".XOO....."
    ], PRETO);
    igual(jogar(jogo, 1, 2), "", "preto joga no meio");
    igual(jogo.capturas[PRETO], 1, "preto capturou uma pedra");
    igual(jogar(jogo, 1, 1), "", "a recaptura do branco é aceita");
    igual(jogo.capturas[BRANCO], 2, "branco capturou duas pedras");
});

// ---------------------------------------------------------------
// Etapa 4: passar a vez e fim de jogo
// ---------------------------------------------------------------
teste("Passar troca a vez e não mexe no tabuleiro", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    var antes = tabuleiroEmTexto(jogo.tabuleiro);
    igual(passar(jogo), "", "branco passa");
    igual(jogo.vez, PRETO, "volta a vez do preto");
    igual(tabuleiroEmTexto(jogo.tabuleiro), antes, "tabuleiro igual");
    igual(jogo.ultimoPasse, BRANCO, "o jogo lembra que o branco passou");
    igual(jogo.fim, false, "um passe não encerra");
});

teste("Dois passes seguidos encerram a partida", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    passar(jogo);
    igual(jogo.fim, true, "a partida acabou");
    igual(jogo.motivoFim, "passes", "motivo do fim");
});

teste("Passe, jogada e outro passe não encerram", function () {
    var jogo = criarJogo(9);
    passar(jogo);           // preto passa
    jogar(jogo, 4, 4);      // branco joga
    passar(jogo);           // preto passa de novo
    igual(jogo.fim, false, "a partida continua");
    igual(jogo.passesSeguidos, 1, "só um passe seguido");
});

teste("Depois do fim, não dá para jogar nem passar", function () {
    var jogo = criarJogo(9);
    passar(jogo);
    passar(jogo);
    igual(jogar(jogo, 4, 4) !== "", true, "jogada recusada");
    igual(jogo.tabuleiro[4][4], VAZIO, "a pedra não foi colocada");
    igual(passar(jogo) !== "", true, "passe recusado");
});

teste("Desistir encerra e dá a vitória ao outro", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    igual(desistir(jogo, BRANCO), "", "branco desiste");
    igual(jogo.fim, true, "a partida acabou");
    igual(jogo.motivoFim, "desistencia", "motivo do fim");
    igual(jogo.vencedor, PRETO, "o preto venceu");
    igual(jogar(jogo, 0, 0) !== "", true, "depois de desistir não dá para jogar");
});

// ---------------------------------------------------------------
// Etapa 5: contagem de pontos (regra chinesa, komi 7,5)
// ---------------------------------------------------------------

// Encerra a partida com dois passes, para entrar na contagem.
/** @param {Jogo} jogo */
function encerrarComPasses(jogo) {
    passar(jogo);
    passar(jogo);
    return jogo;
}

// Duas paredes: preto na coluna 3, branco na coluna 5.
// A coluna 4 fica no meio e encosta nas duas cores (neutra).
function posicaoDuasParedes() {
    var linhas = [];
    for (var i = 0; i < 9; i++) {
        linhas.push("...X.O...");
    }
    return montarPosicao(linhas, PRETO);
}

teste("Tabuleiro vazio: ninguém tem território e o branco vence pelo komi", function () {
    var jogo = encerrarComPasses(criarJogo(9));
    var pontos = calcularPontos(jogo);
    igual(pontos.total[PRETO], 0, "pontos do preto");
    igual(pontos.total[BRANCO], 7.5, "pontos do branco");
    igual(pontos.vencedor, BRANCO, "vencedor");
    igual(pontos.diferenca, 7.5, "diferença");
});

teste("Duas paredes: 36 a 36, mais o komi para o branco", function () {
    var jogo = encerrarComPasses(posicaoDuasParedes());
    var pontos = calcularPontos(jogo);
    igual(pontos.pedras[PRETO], 9, "pedras do preto");
    igual(pontos.territorio[PRETO], 27, "território do preto");
    igual(pontos.total[PRETO], 36, "total do preto");
    igual(pontos.total[BRANCO], 43.5, "total do branco");
    igual(pontos.vencedor, BRANCO, "vencedor");
    igual(pontos.diferenca, 7.5, "diferença");
});

teste("Espaço que encosta nas duas cores é neutro", function () {
    var jogo = encerrarComPasses(posicaoDuasParedes());
    var pontos = calcularPontos(jogo);
    igual(pontos.donos[0][4], VAZIO, "a coluna do meio não é de ninguém");
    igual(pontos.donos[0][0], PRETO, "a esquerda é do preto");
    igual(pontos.donos[0][8], BRANCO, "a direita é do branco");
});

teste("Uma parede só: o tabuleiro todo é do preto", function () {
    var linhas = [];
    for (var i = 0; i < 9; i++) {
        linhas.push("....X....");
    }
    var jogo = encerrarComPasses(montarPosicao(linhas, PRETO));
    var pontos = calcularPontos(jogo);
    igual(pontos.total[PRETO], 81, "total do preto");
    igual(pontos.total[BRANCO], 7.5, "total do branco");
    igual(pontos.vencedor, PRETO, "vencedor");
    igual(pontos.diferenca, 73.5, "diferença");
});

teste("Pedra morta marcada vira território de quem cercou", function () {
    var jogo = posicaoDuasParedes();
    jogo.tabuleiro[0][1] = BRANCO;     // branca perdida no lado do preto
    encerrarComPasses(jogo);

    var antes = calcularPontos(jogo);
    igual(antes.total[PRETO], 9, "sem marcar: o lado esquerdo fica neutro");
    igual(antes.total[BRANCO], 44.5, "sem marcar: a branca conta para o branco");

    igual(marcarGrupoMorto(jogo, 0, 1), "", "marca a branca como morta");
    var depois = calcularPontos(jogo);
    igual(depois.total[PRETO], 36, "depois de marcar: total do preto");
    igual(depois.total[BRANCO], 43.5, "depois de marcar: total do branco");
    igual(depois.donos[0][1], PRETO, "o lugar da pedra morta é do preto");
});

teste("Marcar uma pedra marca o grupo inteiro; clicar de novo desmarca", function () {
    var jogo = posicaoDuasParedes();
    jogo.tabuleiro[0][1] = BRANCO;
    jogo.tabuleiro[0][2] = BRANCO;
    encerrarComPasses(jogo);
    marcarGrupoMorto(jogo, 0, 1);
    igual(jogo.mortas["0,1"], true, "primeira pedra marcada");
    igual(jogo.mortas["0,2"], true, "segunda pedra marcada junto");
    marcarGrupoMorto(jogo, 0, 2);
    igual(jogo.mortas["0,1"], undefined, "primeira pedra desmarcada");
    igual(jogo.mortas["0,2"], undefined, "segunda pedra desmarcada");
});

teste("Só marca pedra, e só na contagem", function () {
    var jogo = posicaoDuasParedes();
    igual(marcarGrupoMorto(jogo, 0, 3) !== "", true, "antes do fim não marca");
    encerrarComPasses(jogo);
    igual(marcarGrupoMorto(jogo, 0, 0) !== "", true, "ponto vazio não marca");
});

teste("Desistência não tem contagem", function () {
    var jogo = posicaoDuasParedes();
    desistir(jogo, PRETO);
    igual(marcarGrupoMorto(jogo, 0, 3) !== "", true, "não marca");
    igual(concordar(jogo, PRETO) !== "", true, "não há acordo a fazer");
    igual(continuarJogando(jogo) !== "", true, "não continua");
});

teste("Com um só concordando, a contagem ainda não acaba", function () {
    var jogo = encerrarComPasses(posicaoDuasParedes());
    igual(concordar(jogo, PRETO), "", "preto concorda");
    igual(jogo.contagemConfirmada, false, "ainda falta o branco");
    igual(emContagem(jogo), true, "continua na contagem");
});

teste("Com os dois concordando, o resultado fica guardado e as marcações travam", function () {
    var jogo = encerrarComPasses(posicaoDuasParedes());
    concordar(jogo, BRANCO);
    concordar(jogo, PRETO);
    igual(jogo.contagemConfirmada, true, "contagem confirmada");
    igual(jogo.vencedor, BRANCO, "vencedor guardado");
    igual(jogo.resultado?.total[BRANCO], 43.5, "resultado guardado");
    igual(marcarGrupoMorto(jogo, 0, 3) !== "", true, "depois do acordo não marca mais");
});

teste("Mudar uma marcação apaga os acordos", function () {
    var jogo = posicaoDuasParedes();
    jogo.tabuleiro[0][1] = BRANCO;
    encerrarComPasses(jogo);
    concordar(jogo, PRETO);
    marcarGrupoMorto(jogo, 0, 1);
    igual(jogo.acordo[PRETO], false, "o acordo do preto foi apagado");
    concordar(jogo, PRETO);
    concordar(jogo, BRANCO);
    igual(jogo.contagemConfirmada, true, "com os dois de novo, confirma");
    igual(jogo.resultado?.total[PRETO], 36, "a pedra marcada entrou na conta");
});

teste("Continuar jogando apaga as marcações e volta à partida", function () {
    var jogo = posicaoDuasParedes();
    jogo.tabuleiro[0][1] = BRANCO;
    encerrarComPasses(jogo);
    var vezAntes = jogo.vez;
    marcarGrupoMorto(jogo, 0, 1);
    concordar(jogo, PRETO);
    igual(continuarJogando(jogo), "", "continua");
    igual(jogo.fim, false, "a partida voltou");
    igual(jogo.mortas["0,1"], undefined, "a marcação foi apagada");
    igual(jogo.acordo[PRETO], false, "o acordo foi apagado");
    igual(jogo.vez, vezAntes, "joga quem jogaria em seguida");
    igual(jogar(jogo, 1, 1), "", "dá para jogar de novo");
    passar(jogo);
    igual(jogo.fim, false, "um passe sozinho não encerra de novo");
    passar(jogo);
    igual(jogo.fim, true, "dois passes encerram de novo");
});

// Grupo preto no canto com dois olhos separados, em (0,0) e (0,2):
//   . X . X
//   X X X X
function posicaoDoisOlhos() {
    return montarPosicao([
        ".X.X.....",
        "XXXX.....",
        "....O...."
    ], PRETO);
}

teste("Vida garantida: grupo com dois olhos", function () {
    var jogo = posicaoDoisOlhos();
    var vivas = vidaGarantida(jogo, PRETO);
    igual(vivas["1,0"], true, "o grupo preto está vivo com certeza");
    igual(vivas["0,1"], true, "todas as pedras do grupo");
    var vivasBrancas = vidaGarantida(jogo, BRANCO);
    igual(vivasBrancas["2,4"], undefined, "a branca sozinha não tem vida garantida");
});

teste("Grupo com vida garantida não pode ser marcado como morto", function () {
    var jogo = encerrarComPasses(posicaoDoisOlhos());
    igual(marcarGrupoMorto(jogo, 1, 1) !== "", true, "marcação recusada");
    igual(jogo.mortas["1,1"], undefined, "nada foi marcado");
    igual(marcarGrupoMorto(jogo, 2, 4), "", "a branca sozinha pode ser marcada");
});

teste("Grupo com um olho só não tem vida garantida", function () {
    var jogo = montarPosicao([
        ".X.......",
        "XX......."
    ], PRETO);
    igual(vidaGarantida(jogo, PRETO)["0,1"], undefined, "um olho só não basta");
});

teste("Paredes abertas não têm vida garantida (aí decide o acordo)", function () {
    // Igual ao teste feito à mão: as paredes estão vivas na prática,
    // mas não há prova matemática, então o jogo deixa marcar e quem
    // trava o erro é o outro jogador, que não concorda.
    var jogo = posicaoDuasParedes();
    igual(vidaGarantida(jogo, PRETO)["0,3"], undefined, "parede preta");
    igual(vidaGarantida(jogo, BRANCO)["0,5"], undefined, "parede branca");
});

teste("Dois olhos grandes também dão vida garantida", function () {
    // Olhos de 2 pontos cada, todos encostados no grupo.
    var jogo = montarPosicao([
        "..X..X...",
        "XXXXXX...",
    ], PRETO);
    igual(vidaGarantida(jogo, PRETO)["1,0"], true, "vivo com dois olhos de 2 pontos");
});

teste("Pontos aparecem com vírgula", function () {
    igual(formatarPontos(43.5), "43,5", "meio ponto");
    igual(formatarPontos(36), "36", "número inteiro");
});

// ---------------------------------------------------------------
// Etapa 6: desfazer jogada
// ---------------------------------------------------------------
teste("Desfazer depois de uma captura devolve as pedras e o placar", function () {
    var jogo = montarPosicao([
        "OX......."
    ], PRETO);
    var antes = tabuleiroEmTexto(jogo.tabuleiro);
    jogar(jogo, 1, 0);                      // preto captura a branca do canto
    igual(jogo.capturas[PRETO], 1, "capturou");
    igual(desfazer(jogo), "", "desfaz");
    igual(tabuleiroEmTexto(jogo.tabuleiro), antes, "o tabuleiro voltou");
    igual(jogo.tabuleiro[0][0], BRANCO, "a branca capturada voltou");
    igual(jogo.capturas[PRETO], 0, "o placar baixou");
    igual(jogo.vez, PRETO, "a vez voltou para o preto");
});

teste("Desfazer várias vezes volta até o início", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    jogar(jogo, 3, 3);
    passar(jogo);
    jogar(jogo, 2, 2);
    igual(desfazer(jogo), "", "desfaz a jogada");
    igual(desfazer(jogo), "", "desfaz o passe");
    igual(desfazer(jogo), "", "desfaz a segunda jogada");
    igual(desfazer(jogo), "", "desfaz a primeira jogada");
    igual(tabuleiroEmTexto(jogo.tabuleiro), tabuleiroEmTexto(criarJogo(9).tabuleiro), "tabuleiro vazio");
    igual(jogo.vez, PRETO, "vez do preto");
    igual(jogo.ultimaJogada, null, "sem última jogada");
    igual(desfazer(jogo) !== "", true, "no início não há mais o que desfazer");
});

teste("Desfazer mantém a regra do ko", function () {
    var jogo = posicaoDeKo();
    jogar(jogo, 1, 2);                      // preto captura no ko
    jogar(jogo, 8, 8);                      // branco joga em outro lugar
    desfazer(jogo);                         // desfaz a jogada do branco
    igual(jogo.vez, BRANCO, "vez do branco de novo");
    igual(jogar(jogo, 1, 1) !== "", true, "recapturar na hora continua proibido");
});

teste("Desfazer um passe", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    igual(desfazer(jogo), "", "desfaz o passe");
    igual(jogo.vez, BRANCO, "volta a vez do branco");
    igual(jogo.passesSeguidos, 0, "nenhum passe seguido");
    igual(jogo.ultimoPasse, VAZIO, "ninguém passou");
});

teste("Na contagem, desfazer o último passe volta a partida", function () {
    var jogo = posicaoDuasParedes();
    jogo.tabuleiro[0][1] = BRANCO;
    encerrarComPasses(jogo);
    marcarGrupoMorto(jogo, 0, 1);
    igual(desfazer(jogo), "", "desfaz o segundo passe");
    igual(jogo.fim, false, "a partida voltou");
    igual(jogo.mortas["0,1"], undefined, "as marcações sumiram");
    igual(jogo.passesSeguidos, 1, "sobrou um passe");
});

teste("Depois de desistir ou da contagem aceita, não dá para desfazer", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    desistir(jogo, BRANCO);
    igual(desfazer(jogo) !== "", true, "depois de desistir");
    igual(podeDesfazer(jogo), false, "botão desligado");

    var outro = encerrarComPasses(posicaoDuasParedes());
    concordar(outro, PRETO);
    concordar(outro, BRANCO);
    igual(desfazer(outro) !== "", true, "depois da contagem aceita");
});

teste("Jogada proibida não entra no histórico", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    jogar(jogo, 4, 4);                      // proibida: já tem pedra
    igual(jogo.historico.length, 1, "só uma jogada guardada");
});

// ---------------------------------------------------------------
// Etapa 7: tabuleiros 13x13 e 19x19
// ---------------------------------------------------------------
teste("Tabuleiros 13x13 e 19x19 começam vazios e com o tamanho certo", function () {
    var tamanhos = [13, 19];
    for (var t = 0; t < tamanhos.length; t++) {
        var n = tamanhos[t];
        var jogo = criarJogo(n);
        igual(jogo.tabuleiro.length, n, "linhas do " + n + "x" + n);
        igual(jogo.tabuleiro[n - 1].length, n, "colunas do " + n + "x" + n);
        igual(jogo.tabuleiro[n - 1][n - 1], VAZIO, "último ponto vazio no " + n + "x" + n);
    }
});

teste("Pontos de estrela: 5 no 9x9 e no 13x13, 9 no 19x19, todos dentro do tabuleiro", function () {
    /** @type {Record<number, number>} */
    var esperado = { 9: 5, 13: 5, 19: 9 };
    var tamanhos = [9, 13, 19];
    for (var t = 0; t < tamanhos.length; t++) {
        var n = tamanhos[t];
        var estrelas = pontosDeEstrela(n);
        igual(estrelas.length, esperado[n], "quantidade no " + n + "x" + n);
        for (var e = 0; e < estrelas.length; e++) {
            igual(estrelas[e][0] >= 0 && estrelas[e][0] < n && estrelas[e][1] >= 0 && estrelas[e][1] < n, true, "estrela dentro do " + n + "x" + n);
        }
        // O centro é sempre ponto de estrela.
        var meio = (n - 1) / 2;
        var temCentro = false;
        for (var m = 0; m < estrelas.length; m++) {
            if (estrelas[m][0] === meio && estrelas[m][1] === meio) {
                temCentro = true;
            }
        }
        igual(temCentro, true, "centro no " + n + "x" + n);
    }
});

teste("Não pode jogar fora do 19x19, mas pode no último ponto", function () {
    var jogo = criarJogo(19);
    igual(jogar(jogo, 19, 0) !== "", true, "linha 19 está fora");
    igual(jogar(jogo, 18, 18), "", "ponto (18,18) está dentro");
});

teste("Captura no canto de baixo do 19x19", function () {
    var linhas = [];
    for (var i = 0; i < 18; i++) {
        linhas.push("...................");
    }
    linhas.push(".................XO");
    var jogo = montarPosicao(linhas, PRETO, 19);
    jogar(jogo, 17, 18);
    igual(jogo.tabuleiro[18][18], VAZIO, "a branca do canto saiu");
    igual(jogo.capturas[PRETO], 1, "capturas do preto");
});

teste("Ko no 13x13 funciona igual", function () {
    var jogo = montarPosicao([
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        "......XO.....",
        ".....XO.O....",
        "......XO....."
    ], PRETO, 13);
    igual(jogar(jogo, 6, 7), "", "preto captura no ko");
    igual(jogar(jogo, 6, 6) !== "", true, "recaptura na hora recusada");
});

teste("Contagem no 13x13 e no 19x19: tabuleiro todo de um só jogador", function () {
    var tamanhos = [13, 19];
    for (var t = 0; t < tamanhos.length; t++) {
        var n = tamanhos[t];
        // Uma parede preta de cima a baixo no meio.
        var linhas = [];
        for (var i = 0; i < n; i++) {
            var linha = "";
            for (var c = 0; c < n; c++) {
                if (c === (n - 1) / 2) {
                    linha = linha + "X";
                } else {
                    linha = linha + ".";
                }
            }
            linhas.push(linha);
        }
        var jogo = encerrarComPasses(montarPosicao(linhas, PRETO, n));
        var pontos = calcularPontos(jogo);
        igual(pontos.total[PRETO], n * n, "preto fica com tudo no " + n + "x" + n);
        igual(pontos.total[BRANCO], 7.5, "branco só com o komi no " + n + "x" + n);
    }
});

teste("Vida garantida e desfazer no 19x19", function () {
    var linhas = [];
    for (var i = 0; i < 17; i++) {
        linhas.push("...................");
    }
    linhas.push("...............XXXX");
    linhas.push("...............X.X.");
    var jogo = montarPosicao(linhas, BRANCO, 19);
    igual(vidaGarantida(jogo, PRETO)["17,18"], true, "grupo com dois olhos no canto");
    jogar(jogo, 0, 0);
    igual(desfazer(jogo), "", "desfaz");
    igual(jogo.tabuleiro[0][0], VAZIO, "a pedra saiu");
});

// ---------------------------------------------------------------
// Etapa 8: salvar (lista de lances, arquivo .sgf e salvamento)
// ---------------------------------------------------------------

// Erro esperado: devolve a mensagem lançada, ou "" se não lançou.
/** @param {() => unknown} funcao */
function erroDe(funcao) {
    try {
        funcao();
    } catch (erro) {
        return erro instanceof Error ? erro.message : String(erro);
    }
    return "";
}

teste("Jogadas e passes entram na lista de lances; desfazer tira o último", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    jogar(jogo, 2, 3);
    igual(jogo.lances.length, 3, "três lances");
    igual(jogo.lances[0].cor, PRETO, "primeiro é do preto");
    igual(jogo.lances[1].passe, true, "segundo é passe");
    igual(jogo.lances[1].cor, BRANCO, "o passe foi do branco");
    jogar(jogo, 4, 4); // proibida: já tem pedra
    igual(jogo.lances.length, 3, "jogada proibida não entra");
    desfazer(jogo);
    igual(jogo.lances.length, 2, "desfazer tira o último");
});

teste("Exportar gera o SGF com tamanho, komi e lances", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4); // centro: coluna e, linha e
    jogar(jogo, 2, 3); // linha 2, coluna 3: "dc"
    passar(jogo);
    var texto = gerarSgf(jogo);
    igual(texto.indexOf("SZ[9]") >= 0, true, "tamanho");
    igual(texto.indexOf("KM[7.5]") >= 0, true, "komi");
    igual(texto.indexOf(";B[ee]") >= 0, true, "lance do preto");
    igual(texto.indexOf(";W[dc]") >= 0, true, "lance do branco");
    igual(texto.indexOf(";B[]") >= 0, true, "passe do preto");
    igual(texto.indexOf("RE[") < 0, true, "sem resultado enquanto a partida segue");
});

teste("Exportar e importar devolve a mesma partida, com o ko valendo", function () {
    var original = criarJogo(9);
    // Monta um ko com lances de verdade (preto captura em (1,2)).
    var lances = [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1], [2, 2], [8, 8], [1, 3], [1, 2]];
    for (var i = 0; i < lances.length; i++) {
        igual(jogar(original, lances[i][0], lances[i][1]), "", "lance " + (i + 1));
    }
    igual(original.capturas[PRETO], 1, "o preto capturou");
    var copia = importarSgf(gerarSgf(original)).jogo;
    igual(tabuleiroEmTexto(copia.tabuleiro), tabuleiroEmTexto(original.tabuleiro), "mesmo tabuleiro");
    igual(copia.capturas[PRETO], 1, "mesmas capturas");
    igual(copia.vez, original.vez, "mesma vez");
    igual(copia.lances.length, lances.length, "mesmos lances");
    igual(jogar(copia, 1, 1) !== "", true, "o ko continua proibindo a recaptura");
    igual(desfazer(copia), "", "o desfazer funciona na partida importada");
});

teste("Exportar guarda o resultado: desistência e contagem", function () {
    var jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    desistir(jogo, BRANCO);
    igual(gerarSgf(jogo).indexOf("RE[B+R]") >= 0, true, "branco desistiu");

    var outro = encerrarComPasses(posicaoDuasParedes());
    concordar(outro, PRETO);
    concordar(outro, BRANCO);
    var esperado = "RE[W+" + existe(outro.resultado, "resultado").diferenca + "]";
    igual(gerarSgf(outro).indexOf(esperado) >= 0, true, "contagem: " + esperado);
});

teste("Importar segue a partida principal e ignora as variações", function () {
    var texto = "(;GM[1]SZ[9];B[ee](;W[cc];B[gg])(;W[dd]))";
    var jogo = importarSgf(texto).jogo;
    igual(jogo.lances.length, 3, "três lances");
    igual(jogo.tabuleiro[2][2], BRANCO, "branco em cc");
    igual(jogo.tabuleiro[3][3], VAZIO, "a variação dd ficou de fora");
});

teste("Importar: 19x19 quando não diz o tamanho, passe como tt e comentários com ]", function () {
    var texto = "(;GM[1]C[comentário com \\] dentro];B[aa]C[oi];W[tt];B[ss])";
    var jogo = importarSgf(texto).jogo;
    igual(jogo.tamanho, 19, "tamanho padrão do SGF");
    igual(jogo.lances[1].passe, true, "tt é passe");
    igual(jogo.tabuleiro[18][18], PRETO, "ss é o canto de baixo");
});

teste("Importar recusa o que este jogo não suporta, sem mudar nada", function () {
    igual(erroDe(function () { importarSgf("isto não é sgf"); }) !== "", true, "texto qualquer");
    igual(erroDe(function () { importarSgf("(;GM[1]SZ[7];B[aa])"); }).indexOf("7") >= 0, true, "tabuleiro 7x7");
    igual(erroDe(function () { importarSgf("(;GM[1]SZ[9]AB[cc][gg];W[ee])"); }).indexOf("handicap") >= 0, true, "pedras de handicap");
    igual(erroDe(function () { importarSgf("(;GM[1]SZ[9];B[ab];W[ee];B[ba];W[aa])"); }).indexOf("suicida") >= 0, true, "lance suicida");
    igual(erroDe(function () { importarSgf("(;GM[1]SZ[9];B[ee];W[ee])"); }).indexOf("lance 2") >= 0, true, "pedra em cima de outra");
    igual(erroDe(function () { importarSgf("(;GM[1]SZ[9];B[zz])"); }) !== "", true, "coordenada fora do tabuleiro");
});

teste("Importar com outro komi avisa que aqui o komi é 7,5", function () {
    var lido = importarSgf("(;GM[1]SZ[9]KM[6.5];B[ee])");
    igual(lido.aviso.indexOf("7,5") >= 0, true, "aviso do komi");
    igual(importarSgf("(;GM[1]SZ[9]KM[7.5];B[ee])").aviso, "", "komi igual, sem aviso");
});

teste("Partida salva (em texto) volta igual e continua valendo as regras", function () {
    var jogo = criarJogo(13);
    jogar(jogo, 0, 1);
    jogar(jogo, 0, 0);
    jogar(jogo, 1, 0); // captura a branca do canto
    // É assim que salvar.js guarda e lê a partida.
    var voltou = JSON.parse(JSON.stringify({ versao: 1, jogo: jogo })).jogo;
    igual(tabuleiroEmTexto(voltou.tabuleiro), tabuleiroEmTexto(jogo.tabuleiro), "mesmo tabuleiro");
    igual(voltou.capturas[PRETO], 1, "mesmas capturas");
    igual(voltou.vez, BRANCO, "mesma vez");
    igual(desfazer(voltou), "", "dá para desfazer depois de carregar");
    igual(voltou.tabuleiro[0][0], BRANCO, "a pedra capturada voltou");
});

// ---------------------------------------------------------------
// Etapa 8b: revisão de lances (refazer a partida até um lance)
// ---------------------------------------------------------------

// Uma partida curta com captura no canto, para os testes abaixo.
function partidaComCaptura() {
    var jogo = criarJogo(9);
    jogar(jogo, 0, 1); // 1: preto
    jogar(jogo, 0, 0); // 2: branco no canto
    jogar(jogo, 1, 0); // 3: preto captura
    passar(jogo);      // 4: branco passa
    jogar(jogo, 4, 4); // 5: preto
    return jogo;
}

teste("Revisão: lance 0 é o tabuleiro vazio e o último é a partida inteira", function () {
    var original = partidaComCaptura();
    var inicio = refazerLances(9, original.lances, 0).jogo;
    igual(tabuleiroEmTexto(inicio.tabuleiro), tabuleiroEmTexto(criarJogo(9).tabuleiro), "tabuleiro vazio");
    var fim = refazerLances(9, original.lances, original.lances.length).jogo;
    igual(tabuleiroEmTexto(fim.tabuleiro), tabuleiroEmTexto(original.tabuleiro), "mesma posição final");
    igual(fim.vez, original.vez, "mesma vez");
});

teste("Revisão: voltar para antes da captura mostra a pedra e o placar de antes", function () {
    var original = partidaComCaptura();
    var antes = refazerLances(9, original.lances, 2).jogo;
    igual(antes.tabuleiro[0][0], BRANCO, "a branca ainda está no canto");
    igual(antes.capturas[PRETO], 0, "ainda sem capturas");
    igual(antes.vez, PRETO, "vez do preto");
    var depois = refazerLances(9, original.lances, 3).jogo;
    igual(depois.tabuleiro[0][0], VAZIO, "a branca foi capturada");
    igual(depois.capturas[PRETO], 1, "uma captura");
    igual(depois.ultimaJogada?.linha, 1, "a última jogada é a da captura");
});

teste("Revisão: o passe aparece certo e números fora da lista são ajustados", function () {
    var original = partidaComCaptura();
    var depoisDoPasse = refazerLances(9, original.lances, 4).jogo;
    igual(depoisDoPasse.ultimaJogada, null, "passe não tem pedra");
    igual(depoisDoPasse.vez, PRETO, "depois do passe do branco, vez do preto");
    igual(refazerLances(9, original.lances, 99).jogo.lances.length, 5, "além do fim vira o fim");
});

teste("Jogar a partir de um lance: os lances seguintes saem e o Desfazer funciona", function () {
    var original = partidaComCaptura();
    var novo = refazerLances(9, original.lances, 3).jogo;
    igual(novo.lances.length, 3, "só os 3 primeiros lances");
    igual(novo.vez, BRANCO, "vez do branco");
    igual(jogar(novo, 8, 8), "", "dá para jogar dali");
    igual(desfazer(novo), "", "desfaz a jogada nova");
    igual(desfazer(novo), "", "desfaz a captura");
    igual(novo.tabuleiro[0][0], BRANCO, "a branca voltou");
});

teste("Revisão de lista com lance proibido para antes dele e explica", function () {
    /** @type {Lance[]} */
    var lances = [{ cor: PRETO, linha: 4, coluna: 4 }, { cor: BRANCO, linha: 4, coluna: 4 }];
    var r = refazerLances(9, lances, 2);
    igual(r.motivo.indexOf("lance 2") >= 0, true, "motivo cita o lance");
    igual(r.jogo.lances.length, 1, "parou antes do lance proibido");
});

// ---------------------------------------------------------------
// Sem jogadas permitidas: o jogador só pode passar
// ---------------------------------------------------------------
// Tabuleiro todo preto com dois olhos: o branco não pode jogar em
// nenhum (seria suicídio), mas o preto pode.
/** @param {Cor} vez */
function posicaoSemJogadaParaBranco(vez) {
    var linhas = [];
    for (var l = 0; l < 9; l++) {
        linhas.push("XXXXXXXXX");
    }
    linhas[0] = ".XXXXXXXX";
    linhas[8] = "XXXXXXXX.";
    return montarPosicao(linhas, vez);
}

teste("Tabuleiro vazio: o jogador da vez tem jogadas permitidas", function () {
    igual(temJogadaPermitida(criarJogo(9)), true, "tabuleiro vazio");
});

teste("Todas as jogadas seriam suicídio: o branco não tem jogada permitida", function () {
    var jogo = posicaoSemJogadaParaBranco(BRANCO);
    igual(temJogadaPermitida(jogo), false, "branco sem jogadas");
    igual(jogo.tabuleiro[0][0], VAZIO, "o jogo de verdade não mudou");
    igual(jogo.historico.length, 0, "nada foi para o histórico");
    igual(passar(jogo), "", "o branco ainda pode passar");
    igual(jogo.fim, false, "um passe só não encerra a partida");
});

teste("Na mesma posição, o preto tem jogada permitida", function () {
    igual(temJogadaPermitida(posicaoSemJogadaParaBranco(PRETO)), true, "preto tem jogadas");
});

teste("Com a partida encerrada, ninguém tem jogada permitida", function () {
    var jogo = criarJogo(9);
    passar(jogo);
    passar(jogo);
    igual(temJogadaPermitida(jogo), false, "partida encerrada");
});

// ---------------------------------------------------------------
// Etapa 11: qual som toca em cada ação (js/sons.js) e o mudo salvo
// ---------------------------------------------------------------

// Faz a ação e devolve o nome do som que tocaria, como tela.js faz.
/** @type {(jogo: Jogo, acao: () => string) => string} */
const somDe = (jogo, acao) => {
    const antes = resumoParaSom(jogo);
    const motivo = acao();
    return somDaAcao(antes, resumoParaSom(jogo), motivo);
};

teste("Som: pedra colocada", () => {
    const jogo = criarJogo(9);
    igual(somDe(jogo, () => jogar(jogo, 4, 4)), "pedra", "jogada comum");
});

teste("Som: captura", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 0, 1);   // preto
    jogar(jogo, 0, 0);   // branco no canto
    igual(somDe(jogo, () => jogar(jogo, 1, 0)), "captura", "preto fecha o canto");
});

teste("Som: jogada proibida (pedra em cima de pedra, suicídio, ko)", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    igual(somDe(jogo, () => jogar(jogo, 4, 4)), "proibida", "em cima de outra pedra");
    const suicidio = montarPosicao([
        ".X.......",
        "X........",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        ".........",
        "........."
    ], BRANCO);
    igual(somDe(suicidio, () => jogar(suicidio, 0, 0)), "proibida", "suicídio no canto");
});

teste("Som: passe e fim de jogo com dois passes", () => {
    const jogo = criarJogo(9);
    igual(somDe(jogo, () => passar(jogo)), "passe", "primeiro passe");
    igual(somDe(jogo, () => passar(jogo)), "fim", "segundo passe encerra");
});

teste("Som: resultado final na contagem aceita e na desistência", () => {
    const jogo = criarJogo(9);
    passar(jogo);
    passar(jogo);
    igual(somDe(jogo, () => concordar(jogo, PRETO)), "marcar", "só um concordou");
    igual(somDe(jogo, () => concordar(jogo, BRANCO)), "vitoria", "os dois concordaram");
    const outro = criarJogo(9);
    igual(somDe(outro, () => desistir(outro, PRETO)), "vitoria", "desistência");
});

teste("Som: desfazer e marcar grupo morto", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    igual(somDe(jogo, () => desfazer(jogo)), "desfazer", "desfazer a jogada");
    jogar(jogo, 4, 4);
    passar(jogo);
    passar(jogo);
    igual(somDe(jogo, () => marcarGrupoMorto(jogo, 4, 4)), "marcar", "marcar grupo morto");
});

teste("Som na revisão: avançar toca o som do lance, voltar toca desfazer", () => {
    // Mesma comparação que irParaLance (revisao.js) faz entre dois lances.
    /** @type {Lance[]} */
    const lances = [
        { cor: PRETO, linha: 0, coluna: 1 },
        { cor: BRANCO, linha: 0, coluna: 0 },
        { cor: PRETO, linha: 1, coluna: 0 },   // captura o canto
        { cor: BRANCO, passe: true },
        { cor: PRETO, passe: true }
    ];
    /** @type {(de: number, para: number) => string} */
    const somEntre = (de, para) => somDaAcao(
        resumoParaSom(refazerLances(9, lances, de).jogo),
        resumoParaSom(refazerLances(9, lances, para).jogo), "");
    igual(somEntre(0, 1), "pedra", "lance 1");
    igual(somEntre(2, 3), "captura", "lance 3 captura");
    igual(somEntre(3, 4), "passe", "lance 4 é passe");
    igual(somEntre(4, 5), "fim", "lance 5: dois passes");
    igual(somEntre(3, 2), "desfazer", "voltar um lance");
    igual(somEntre(5, 0), "desfazer", "voltar ao início");
});

teste("Mudo: a escolha fica salva e nenhum som toca", () => {
    // Guarda o que estava salvo para devolver no fim do teste.
    const salvoAntes = localStorage.getItem(CHAVE_MUDO);
    const mudoAntes = mudo;
    try {
        definirMudo(true);
        igual(lerMudo(), true, "mudo ligado salvo");
        const contextoAntes = contextoAudio;
        tocarSom("pedra");
        igual(contextoAudio, contextoAntes, "no mudo, o áudio nem é preparado");
        definirMudo(false);
        igual(lerMudo(), false, "mudo desligado salvo");
    } finally {
        // definirMudo também grava no localStorage; logo abaixo o valor
        // salvo antes do teste volta.
        definirMudo(mudoAntes);
        if (salvoAntes === null) {
            localStorage.removeItem(CHAVE_MUDO);
        } else {
            localStorage.setItem(CHAVE_MUDO, salvoAntes);
        }
    }
});

teste("Som: no mudo, o primeiro toque na página não prepara o áudio", () => {
    const salvoAntes = localStorage.getItem(CHAVE_MUDO);
    const mudoAntes = mudo;
    try {
        definirMudo(true);
        const contextoAntes = contextoAudio;
        aquecerAudio();
        igual(contextoAudio, contextoAntes, "áudio continua sem preparar");
    } finally {
        definirMudo(mudoAntes);
        if (salvoAntes === null) {
            localStorage.removeItem(CHAVE_MUDO);
        } else {
            localStorage.setItem(CHAVE_MUDO, salvoAntes);
        }
    }
});

// ---------------------------------------------------------------
// Etapa 12: o Mestre e o balão de fala
// ---------------------------------------------------------------
teste("Balão: o texto aparece letra por letra", () => {
    const conversa = criarConversa(["Olá!"]);
    igual(textoVisivel(conversa), "", "começa vazio");
    igual(escreverLetra(conversa), "O", "primeira letra");
    escreverLetra(conversa);
    igual(textoVisivel(conversa), "Ol", "duas letras");
    igual(falaCompleta(conversa), false, "ainda não completa");
    escreverLetra(conversa);
    escreverLetra(conversa);
    igual(falaCompleta(conversa), true, "completa depois de 4 letras");
    igual(escreverLetra(conversa), "", "fala completa não ganha mais letras");
});

teste("Balão: Continuar completa a fala, depois passa para a próxima e termina na última", () => {
    const conversa = criarConversa(["Primeira fala", { texto: "Segunda", expressao: "feliz" }]);
    escreverLetra(conversa);
    continuarConversa(conversa);
    igual(textoVisivel(conversa), "Primeira fala", "completou a fala de uma vez");
    igual(conversa.indice, 0, "continua na primeira fala");
    continuarConversa(conversa);
    igual(conversa.indice, 1, "passou para a segunda");
    igual(textoVisivel(conversa), "", "segunda começa vazia");
    igual(falaAtual(conversa)?.expressao, "feliz", "fala com expressão do Mestre");
    igual(ehUltimaFala(conversa), true, "é a última");
    continuarConversa(conversa);
    igual(conversa.terminou, false, "primeiro completa a última fala");
    continuarConversa(conversa);
    igual(conversa.terminou, true, "depois da última, termina");
    igual(textoVisivel(conversa), "", "conversa terminada não mostra texto");
});

teste("Balão: Pular termina a conversa na hora; conversa sem falas já nasce terminada", () => {
    const conversa = criarConversa(["Uma", "Duas", "Três"]);
    pularConversa(conversa);
    igual(conversa.terminou, true, "pulou");
    continuarConversa(conversa);
    igual(conversa.terminou, true, "continuar depois de pular não faz nada");
    igual(criarConversa([]).terminou, true, "sem falas");
});

teste("Mestre: todas as poses e expressões têm o mesmo tamanho e só cores conhecidas", () => {
    for (const pose of /** @type {Pose[]} */ (Object.keys(POSES))) {
        for (const expressao of /** @type {Expressao[]} */ (Object.keys(EXPRESSOES))) {
            for (const extra of [{}, { piscando: true }, { falando: true }, { barba: true }]) {
                const grade = gradeDoMestre({ pose, expressao, ...extra });
                const nome = `${pose}/${expressao}/${JSON.stringify(extra)}`;
                igual(grade.length, MESTRE_ALTURA, `${nome}: altura`);
                for (const linha of grade) {
                    igual(linha.length, MESTRE_LARGURA, `${nome}: largura`);
                    for (const letra of linha) {
                        igual(letra === "." || letra in COR_MESTRE, true, `${nome}: cor "${letra}"`);
                    }
                }
            }
        }
    }
});

teste("Mestre: piscando fecha os olhos e falando abre a boca", () => {
    const parado = gradeDoMestre();
    const piscando = gradeDoMestre({ piscando: true });
    const falando = gradeDoMestre({ falando: true });
    igual(parado[11][11], "k", "olho aberto");
    igual(piscando[11][11], "p", "olho fechado mostra a pele");
    igual(parado[16][15], "w", "boca fechada (barba)");
    igual(falando[16][15], "m", "boca aberta");
});

// ---------------------------------------------------------------
// Etapa 12b: dica e comentários do Mestre (js/analise.js)
// ---------------------------------------------------------------

// Monta um jogo 9x9 a partir de um desenho: "X" preto, "O" branco,
// "." vazio. As linhas que faltarem ficam vazias.
/** @type {(desenho: string[], vez?: Cor) => Jogo} */
const posicao = (desenho, vez = PRETO) => {
    const jogo = criarJogo(9);
    desenho.forEach((texto, linha) => {
        [...texto].forEach((letra, coluna) => {
            jogo.tabuleiro[linha][coluna] = letra === "X" ? PRETO : letra === "O" ? BRANCO : VAZIO;
        });
    });
    jogo.vez = vez;
    return jogo;
};

// Faz o lance numa cópia e devolve os comentários do Mestre sobre ele.
/** @type {(antes: Jogo, lance: Lance) => import("../js/analise.js").Comentario[]} */
const comentar = (antes, lance) => {
    const depois = JSON.parse(JSON.stringify(antes));
    igual(fazerLance(depois, lance), "", "lance do teste permitido");
    return comentarLance(antes, depois, lance);
};

/** @type {(obtido: unknown, esperado: unknown, descricao: string) => void} */
const mesmoPonto = (obtido, esperado, descricao) =>
    igual(JSON.stringify(obtido), JSON.stringify(esperado), descricao);

// A dica de uma partida em andamento (que sempre tem uma).
/** @param {Jogo} jogo */
const dicaDe = jogo => existe(dicaPara(jogo), "dica");

teste("Análise: acha os grupos em atari de cada cor", () => {
    const jogo = posicao(["XOX", "X"]);
    igual(gruposEmAtari(jogo, BRANCO).length, 1, "branco em atari");
    igual(gruposEmAtari(jogo, PRETO).length, 0, "preto com 2 liberdades");
});

teste("Dica: captura um grupo em atari, mostrando as pedras e depois o ponto", () => {
    const dica = dicaDe(posicao(["OX"]));
    igual(dica.tipo, "capturar", "tipo");
    mesmoPonto(dica.ponto, [1, 0], "ponto da captura");
    mesmoPonto(dica.pedras, [[0, 0]], "destaca só a pedra em atari");
    igual(dica.regiao, null, "sem região");
    igual(existe(dica.falaOndeOlhar, "fala do 1º clique").texto.length > 0 && dica.falaPonto.texto.length > 0, true, "duas falas");
});

teste("Dica: salva o próprio grupo em atari estendendo para ter 2 liberdades", () => {
    const dica = dicaDe(posicao(["XO"]));
    igual(dica.tipo, "salvar", "tipo");
    mesmoPonto(dica.ponto, [1, 0], "ponto da fuga");
});

teste("Dica: salvar um grupo maior vem antes de capturar uma pedra", () => {
    // Preto de 3 pedras em atari no canto; uma pedra branca em atari longe.
    const jogo = posicao(["XXX", "OOO", "", "", "", "....X", "....OX", "....X"]);
    igual(capturasPossiveis(jogo, PRETO).length, 1, "a captura existe");
    const dica = dicaDe(jogo);
    igual(dica.tipo, "salvar", "salvar o grupo de 3");
    mesmoPonto(dica.ponto, [0, 3], "ponto da fuga");
});

teste("Dica: não manda fugir quando a fuga não dá 2 liberdades", () => {
    const jogo = posicao(["XO", ".", "O"]);
    igual(salvamentosPossiveis(jogo, PRETO, gruposEmAtari(jogo, PRETO)[0]).length, 0, "nenhuma fuga provada");
    igual(dicaDe(jogo).tipo !== "salvar", true, "a dica não é salvar");
});

teste("Dica: dá atari num grupo com 2 liberdades", () => {
    const dica = dicaDe(posicao(["", "", "", "....X", "....O", "....X"]));
    igual(dica.tipo, "atari", "tipo");
    igual(JSON.stringify([[4, 3], [4, 5]]).includes(JSON.stringify(dica.ponto)), true, "uma das duas liberdades");
    mesmoPonto(dica.pedras, [[4, 4]], "destaca só o grupo do adversário");
});

teste("Dica: uma captura de dois grupos no mesmo lance destaca os dois", () => {
    const dica = dicaDe(posicao(["O.OX", "X.X"]));
    igual(dica.tipo, "capturar", "tipo");
    mesmoPonto(dica.ponto, [0, 1], "ponto que captura os dois");
    mesmoPonto(dica.pedras, [[0, 0], [0, 2]], "as duas pedras");
    igual(existe(dica.falaOndeOlhar, "fala do 1º clique").texto.includes("estes grupos"), true, "a fala diz que são grupos");
});

teste("Dica: no tabuleiro vazio, aponta um ponto de estrela de canto", () => {
    const dica = dicaDe(criarJogo(9));
    igual(dica.tipo, "canto", "tipo");
    mesmoPonto(dica.ponto, [2, 2], "estrela do canto");
    mesmoPonto(dica.regiao, { linhaMin: 0, linhaMax: 4, colunaMin: 0, colunaMax: 4 }, "região do canto");
    igual(dica.pedras.length, 0, "sem pedras para destacar");
    igual(dicaDe(criarJogo(19)).ponto?.[0], 3, "no 19x19, a estrela fica na 4ª linha");
});

teste("Dica: avisa das próprias pedras em atari que nenhum lance salva", () => {
    // Posição de uma partida de verdade: as 2 brancas da direita saem agora;
    // as 2 pretas da esquerda, se fugirem, continuam com uma liberdade.
    const jogo = posicao([".XXX", ".OOOX", ".OXOXX", "..XOX.XXX", "OOOOOXXOO", ".X.OXXXX", "...OOOX", "...O.OOO", "...OO.O"]);
    const dica = dicaDe(jogo);
    igual(dica.tipo, "capturar", "tipo");
    mesmoPonto(dica.pedras, [[4, 7], [4, 8]], "destaca só as brancas");
    const aviso = textoDa(existe(dica.aviso, "aviso"));
    igual(aviso.includes("suas 2 pedras em atari"), true, aviso);
    igual(aviso.length <= 110, true, "curto, para caber no celular");
    igual(dicaDe(posicao(["XO"])).aviso, null, "pedra que dá para salvar não tem aviso");
});

teste("Dica: com uma pedra perdida em atari, o Mestre não diz que nenhum grupo está em perigo", () => {
    const dica = dicaDe(posicao(["XOO", ".", "OO"]));
    igual(dica.tipo, "canto", "tipo");
    igual(textoDa(existe(dica.falaOndeOlhar, "fala do 1º clique")).includes("perigo"), false, "não nega o perigo");
    igual(textoDa(existe(dica.aviso, "aviso")).includes("sua pedra em atari"), true, "avisa da pedra");
    igual(textoDa(existe(dicaDe(criarJogo(9)).falaOndeOlhar, "fala")).includes("Nenhum grupo está em perigo"), true, "sem atari, a fala de sempre");
});

teste("Dica: sem nada para provar, o Mestre diz que não há nada urgente", () => {
    const jogo = posicao(["", "", "..X...O", "", "", "", "..O...X"]);
    const dica = dicaDe(jogo);
    igual(dica.tipo, "nada", "tipo");
    igual(dica.ponto, null, "sem ponto");
    igual(dica.falaOndeOlhar, null, "só uma fala");
    igual(dicaPara({ ...jogo, fim: true }), null, "partida acabada não tem dica");
});

teste("Dica: respeita o ko e não manda recapturar na hora", () => {
    const jogo = posicao([".XO", "XO.O", ".XO"]);
    igual(jogar(jogo, 1, 2), "", "preto toma o ko");
    igual(dicaDe(jogo).tipo !== "capturar", true, "branco não pode retomar agora");
});

teste("Comentário: captura", () => {
    const [comentario] = comentar(posicao(["OX"]), { cor: PRETO, linha: 1, coluna: 0 });
    igual(comentario.texto.includes("tirou 1 pedra"), true, comentario.texto);
    igual(comentario.pedras, undefined, "a pedra saiu: nada para contornar");
});

teste("Comentário: ko explicado, marcando o ponto que não pode ser retomado", () => {
    const comentarios = comentar(posicao([".XO", "XO.O", ".XO"]), { cor: PRETO, linha: 1, coluna: 2 });
    igual(comentarios[0].texto.includes("ko"), true, comentarios[0].texto);
    mesmoPonto(comentarios[0].ponto, [1, 1], "ponto do ko");
    mesmoPonto(comentarios[0].pedras, [[1, 2]], "contorna a pedra nova");
    igual(comentarios.some(c => c.texto.includes("Xiǎoxīn")), false, "ko não é auto-atari");
});

teste("Comentário: auto-atari", () => {
    // A pedra preta entra entre duas brancas e fica com 1 liberdade.
    const [comentario] = comentar(posicao(["O.O"]), { cor: PRETO, linha: 0, coluna: 1 });
    igual(comentario.texto.includes("em atari"), true, comentario.texto);
});

teste("Comentário: captura perdida, com o ponto onde dava para capturar", () => {
    const comentarios = comentar(posicao(["OX"]), { cor: PRETO, linha: 8, coluna: 8 });
    const perdida = comentarios.find(c => c.texto.startsWith("Dava para capturar"));
    igual(perdida !== undefined, true, "comentou a captura perdida");
    mesmoPonto(perdida?.ponto, [1, 0], "ponto marcado");
});

teste("Comentário: grupo abandonado em atari", () => {
    const comentarios = comentar(posicao(["XO"]), { cor: PRETO, linha: 8, coluna: 8 });
    igual(comentarios.some(c => c.texto.includes("continuou assim")), true, "grupo abandonado");
});

teste("Comentário: atari dado e defesa", () => {
    const atari = comentar(posicao(["", "", "", "....X", "....O", "....X"]), { cor: PRETO, linha: 4, coluna: 3 });
    igual(atari.some(c => c.texto.startsWith("Atari!")), true, "deu atari");
    const defesa = comentar(posicao(["XO"]), { cor: PRETO, linha: 1, coluna: 0 });
    igual(defesa.some(c => c.texto.startsWith("Boa defesa")), true, "saiu do atari");
    igual(defesa.some(c => c.texto.startsWith("Dava para capturar")), false, "defesa não conta como captura perdida");
});

teste("Comentário: contorna só as pedras de que o Mestre fala", () => {
    /** @type {(inicio: string, desenho: string[], lance: [number, number]) => string} */
    const contorno = (inicio, desenho, [linha, coluna]) => {
        const comentario = existe(comentar(posicao(desenho), { cor: PRETO, linha, coluna }).find(({ texto }) => texto.includes(inicio)), inicio);
        return existe(comentario.pedras, "pedras").map(pedra => pedra.join(",")).sort().join(" ");
    };
    igual(contorno("ficou em atari", [".O.", "X.O", "XO.", "O.."], [0, 0]), "0,0 1,0 2,0", "auto-atari: o grupo inteiro");
    igual(contorno("continuou assim", ["XXO", "O.."], [8, 8]), "0,0 0,1", "grupo abandonado");
    igual(contorno("Dava para capturar", ["OOX", "X.OX", "..X"], [8, 8]), "0,0 0,1 1,2", "captura perdida: os dois grupos do mesmo ponto");
    igual(contorno("Atari!", ["XO.OX", "X...X"], [0, 2]), "0,1 0,3", "atari nos dois lados");
    igual(contorno("Atari!", ["OX", "...X", "..XO"], [2, 4]), "2,3", "atari: não inclui a pedra longe, também em atari");
    igual(contorno("Boa defesa", ["XO"], [1, 0]), "0,0 1,0", "defesa: com a pedra nova");
});

teste("Comentário: passe e fim da partida; lance comum não tem comentário", () => {
    const jogo = criarJogo(9);
    const [passe] = comentar(jogo, { cor: PRETO, passe: true });
    igual(passe.texto.includes("passou"), true, "passe");
    passar(jogo);
    const [fim] = comentar(jogo, { cor: BRANCO, passe: true });
    igual(fim.texto.includes("dois passes"), true, "fim");
    igual(comentar(criarJogo(9), { cor: PRETO, linha: 4, coluna: 4 }).length, 0, "nada a dizer");
});

// ---------------------------------------------------------------
// Etapa 13: lições do Mestre e o Mestre como adversário
// ---------------------------------------------------------------

// Transforma a "solucao" de um passo (licoes.js) numa ação.
/** @type {(solucao: import("../js/licoes.js").Passo["solucao"], estado: EstadoDoExercicio) => AcaoNaLicao} */
const acaoDaSolucao = (solucao, estado) =>
    solucao === "passe" ? { tipo: "passe" }
    : solucao === "certa" ? { tipo: "resposta", indice: opcoesDoPlacar(estado.jogo).findIndex(({ certa }) => certa) }
    : { tipo: "ponto", linha: solucao[0], coluna: solucao[1] };

// Começa o exercício "e" da lição de id "id".
/** @type {(id: string, e: number) => EstadoDoExercicio} */
const exercicioDe = (id, e) => iniciarExercicio(existe(LICOES.find(licao => licao.id === id), "lição " + id).exercicios[e]);

// Sorteio que sempre dá a mesma sequência (para os testes repetirem).
const sorteioFixo = () => {
    let semente = 7;
    return () => (semente = (semente * 16807) % 2147483647) / 2147483647;
};

teste("Lições: são 6, com ids diferentes, e todo exercício tem solução", () => {
    igual(LICOES.length, 6, "número de lições");
    igual(new Set(LICOES.map(({ id }) => id)).size, 6, "ids diferentes");
    for (const { id, exercicios } of LICOES) {
        exercicios.forEach((exercicio, e) => {
            const estado = iniciarExercicio(exercicio);
            exercicio.passos.forEach((passo, p) => {
                const { certo } = agirNaLicao(estado, acaoDaSolucao(passo.solucao, estado));
                igual(certo, true, `${id}, exercício ${e + 1}, passo ${p + 1}`);
            });
            igual(estado.concluido, true, `${id}, exercício ${e + 1} concluído`);
        });
    }
});

teste("Lição: lance que não cumpre o objetivo é desfeito e o Mestre explica", () => {
    const estado = exercicioDe("capturar", 0);
    const { certo, falas } = agirNaLicao(estado, { tipo: "ponto", linha: 0, coluna: 0 });
    igual(certo, false, "errou");
    igual(falas.length, 1, "o Mestre fala");
    igual(estado.jogo.tabuleiro[0][0], VAZIO, "a pedra saiu");
    igual(estado.jogo.vez, PRETO, "continua a vez do jogador");
    igual(estado.passo, 0, "o passo não avançou");
});

teste("Lição: jogada recusada pelas regras mostra o motivo", () => {
    const { certo, motivo } = agirNaLicao(exercicioDe("liberdades", 1), { tipo: "ponto", linha: 4, coluna: 4 });
    igual(certo, false, "errou");
    igual(motivo, "Já tem uma pedra aí.", "motivo das regras");
});

teste("Lição: erro num ponto conhecido usa a fala daquele ponto", () => {
    const { falas } = agirNaLicao(exercicioDe("olhos", 1), { tipo: "ponto", linha: 8, coluna: 1 });
    igual(textoDa(falas[0]).includes("dois pontos só"), true, textoDa(falas[0]));
});

teste("Lição do ko: a recusa conta como acerto e o Mestre responde em outro lugar", () => {
    const estado = exercicioDe("ko", 1);
    const recusa = agirNaLicao(estado, { tipo: "ponto", linha: 4, coluna: 2 });
    igual(recusa.certo, true, "viu a recusa");
    igual(recusa.motivo.startsWith("Ko"), true, recusa.motivo);
    igual(agirNaLicao(estado, { tipo: "ponto", linha: 7, coluna: 7 }).certo, true, "jogou em outro lugar");
    igual(estado.jogo.tabuleiro[1][7], BRANCO, "o 7,7 estava ocupado: o Mestre jogou no próximo da lista");
    igual(estado.jogo.vez, PRETO, "vez do jogador de novo");
});

teste("Lição: passar fora de hora é erro; clicar quando é hora de passar também", () => {
    const estado = exercicioDe("liberdades", 0);
    igual(agirNaLicao(estado, { tipo: "passe" }).certo, false, "passe fora de hora");
    igual(estado.jogo.passesSeguidos, 0, "não passou");
    const contagem = exercicioDe("contagem", 0);
    igual(agirNaLicao(contagem, { tipo: "ponto", linha: 0, coluna: 0 }).certo, false, "era hora de passar");
    igual(contagem.jogo.tabuleiro[0][0], VAZIO, "nada foi jogado");
});

teste("Lição: ao começar um passo novo, o Mestre fala as falas dele", () => {
    const estado = exercicioDe("contagem", 0);
    const { falas } = agirNaLicao(estado, { tipo: "passe" });
    igual(falas.some(fala => textoDa(fala).includes("pedras mortas")), true, "explica a marcação");
    const marcou = agirNaLicao(estado, { tipo: "ponto", linha: 4, coluna: 1 });
    igual(marcou.falas.some(fala => textoDa(fala).includes("indicar quem ganhou")), true, "explica a pergunta do placar");
});

teste("Lição da contagem: marcar um grupo vivo é erro e a marcação é desfeita", () => {
    const estado = exercicioDe("contagem", 0);
    agirNaLicao(estado, { tipo: "passe" });
    igual(emContagem(estado.jogo), true, "o Mestre passou também");
    igual(agirNaLicao(estado, { tipo: "ponto", linha: 0, coluna: 4 }).certo, false, "parede preta não está morta");
    igual(Object.keys(estado.jogo.mortas).length, 0, "nada ficou marcado");
    igual(agirNaLicao(estado, { tipo: "ponto", linha: 4, coluna: 1 }).certo, true, "pedra branca morta");
});

teste("Placar: a resposta certa é a do calcularPontos; as erradas explicam o erro", () => {
    const estado = exercicioDe("contagem", 0);
    agirNaLicao(estado, { tipo: "passe" });
    agirNaLicao(estado, { tipo: "ponto", linha: 4, coluna: 1 });
    const opcoes = opcoesDoPlacar(estado.jogo);
    igual(opcoes.length, 3, "três respostas");
    igual(opcoes.find(({ certa }) => certa)?.texto, "Preto vence por 1,5", "a certa");
    igual(opcoes.some(({ texto }) => texto === "Preto vence por 9"), true, "esquecendo o komi");
    const errada = agirNaLicao(estado, { tipo: "resposta", indice: opcoes.findIndex(({ certa }) => !certa) });
    igual(errada.certo, false, "resposta errada");
    const certa = agirNaLicao(estado, { tipo: "resposta", indice: opcoes.findIndex(({ certa }) => certa) });
    igual(certa.falas.some(fala => textoDa(fala).includes("= 45")), true, "explica a conta");
});

teste("Progresso: a partida contra o Mestre só é liberada com todas as lições", () => {
    igual(todasAsLicoesFeitas([]), false, "nenhuma");
    igual(todasAsLicoesFeitas(["liberdades", "capturar"]), false, "duas");
    igual(todasAsLicoesFeitas(LICOES.map(({ id }) => id)), true, "todas");
});

teste("Mestre adversário: captura quando pode", () => {
    const jogo = posicao(["", "", "", "....O", "...OX", "....O"], BRANCO);
    mesmoPonto(escolherLanceDoMestre(jogo, "mestre", sorteioFixo()), [4, 5], "captura");
});

teste("Mestre adversário: não tapa os próprios olhos e passa quando não há o que ganhar", () => {
    const linhas = Array(9).fill("OOOOOOOOO");
    linhas[0] = ".OOOOOOOO";
    linhas[8] = "OOOOOOOO.";
    const jogo = posicao(linhas, BRANCO);
    igual(escolherLanceDoMestre(jogo, "mestre", sorteioFixo()), null, "passa em vez de tapar o olho");
    const comOlhos = posicao([".O.OX", "OOOOX", "XXXXX"], BRANCO);
    const lance = escolherLanceDoMestre(comOlhos, "aprendiz", sorteioFixo());
    igual(lance !== null && lance[0] === 0 && (lance[1] === 0 || lance[1] === 2), false, "não joga dentro do olho");
});

teste("Mestre contra Mestre: partida inteira sem lance proibido, até dois passes", () => {
    for (const nivel of /** @type {NivelDoMestre[]} */ (["mestre", "aprendiz"])) {
        const jogo = criarJogo(9);
        const sortear = sorteioFixo();
        for (let i = 0; i < 400 && !jogo.fim; i++) {
            const ponto = escolherLanceDoMestre(jogo, nivel, sortear);
            igual(ponto === null ? passar(jogo) : jogar(jogo, ...ponto), "", `${nivel}, lance ${i + 1}`);
        }
        igual(jogo.fim, true, `${nivel}: a partida acabou com dois passes`);
    }
});

teste("Partida contra o Mestre: comenta captura e perigo, mas não lance comum", () => {
    const antes = posicao(["OX"]);
    const depois = JSON.parse(JSON.stringify(antes));
    jogar(depois, 1, 0);
    igual(comentarioNaPartida(antes, depois, { cor: PRETO, linha: 1, coluna: 0 })?.texto.startsWith("Tízi"), true, "captura");
    const calmo = criarJogo(9);
    const depoisCalmo = JSON.parse(JSON.stringify(calmo));
    jogar(depoisCalmo, 4, 4);
    igual(comentarioNaPartida(calmo, depoisCalmo, { cor: PRETO, linha: 4, coluna: 4 }), null, "nada a dizer");
});

// ---------------------------------------------------------------
// Personagens dos jogadores (js/personagens.js)
// ---------------------------------------------------------------

teste("Personagens: 4 desenhos completos, com cor para cada letra", () => {
    igual(IDS_DOS_PERSONAGENS.length, 4, "quatro personagens");
    for (const id of IDS_DOS_PERSONAGENS) {
        const { cabeca } = PERSONAGENS[id];
        igual(cabeca.length + CORPO_DO_PERSONAGEM.length, PERSONAGEM_ALTURA, `${id}: altura`);
        igual([...cabeca, ...CORPO_DO_PERSONAGEM].every(linha => [...linha].length === 16), true, `${id}: meias linhas de 16`);
        const cores = coresDoPersonagem(id);
        for (const expressao of /** @type {ExpressaoDoPersonagem[]} */ (Object.keys(EXPRESSOES_DO_PERSONAGEM))) {
            const grade = gradeDoPersonagem(id, { expressao });
            igual(grade.length, PERSONAGEM_ALTURA, `${id}/${expressao}: linhas`);
            igual(grade.every(linha => linha.length === PERSONAGEM_LARGURA), true, `${id}/${expressao}: largura`);
            const semCor = grade.flat().filter(letra => letra !== "." && !cores[letra]);
            igual(semCor.join(""), "", `${id}/${expressao}: letras sem cor`);
        }
    }
});

teste("Personagens: expressões e piscada mudam o desenho", () => {
    /** @param {import("../js/personagens.js").OpcoesDoPersonagem} opcoes */
    const emTexto = opcoes => gradeDoPersonagem("monge", opcoes).map(linha => linha.join("")).join("\n");
    const neutro = emTexto({});
    /** @type {import("../js/personagens.js").OpcoesDoPersonagem[]} */
    const variacoes = [{ expressao: "feliz" }, { expressao: "susto" }, { expressao: "triste" }, { expressao: "pensando" }, { piscando: true }];
    for (const opcoes of variacoes) {
        igual(emTexto(opcoes) !== neutro, true, JSON.stringify(opcoes));
    }
});

teste("Personagens: pensando leva a mão ao queixo, e a piscada não tira a mão", () => {
    /** @param {number} coluna */
    const x = coluna => coluna + MARGEM_PERSONAGEM;
    for (const id of IDS_DOS_PERSONAGENS) {
        const normal = gradeDoPersonagem(id);
        const pensando = gradeDoPersonagem(id, { expressao: "pensando" });
        const piscando = gradeDoPersonagem(id, { expressao: "pensando", piscando: true });
        igual(normal[28][x(28)], "p", `${id}: mão caída no normal`);
        igual(pensando[28][x(28)], ".", `${id}: a mão saiu de baixo`);
        igual(pensando[17][x(19)], "p", `${id}: a mão está no queixo`);
        igual(piscando[17][x(19)], "p", `${id}: piscando, a mão continua no queixo`);
        igual(pensando[11][x(11)] + pensando[12][x(11)], "kp", `${id}: olhos para cima`);
    }
    igual(gradeDaBolha(0)[3], ".kwwwwwwwwwwwk.", "balão sem pontinhos");
    igual(gradeDaBolha(3)[3], ".kwwkwwkwwkwwk.", "balão com as três reticências");
});

teste("Personagens: detalhes atrás do corpo não cobrem o corpo", () => {
    // A cauda da raposa passa atrás da manga: a manga continua lá.
    const raposa = gradeDoPersonagem("raposa");
    const espadachim = gradeDoPersonagem("espadachim");
    igual(raposa[25][CORPO_LARGURA - 1 - 2 + MARGEM_PERSONAGEM], "k", "contorno da manga direita");
    igual(raposa[20].slice(-6).join("").includes("w"), true, "ponta branca da cauda aparece");
    igual(espadachim[15].slice(0, 9).join("").includes("y"), true, "guarda da espada aparece");
});

teste("Escolha dos jogadores: lê o que foi guardado e corrige o que não vale", () => {
    igual(lerJogadores(null)[PRETO].personagem, "espadachim", "sem nada guardado: padrão do Preto");
    igual(lerJogadores("{quebrado")[BRANCO].personagem, "raposa", "texto quebrado: padrão do Branco");
    const lidos = lerJogadores(JSON.stringify({
        [PRETO]: { personagem: "princesa", nome: "   Ana   Clara  " },
        [BRANCO]: { personagem: "dragao", nome: "Um nome comprido demais" }
    }));
    igual(lidos[PRETO].personagem, "princesa", "personagem válido");
    igual(lidos[PRETO].nome, "Ana Clara", "espaços limpos");
    igual(lidos[BRANCO].personagem, "raposa", "personagem que não existe volta ao padrão");
    igual(lidos[BRANCO].nome.length, NOME_MAXIMO, "nome cortado no tamanho máximo");
    const iguais = lerJogadores(JSON.stringify({ [PRETO]: { personagem: "monge" }, [BRANCO]: { personagem: "monge" } }));
    igual(iguais[PRETO].personagem, "monge", "o Preto fica com o dele");
    igual(iguais[BRANCO].personagem !== "monge", true, "o Branco fica com outro");
});

teste("Escolha dos jogadores: nomes nos textos, ou a cor quando não há nome", () => {
    const jogadores = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana" } }));
    igual(textoDaVezDe(jogadores, PRETO), "Vez de Ana (Preto)", "com nome");
    igual(textoDaVezDe(jogadores, BRANCO), "Vez do Branco", "sem nome");
    igual(quemJoga(jogadores, PRETO), "Ana (Preto)", "quem joga, com nome");
    igual(quemJoga(null, BRANCO), "Branco", "contra o Mestre: só a cor");
    igual(nomeDoJogador(jogadores, PRETO), "Ana", "nome curto");
    igual(nomeDoJogador(jogadores, BRANCO), "Branco", "nome curto sem nome");
});

teste("Reações dos personagens: captura, desfazer, vitória e desistência", () => {
    const antes = posicao(["OX"]);
    const depois = JSON.parse(JSON.stringify(antes));
    jogar(depois, 1, 0); // o Preto captura a pedra branca do canto
    const captura = reacoesDoLance(resumoParaPersonagens(antes), resumoParaPersonagens(depois));
    igual(captura[PRETO], "comemorar", "quem capturou comemora");
    igual(captura[BRANCO], "susto", "quem perdeu a pedra leva susto");
    desfazer(depois);
    const desfeito = reacoesDoLance(resumoParaPersonagens(antes), resumoParaPersonagens(depois));
    igual(desfeito[PRETO] === null && desfeito[BRANCO] === null, true, "desfazer não reage");

    const jogo = criarJogo(9);
    const inicio = resumoParaPersonagens(jogo);
    igual(expressaoDoJogador(inicio, PRETO), "pensando", "durante a partida: o da vez pensa");
    igual(expressaoDoJogador(inicio, BRANCO), "neutro", "e o outro espera");
    desistir(jogo, PRETO);
    const fim = resumoParaPersonagens(jogo);
    const desistencia = reacoesDoLance(inicio, fim);
    igual(desistencia[BRANCO], "vitoria", "quem venceu comemora a vitória");
    igual(desistencia[PRETO], "derrota", "quem desistiu fica triste");
    igual(expressaoDoJogador(fim, BRANCO), "feliz", "depois: vencedor feliz");
    igual(expressaoDoJogador(fim, PRETO), "triste", "depois: perdedor triste");

    const contagem = criarJogo(9);
    jogar(contagem, 4, 4);
    passar(contagem);
    passar(contagem);
    const antesDoAcordo = resumoParaPersonagens(contagem);
    igual(antesDoAcordo.acabou, false, "dois passes ainda não é o fim: falta a contagem");
    concordar(contagem, PRETO);
    concordar(contagem, BRANCO);
    const vitoria = reacoesDoLance(antesDoAcordo, resumoParaPersonagens(contagem));
    igual(vitoria[PRETO], "vitoria", "a contagem aceita dá a vitória ao Preto (81 x 7,5)");
    igual(vitoria[BRANCO], "derrota", "e a derrota ao Branco");
});

// ---------------------------------------------------------------
// Fundo: paisagem animada (js/fundo.js), só a lógica pura
// ---------------------------------------------------------------

teste("Fundo: o sorteio com semente repete a mesma paisagem", () => {
    const a = sorteador(42);
    const b = sorteador(42);
    const sequenciaA = Array.from({ length: 5 }, a);
    igual(JSON.stringify(sequenciaA), JSON.stringify(Array.from({ length: 5 }, b)), "mesma semente, mesmos números");
    igual(sequenciaA.every(n => n >= 0 && n < 1), true, "entre 0 e 1");
    igual(sorteador(43)() !== sequenciaA[0], true, "outra semente, outros números");
});

teste("Fundo: montanhas ficam entre o pé e o alto da tela", () => {
    const perfil = perfilDasMontanhas(300, sorteador(7), { base: 120, altura: 80, picos: 6 });
    igual(perfil.length, 300, "um cume por coluna");
    igual(perfil.every(y => Number.isInteger(y) && y >= 0 && y <= 120), true, "dentro dos limites");
    igual(Math.min(...perfil) < 80, true, "tem picos altos");
    igual(JSON.stringify(perfil), JSON.stringify(perfilDasMontanhas(300, sorteador(7), { base: 120, altura: 80, picos: 6 })), "sempre igual");
});

teste("Fundo: o vento fica entre 0 e 1 e as pétalas caem para a esquerda", () => {
    const ventos = Array.from({ length: 600 }, (_, i) => ventoNoTempo(i * 0.5));
    igual(ventos.every(v => v >= 0 && v <= 1), true, "vento entre 0 e 1");
    igual(Math.max(...ventos) - Math.min(...ventos) > 0.3, true, "o vento muda com o tempo");
    const petala = novaPetala(sorteador(1), 200, 100, [[150, 10]]);
    const { x, y } = petala;
    moverPetala(petala, 1, 1, 200, 100);
    igual(petala.x < x && petala.y > y, true, "com vento forte: para a esquerda e para baixo");
    const caindo = { ...petala, y: 103 };
    igual(moverPetala(caindo, 1, 0, 200, 100), false, "saiu por baixo: vira uma pétala nova");
});

// ---------------------------------------------------------------
// Música de fundo (js/musica.js): só a parte que inventa as frases
// ---------------------------------------------------------------

teste("Música: graus da escala pentatônica viram as frequências certas", () => {
    /** @type {(a: number, b: number) => boolean} */
    const perto = (a, b) => Math.abs(a - b) < 0.01;
    igual(frequenciaDoGrau(0), 440, "grau 0 = lá 440 Hz");
    igual(frequenciaDoGrau(5), 880, "5 graus acima = uma oitava (o dobro)");
    igual(perto(frequenciaDoGrau(3), 659.26), true, "grau 3 = mi");
    igual(perto(frequenciaDoGrau(1), 523.25), true, "grau 1 = dó");
    igual(frequenciaDoGrau(-5), 220, "graus negativos descem oitavas (cítara)");
    igual(perto(frequenciaDoGrau(-2), 329.63), true, "grau -2 = o mi logo abaixo");
});

teste("Música: as frases andam em passos curtos e terminam em repouso", () => {
    for (let semente = 1; semente <= 300; semente++) {
        const sortear = sorteador(semente);
        const frase = criarFrase(sortear, semente % 11);
        const graus = frase.map(nota => nota.grau);
        const pulos = graus.slice(1).map((g, i) => Math.abs(g - graus[i]));
        const ultima = frase[frase.length - 1];
        const problema =
            frase.length < 4 ? "frase curta demais" :
            graus.some(g => g < 0 || g > GRAU_MAIS_AGUDO) ? "nota fora da flauta" :
            pulos.some(p => p > 2) ? "pulo maior que 2 graus" :
            !GRAUS_DE_REPOUSO.includes(ultima.grau) ? "não termina em repouso" :
            ultima.batidas < 3 ? "última nota curta" :
            frase.some((nota, i) => nota.deslizar && (i === 0 || pulos[i - 1] !== 1)) ? "deslizar sem nota vizinha" :
            "";
        if (problema) {
            igual(problema, "", "semente " + semente + ": " + JSON.stringify(graus));
            return;
        }
    }
    igual(true, true, "300 frases conferidas");
    igual(JSON.stringify(criarFrase(sorteador(9), 5)), JSON.stringify(criarFrase(sorteador(9), 5)), "mesma semente, mesma frase");
    const nota = { grau: 0, deslizar: false, enfeite: false };
    igual(duracaoDaFrase([{ ...nota, batidas: 1 }, { ...nota, batidas: 0.5 }, { ...nota, batidas: 3 }]), 4.5, "duração soma as batidas");
});

// ---------------------------------------------------------------
// Versão 2, etapa 16: casos de borda apontados pela auditoria das regras
// ---------------------------------------------------------------

teste("Partida retomada depois da contagem: revisão refaz todos os lances", () => {
    const jogo = criarJogo(9);
    igual(jogar(jogo, 4, 4), "", "preto");
    igual(jogar(jogo, 3, 3), "", "branco");
    passar(jogo);
    passar(jogo);
    igual(emContagem(jogo), true, "entrou na contagem");
    igual(continuarJogando(jogo), "", "discordaram: a partida volta");
    igual(jogo.vez, PRETO, "joga quem jogaria depois dos passes");
    igual(jogar(jogo, 2, 2), "", "lance depois da contagem");
    const { jogo: refeito, motivo } = refazerLances(9, jogo.lances, jogo.lances.length);
    igual(motivo, "", "nenhum lance recusado");
    igual(tabuleiroEmTexto(refeito.tabuleiro), tabuleiroEmTexto(jogo.tabuleiro), "mesmo tabuleiro");
    igual(refeito.fim, false, "a partida refeita segue aberta");
    igual(refeito.vez, jogo.vez, "mesma vez");
});

teste("Partida retomada depois da contagem: exporta e importa o .sgf", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    passar(jogo);
    passar(jogo);
    continuarJogando(jogo);
    jogar(jogo, 2, 2);
    const lido = importarSgf(gerarSgf(jogo));
    igual(lido.jogo.lances.length, jogo.lances.length, "mesmos lances");
    igual(tabuleiroEmTexto(lido.jogo.tabuleiro), tabuleiroEmTexto(jogo.tabuleiro), "mesmo tabuleiro");
    igual(lido.jogo.fim, false, "aberta");
});

teste("Lance recusado não muda a vez nem tira a partida da contagem", () => {
    const jogo = criarJogo(9);
    jogar(jogo, 4, 4);
    igual(fazerLance(jogo, { cor: PRETO, linha: 4, coluna: 4 }) !== "", true, "pedra em cima de pedra");
    igual(jogo.vez, BRANCO, "a vez continua do branco");
    passar(jogo);
    passar(jogo);
    igual(marcarGrupoMorto(jogo, 4, 4), "", "marca a pedra preta");
    const vezNaContagem = jogo.vez;
    igual(fazerLance(jogo, { cor: BRANCO, linha: 4, coluna: 4 }) !== "", true, "lance recusado na contagem");
    igual(emContagem(jogo), true, "continua na contagem");
    igual(jogo.mortas["4,4"], true, "a marcação ficou");
    igual(jogo.vez, vezNaContagem, "mesma vez");
});

teste("Ko na borda: a recaptura na hora é recusada", () => {
    // Preto joga em (0,2) e captura a branca de (0,1), na 1ª linha.
    const jogo = montarPosicao([
        "XO.O.....",
        ".XO......"
    ], PRETO);
    igual(jogar(jogo, 0, 2), "", "preto captura na borda");
    igual(jogo.capturas[PRETO], 1, "uma pedra");
    igual(jogar(jogo, 0, 1).startsWith("Ko"), true, "branco não pode retomar");
    jogar(jogo, 8, 8);
    jogar(jogo, 8, 0);
    igual(jogar(jogo, 0, 1), "", "depois de uma troca, pode");
});

teste("Ko no canto: a recaptura na hora é recusada", () => {
    // Preto joga no canto (0,0) e captura a branca de (0,1).
    const jogo = montarPosicao([
        ".OX......",
        "OX......."
    ], PRETO);
    igual(jogar(jogo, 0, 0), "", "preto captura no canto");
    igual(jogo.tabuleiro[0][1], VAZIO, "a branca saiu");
    igual(jogar(jogo, 0, 1).startsWith("Ko"), true, "branco não pode retomar");
});

teste("Ko: se o preto passa em vez de fechar o ko, o branco pode retomar", () => {
    const jogo = posicaoDeKo();
    jogar(jogo, 1, 2);                      // preto captura
    jogar(jogo, 8, 8);                      // branco ameaça em outro lugar
    igual(passar(jogo), "", "preto passa");
    igual(jogar(jogo, 1, 1), "", "branco retoma o ko");
    igual(jogo.capturas[BRANCO], 1, "capturou a pedra do ko");
});

teste("Snapback: a pedra sacrificada é capturada e o preto recaptura o grupo todo", () => {
    const jogo = montarPosicao([
        "..OX.....",
        "OOOX.....",
        "XXXX....."
    ], PRETO);
    igual(jogar(jogo, 0, 1), "", "preto se sacrifica (fica com 1 liberdade)");
    igual(jogar(jogo, 0, 0), "", "branco captura a pedra");
    igual(jogo.capturas[BRANCO], 1, "uma pedra");
    igual(jogar(jogo, 0, 1), "", "preto joga de novo no mesmo ponto: não é ko");
    igual(jogo.capturas[PRETO], 5, "captura as 5 brancas");
});

teste("Vida garantida: olho falso não conta", () => {
    // (0,2) parece um olho, mas a branca em (1,3) separa as pretas em dois
    // grupos. O da direita só tem esse olho: cai, e o olho cai junto.
    const jogo = montarPosicao([
        ".X.XX....",
        "XXXOX...."
    ], PRETO);
    igual(Object.keys(vidaGarantida(jogo, PRETO)).length, 0, "nenhum grupo preto vivo com certeza");
});

teste("Vida garantida: pedra inimiga dentro do olho não tira a vida", () => {
    const jogo = montarPosicao([
        "X.X.X....",
        "XOXOX....",
        "X.X.X....",
        "XXXXX...."
    ], PRETO);
    const vivas = vidaGarantida(jogo, PRETO);
    igual(vivas["0,0"], true, "o grupo preto está vivo");
    igual(vivas["1,2"], true, "inclusive a coluna do meio");
    igual(vidaGarantida(jogo, BRANCO)["1,1"], undefined, "as brancas de dentro não");
});

teste("Vida garantida: vários grupos dividindo os mesmos olhos", () => {
    // As pretas soltas de (0,1) e (0,3) só encostam nos olhos, que dividem
    // com o grupo de baixo: todas vivas com certeza.
    const jogo = montarPosicao([
        ".X.X.....",
        "X.X.X....",
        "XXXXX...."
    ], PRETO);
    const vivas = vidaGarantida(jogo, PRETO);
    igual(vivas["0,1"], true, "pedra solta da esquerda");
    igual(vivas["0,3"], true, "pedra solta da direita");
    igual(vivas["2,0"], true, "grupo de baixo");
});

teste("Seki na contagem: as liberdades divididas não são de ninguém", () => {
    // Preto e a branca de (0,1) dividem (0,0) e (0,2): quem jogar ali
    // primeiro é capturado. Ninguém marca nada; as pedras contam.
    const jogo = encerrarComPasses(montarPosicao([
        ".O.XO....",
        "XXXXO....",
        "OOOOO...."
    ], PRETO));
    const pontos = calcularPontos(jogo);
    igual(pontos.donos[0][0], VAZIO, "(0,0) sem dono");
    igual(pontos.donos[0][2], VAZIO, "(0,2) sem dono");
    igual(pontos.pedras[PRETO], 5, "as 5 pretas do seki contam");
    igual(pontos.territorio[PRETO], 0, "preto sem território");
    igual(Object.keys(vidaGarantida(jogo, PRETO)).length, 0, "seki não é vida garantida (o acordo decide)");
});

teste("Relógio único: tarefas canceladas saem do relógio", () => {
    const antes = tarefasNoRelogio();
    const cancelar1 = aCada(1000, () => {});
    const cancelar2 = depoisDe(1000, () => {});
    igual(tarefasNoRelogio(), antes + 2, "duas tarefas a mais");
    cancelar1();
    cancelar1(); // cancelar de novo não faz nada
    cancelar2();
    igual(tarefasNoRelogio(), antes, "voltou ao que era");
});

// ---------------------------------------------------------------
// Etapa 17: superko posicional (regra chinesa oficial)
// ---------------------------------------------------------------

// Três kos no mesmo tabuleiro: K1 (linha 2, colunas 0-3) e K3 (linha 6,
// colunas 0-3) com a branca dentro (o preto pode tomar); K2 (linha 2,
// colunas 5-8) com a preta dentro (o branco pode tomar).
const posicaoDeKoTriplo = () => montarPosicao([
    ".........",
    ".XO...XO.",
    "XO.O.X.XO",
    ".XO...XO.",
    ".........",
    ".XO......",
    "XO.O.....",
    ".XO......"
], PRETO);

// Os 5 lances do ciclo do ko triplo (cada um captura 1 pedra).
/** @param {Jogo} jogo */
function cicloDoKoTriplo(jogo) {
    igual(jogar(jogo, 2, 2), "", "1. preto toma K1");
    igual(jogar(jogo, 2, 6), "", "2. branco toma K2");
    igual(jogar(jogo, 6, 2), "", "3. preto toma K3");
    igual(jogar(jogo, 2, 1), "", "4. branco retoma K1 (não é ko simples)");
    igual(jogar(jogo, 2, 7), "", "5. preto retoma K2");
}

teste("Superko: ko triplo, o 6º lance repetiria a posição do começo", () => {
    const jogo = posicaoDeKoTriplo();
    const inicio = tabuleiroEmTexto(jogo.tabuleiro);
    cicloDoKoTriplo(jogo);
    igual(jogo.capturas[PRETO] + jogo.capturas[BRANCO], 5, "5 capturas no ciclo");
    const motivo = jogar(jogo, 6, 1);
    igual(motivo.startsWith("Superko"), true, "o branco não pode retomar K3: " + motivo);
    igual(jogo.vez, BRANCO, "nada mudou: ainda é a vez do branco");
    igual(jogo.lances.length, 5, "o lance recusado não entrou na lista");
    // Conferência: o lance recusado recriaria mesmo a posição do começo.
    const copia = structuredClone(jogo);
    copia.historico = [];
    igual(jogar(copia, 6, 1), "", "sem a memória da partida, o lance passaria");
    igual(tabuleiroEmTexto(copia.tabuleiro), inicio, "e voltaria à posição do começo");
});

teste("Superko posicional: vale mesmo com outra vez de jogar (dois kos e um passe)", () => {
    // Só K1 e K2. O passe faz a posição voltar com o BRANCO na vez (no
    // começo era o preto): o superko posicional proíbe assim mesmo.
    const jogo = posicaoDeKoTriplo();
    jogo.tabuleiro[5][1] = jogo.tabuleiro[5][2] = jogo.tabuleiro[6][0] = jogo.tabuleiro[6][1] = VAZIO;
    jogo.tabuleiro[6][3] = jogo.tabuleiro[7][1] = jogo.tabuleiro[7][2] = VAZIO;
    igual(jogar(jogo, 2, 2), "", "preto toma K1");
    igual(jogar(jogo, 2, 6), "", "branco toma K2");
    igual(passar(jogo), "", "preto passa");
    igual(jogar(jogo, 2, 1), "", "branco retoma K1");
    const motivo = jogar(jogo, 2, 7);
    igual(motivo.startsWith("Superko"), true, "preto não pode retomar K2: " + motivo);
    igual(temJogadaPermitida(jogo), true, "ainda há outras jogadas");
});

teste("Superko: desfazer tira a posição da memória da partida", () => {
    const jogo = posicaoDeKoTriplo();
    cicloDoKoTriplo(jogo);
    igual(jogar(jogo, 6, 1).startsWith("Superko"), true, "proibido no ciclo");
    // Desfaz até antes do 1º lance: a posição do começo não é mais
    // "de antes" (é a de agora), então o ciclo pode recomeçar igual.
    for (let i = 0; i < 5; i++) {
        igual(desfazer(jogo), "", "desfaz " + (i + 1));
    }
    igual(repetePosicao(jogo, jogo.tabuleiro), false, "histórico vazio não repete nada");
    cicloDoKoTriplo(jogo);
    igual(jogar(jogo, 6, 1).startsWith("Superko"), true, "proibido de novo, do mesmo jeito");
});

teste("Superko: avaliarJogada não muda o jogo e concorda com jogar", () => {
    const jogo = posicaoDeKoTriplo();
    cicloDoKoTriplo(jogo);
    const antes = JSON.stringify({ ...jogo, historico: jogo.historico.length });
    igual(avaliarJogada(jogo, 6, 1).motivo.startsWith("Superko"), true, "superko");
    const outra = avaliarJogada(jogo, 0, 0);
    igual(outra.motivo, "", "lance comum");
    igual(outra.capturadas, 0, "sem capturas");
    igual(JSON.stringify({ ...jogo, historico: jogo.historico.length }), antes, "o jogo não mudou");
});

teste("Superko: a dica e a simulação do Mestre respeitam", () => {
    const jogo = posicaoDeKoTriplo();
    cicloDoKoTriplo(jogo);
    igual(simularLance(jogo, BRANCO, 6, 1), null, "a simulação recusa a retomada de K3");
    const dica = dicaPara(jogo);
    igual(dica?.ponto?.join(",") === "6,1", false, "a dica não manda retomar K3");
});

teste("Superko: um registro (.sgf/revisão/partida salva) é refeito como foi jogado, e o lance novo respeita o superko", () => {
    // fazerLance refaz registros: uma partida salva antes da etapa 17 (ou
    // um .sgf de outras regras) pode ter repetido posição. O registro abre;
    // o superko vale para o que se joga a partir dele.
    const jogo = posicaoDeKoTriplo();
    cicloDoKoTriplo(jogo);
    igual(fazerLance(jogo, { cor: BRANCO, linha: 6, coluna: 1 }), "", "o registro com o ciclo é refeito");
    igual(jogo.lances.length, 6, "6 lances");
    // O ciclo recomeçaria: o preto retomaria K1 em (2,2), posição que já existiu.
    igual(jogar(jogo, 2, 2).startsWith("Superko"), true, "lance novo que repete posição é recusado");
    // Ko simples continua conferido no registro (valia desde sempre).
    const ko = posicaoDeKo();
    igual(fazerLance(ko, { cor: PRETO, linha: 1, coluna: 2 }), "", "preto toma o ko");
    igual(fazerLance(ko, { cor: BRANCO, linha: 1, coluna: 1 }).startsWith("Ko"), true, "retomar na hora continua recusado");
});

// ---------------------------------------------------------------
// Etapa 17: motor rápido (js/motor.js), conferido contra regras.js
// ---------------------------------------------------------------

// testes.html?pesado roda a conferência grande (milhares de partidas e
// a medida de velocidade), no fechamento da etapa. Sem ?pesado, só uma
// amostra pequena, para a página continuar rápida.
const PESADO = new URLSearchParams(location.search).has("pesado");

/**
 * Motor com a posição desenhada (X = preto, O = branco).
 * @param {string[]} linhas
 * @param {Cor} vez
 * @param {number} [tamanho]
 */
function motorComPosicao(linhas, vez, tamanho = 9) {
    const motor = new Motor(tamanho);
    motor.carregar(montarPosicao(linhas, vez, tamanho).tabuleiro, vez);
    return motor;
}

/**
 * Confere que o motor e o jogo de regras.js têm as mesmas pedras.
 * @param {Motor} motor
 * @param {Jogo} jogo
 * @param {string} onde
 */
function mesmoTabuleiro(motor, jogo, onde) {
    for (let linha = 0; linha < jogo.tamanho; linha++) {
        for (let coluna = 0; coluna < jogo.tamanho; coluna++) {
            if (motor.cor(motor.ponto(linha, coluna)) !== jogo.tabuleiro[linha][coluna]) {
                throw new Error(`${onde}: tabuleiros diferentes em ${linha},${coluna}`);
            }
        }
    }
}

/**
 * Uma partida sorteada jogada ao mesmo tempo no motor e em regras.js.
 * A cada vez: sorteia pontos vazios (sem tapar o próprio olho) até achar
 * um permitido; cada tentativa é perguntada aos dois, que precisam
 * concordar (permitido ou não). Às vezes passa de propósito (2%), para
 * misturar passes com kos. Depois de cada lance confere tabuleiro e
 * capturas; de tempos em tempos, TODOS os pontos (permitido ou não).
 * No fim confere a contagem e desfaz tudo pela pilha do motor.
 * @param {number} tamanho
 * @param {number} semente
 * @param {number} conferirTodosACada A cada quantos lances conferir todos os pontos (0 = nunca).
 * @returns {number} Quantos lances a partida teve.
 */
function partidaDiferencial(tamanho, semente, conferirTodosACada) {
    const sortear = sorteador(semente);
    const motor = new Motor(tamanho);
    const jogo = criarJogo(tamanho);
    const chaveInicial = motor.chave;
    const onde = () => `${tamanho}x${tamanho}, semente ${semente}, lance ${motor.lances + 1}`;
    while (!motor.fim && motor.lances < 3 * tamanho * tamanho) {
        if (conferirTodosACada > 0 && motor.lances % conferirTodosACada === 0) {
            for (let linha = 0; linha < tamanho; linha++) {
                for (let coluna = 0; coluna < tamanho; coluna++) {
                    const pontoDoMotor = motor.ponto(linha, coluna);
                    const permitidoNoMotor = motor.cor(pontoDoMotor) === VAZIO && motor.podeJogar(pontoDoMotor);
                    const permitidoNasRegras = avaliarJogada(jogo, linha, coluna).motivo === "";
                    if (permitidoNoMotor !== permitidoNasRegras) {
                        throw new Error(`${onde()}: ${linha},${coluna} permitido no motor ${permitidoNoMotor}, nas regras ${permitidoNasRegras}`);
                    }
                }
            }
        }
        /** @type {number[]} */
        const candidatos = [];
        if (sortear() >= 0.02) {
            for (let linha = 0; linha < tamanho; linha++) {
                for (let coluna = 0; coluna < tamanho; coluna++) {
                    const ponto = motor.ponto(linha, coluna);
                    if (motor.cor(ponto) === VAZIO && !motor.ehOlhoDe(ponto, motor.vez)) {
                        candidatos.push(ponto);
                    }
                }
            }
        }
        let jogou = false;
        while (candidatos.length > 0 && !jogou) {
            const indice = Math.floor(sortear() * candidatos.length);
            const ponto = candidatos[indice];
            candidatos[indice] = candidatos[candidatos.length - 1];
            candidatos.pop();
            const [linha, coluna] = [motor.linhaDe(ponto), motor.colunaDe(ponto)];
            const noMotor = motor.jogar(ponto);
            const motivo = jogar(jogo, linha, coluna);
            if (noMotor !== (motivo === "")) {
                throw new Error(`${onde()}: ${linha},${coluna} motor ${noMotor}, regras "${motivo}"`);
            }
            jogou = noMotor;
        }
        if (!jogou) {
            motor.passar();
            igual(passar(jogo), "", onde() + ": passe nas regras");
        }
        mesmoTabuleiro(motor, jogo, onde());
        igual(motor.capturas[PRETO], jogo.capturas[PRETO], onde() + ": capturas do preto");
        igual(motor.capturas[BRANCO], jogo.capturas[BRANCO], onde() + ": capturas do branco");
        igual(motor.vez, jogo.vez, onde() + ": vez");
    }
    // Contagem por área (sem pedras mortas marcadas).
    const pontos = calcularPontos({ ...jogo, mortas: {} });
    const { area } = motor.contarArea();
    igual(area[PRETO], pontos.total[PRETO], onde() + ": pontos do preto");
    igual(area[BRANCO] + 7.5, pontos.total[BRANCO], onde() + ": pontos do branco");
    // Desfazer pela pilha volta ao tabuleiro vazio e ao hash inicial.
    const lances = motor.lances;
    while (motor.desfazer()) { /* desfaz até o começo */ }
    igual(motor.chave, chaveInicial, onde() + ": hash depois de desfazer tudo");
    igual(motor.contarArea().pedras[PRETO] + motor.contarArea().pedras[BRANCO], 0, onde() + ": tabuleiro vazio");
    return lances;
}

/**
 * Uma partida sorteada (mesma regra de sorteio) só num dos dois, para
 * medir a velocidade. Cada um usa o próprio jeito de ler o tabuleiro.
 * @param {"motor" | "regras"} qual
 * @param {number} tamanho
 * @param {() => number} sortear
 */
function partidaSorteada(qual, tamanho, sortear) {
    /** @type {number[]} */
    const candidatos = [];
    if (qual === "motor") {
        const motor = new Motor(tamanho);
        while (!motor.fim && motor.lances < 3 * tamanho * tamanho) {
            candidatos.length = 0;
            for (let linha = 0; linha < tamanho; linha++) {
                for (let coluna = 0; coluna < tamanho; coluna++) {
                    const ponto = motor.ponto(linha, coluna);
                    if (motor.cor(ponto) === VAZIO && !motor.ehOlhoDe(ponto, motor.vez)) {
                        candidatos.push(ponto);
                    }
                }
            }
            let jogou = false;
            while (candidatos.length > 0 && !jogou) {
                const indice = Math.floor(sortear() * candidatos.length);
                const ponto = candidatos[indice];
                candidatos[indice] = candidatos[candidatos.length - 1];
                candidatos.pop();
                jogou = motor.jogar(ponto);
            }
            if (!jogou) {
                motor.passar();
            }
        }
        return;
    }
    const jogo = criarJogo(tamanho);
    for (let lances = 0; !jogo.fim && lances < 3 * tamanho * tamanho; lances++) {
        candidatos.length = 0;
        for (let linha = 0; linha < tamanho; linha++) {
            for (let coluna = 0; coluna < tamanho; coluna++) {
                const olho = jogo.tabuleiro[linha][coluna] === VAZIO &&
                    [[linha - 1, coluna], [linha + 1, coluna], [linha, coluna - 1], [linha, coluna + 1]]
                        .every(([l, c]) => l < 0 || l >= tamanho || c < 0 || c >= tamanho || jogo.tabuleiro[l][c] === jogo.vez);
                if (jogo.tabuleiro[linha][coluna] === VAZIO && !olho) {
                    candidatos.push(linha * tamanho + coluna);
                }
            }
        }
        let jogou = false;
        while (candidatos.length > 0 && !jogou) {
            const indice = Math.floor(sortear() * candidatos.length);
            const ponto = candidatos[indice];
            candidatos[indice] = candidatos[candidatos.length - 1];
            candidatos.pop();
            jogou = jogar(jogo, Math.floor(ponto / tamanho), ponto % tamanho) === "";
        }
        if (!jogou) {
            passar(jogo);
        }
    }
}

/**
 * Partidas por segundo de um dos dois, com um número fixo de partidas, e
 * não "até passar N ms": no Chrome sem janela do rodar-testes.ps1 o relógio
 * da página pode parar, e o laço por tempo nunca terminaria.
 * @param {"motor" | "regras"} qual
 * @param {number} partidas
 * @returns {number | null} null = relógio parado, sem medida.
 */
function partidasPorSegundo(qual, partidas) {
    const sortear = sorteador(17);
    const inicio = performance.now();
    for (let feitas = 0; feitas < partidas; feitas++) {
        partidaSorteada(qual, 9, sortear);
    }
    const segundos = (performance.now() - inicio) / 1000;
    return segundos > 0 ? partidas / segundos : null;
}

teste("Motor: captura de uma pedra e de um grupo, com as capturas contadas", () => {
    const motor = motorComPosicao([
        ".X.......",
        "XO.......",
        "OX.......",
        "........."
    ], PRETO);
    // A branca de (1,1) tem só (1,2) de liberdade; a de (2,0), só (3,0).
    igual(motor.liberdadesDe(motor.ponto(1, 1)), 1, "branca em atari");
    igual(motor.jogar(motor.ponto(1, 2)), true, "preto captura");
    igual(motor.cor(motor.ponto(1, 1)), VAZIO, "a branca saiu");
    igual(motor.capturas[PRETO], 1, "uma captura");
    igual(motor.jogar(motor.ponto(5, 5)), true, "branco joga longe");
    igual(motor.jogar(motor.ponto(3, 0)), true, "preto captura a outra");
    igual(motor.capturas[PRETO], 2, "duas capturas");
    igual(motor.liberdadesDe(motor.ponto(1, 0)), 3, "grupo preto da borda: liberdades de verdade, sem repetir");
});

teste("Motor: suicídio é recusado, mas o lance que captura é permitido", () => {
    const motor = motorComPosicao([
        ".X.......",
        "X........"
    ], BRANCO);
    igual(motor.jogar(motor.ponto(0, 0)), false, "branco no canto cercado: suicídio");
    igual(motor.lances, 0, "nada mudou");
    const outro = motorComPosicao([
        ".XO......",
        "XO.......",
        "O........"
    ], BRANCO);
    igual(outro.jogar(outro.ponto(0, 0)), true, "o canto captura as pretas: permitido");
    igual(outro.capturas[BRANCO], 2, "duas pretas");
});

teste("Motor: ko simples recusado na hora e permitido depois de uma troca", () => {
    const motor = motorComPosicao(["", ".XO......", "XO.O.....", ".XO......"], PRETO);
    igual(motor.jogar(motor.ponto(2, 2)), true, "preto toma o ko");
    igual(motor.jogar(motor.ponto(2, 1)), false, "branco não pode retomar na hora");
    igual(motor.jogar(motor.ponto(8, 8)), true, "branco joga em outro lugar");
    igual(motor.jogar(motor.ponto(8, 0)), true, "preto responde");
    igual(motor.jogar(motor.ponto(2, 1)), true, "agora o branco retoma");
});

teste("Motor: ko triplo e superko com passe, igual a regras.js", () => {
    const jogo = posicaoDeKoTriplo();
    const motor = new Motor(9);
    motor.carregar(jogo.tabuleiro, PRETO);
    for (const [linha, coluna] of [[2, 2], [2, 6], [6, 2], [2, 1], [2, 7]]) {
        igual(motor.jogar(motor.ponto(linha, coluna)), true, `lance ${linha},${coluna}`);
    }
    igual(motor.jogar(motor.ponto(6, 1)), false, "o 6º lance repetiria a posição do começo");
    // Dois kos e um passe: a posição volta com o outro na vez, e mesmo assim é proibida.
    const comPasse = new Motor(9);
    const doisKos = posicaoDeKoTriplo();
    for (const [linha, coluna] of [[5, 1], [5, 2], [6, 0], [6, 1], [6, 3], [7, 1], [7, 2]]) {
        doisKos.tabuleiro[linha][coluna] = VAZIO;
    }
    comPasse.carregar(doisKos.tabuleiro, PRETO);
    igual(comPasse.jogar(comPasse.ponto(2, 2)), true, "preto toma K1");
    igual(comPasse.jogar(comPasse.ponto(2, 6)), true, "branco toma K2");
    comPasse.passar();
    igual(comPasse.jogar(comPasse.ponto(2, 1)), true, "branco retoma K1");
    igual(comPasse.jogar(comPasse.ponto(2, 7)), false, "preto não pode retomar K2 (superko posicional)");
});

teste("Motor: doJogo traz a memória da partida de regras.js (superko)", () => {
    const jogo = posicaoDeKoTriplo();
    cicloDoKoTriplo(jogo);
    const motor = Motor.doJogo(jogo);
    igual(motor.vez, BRANCO, "vez do branco");
    igual(motor.lances, 5, "5 lances");
    igual(motor.podeJogar(motor.ponto(6, 1)), false, "o motor também recusa o 6º lance");
    mesmoTabuleiro(motor, jogo, "doJogo");
    // Desfazer os 5 lances volta à posição de antes do ciclo.
    while (motor.desfazer()) { /* até o começo */ }
    mesmoTabuleiro(motor, posicaoDeKoTriplo(), "depois de desfazer");
});

teste("Motor: contagem por área igual à de regras.js, e desfazer volta o hash", () => {
    const jogo = encerrarComPasses(montarPosicao([
        "..XO.....",
        "..XO.....",
        "XXXO.....",
        "OOOO....."
    ], PRETO));
    const motor = new Motor(9);
    motor.carregar(jogo.tabuleiro, PRETO);
    const { pedras, territorio } = motor.contarArea();
    const pontos = calcularPontos(jogo);
    igual(pedras[PRETO], pontos.pedras[PRETO], "pedras pretas");
    igual(territorio[PRETO], pontos.territorio[PRETO], "território preto");
    igual(territorio[BRANCO], pontos.territorio[BRANCO], "território branco");
    const chave = motor.chave;
    motor.jogar(motor.ponto(8, 8));
    motor.passar();
    igual(motor.chave === chave, false, "a pedra nova muda o hash");
    motor.desfazer();
    motor.desfazer();
    igual(motor.chave, chave, "o hash voltou");
});

teste(`Motor x regras.js: ${PESADO ? "2.000" : "20"} partidas sorteadas no 9x9, 0 divergências e desfazer 100%`, () => {
    const partidas = PESADO ? 2000 : 20;
    for (let i = 0; i < partidas; i++) {
        // Todos os pontos conferidos a cada 10 lances (a cada lance nas 20 primeiras).
        partidaDiferencial(9, 1000 + i, i < 20 ? 1 : 10);
    }
});

teste(`Motor x regras.js: ${PESADO ? "500" : "2"} partidas sorteadas no 19x19, 0 divergências e desfazer 100%`, () => {
    const partidas = PESADO ? 500 : 2;
    for (let i = 0; i < partidas; i++) {
        partidaDiferencial(19, 5000 + i, i < 2 ? 25 : 0);
    }
});

if (PESADO && (SO === null || SO === "testes")) {
    const nomeDaMedida = { texto: "" };
    teste("Motor: velocidade no 9x9 (meta: 20 vezes regras.js)", () => {
        const motor = partidasPorSegundo("motor", 8000);
        const regras = partidasPorSegundo("regras", 200);
        if (motor === null || regras === null) {
            nomeDaMedida.texto = "Velocidade no 9x9: (relógio parado, sem medida)";
            return;
        }
        const vezes = motor / regras;
        nomeDaMedida.texto = `Velocidade no 9x9: motor ${Math.round(motor)} partidas/s, regras.js ${Math.round(regras)} partidas/s (${vezes.toFixed(1)} vezes)`;
        if (vezes < 20) {
            throw new Error(nomeDaMedida.texto);
        }
    });
    // Só a medida, sem verde nem vermelho: quem passa ou falha é o teste acima.
    const medida = document.createElement("li");
    medida.className = "medida";
    medida.id = "velocidade";
    medida.textContent = nomeDaMedida.texto;
    document.getElementById("lista")?.appendChild(medida);
}

// ---------------------------------------------------------------
// Etapa 17: casos apontados pelo auditor de regras
// ---------------------------------------------------------------

teste("Superko: depois de dois passes e Continuar jogando, retomar o ko único continua proibido", () => {
    // Com só o ko simples, o passe "liberava" a retomada (a posição de antes
    // virava a de agora). Com o superko, a posição de antes da captura
    // voltaria: proibido.
    const jogo = posicaoDeKo();
    igual(jogar(jogo, 1, 2), "", "preto toma o ko");
    igual(passar(jogo), "", "branco passa");
    igual(passar(jogo), "", "preto passa");
    igual(emContagem(jogo), true, "contagem");
    continuarJogando(jogo);
    igual(jogo.vez, BRANCO, "vez do branco");
    igual(jogar(jogo, 1, 1).startsWith("Superko"), true, "branco não pode retomar");
    igual(Motor.doJogo(jogo).podeJogar(new Motor(9).ponto(1, 1)), false, "o motor concorda");
    // O mesmo como registro (.sgf/revisão): abre, porque registro não usa o superko.
    const registro = refazerLances(9, [...jogo.lances, { cor: BRANCO, linha: 1, coluna: 1 }], 4);
    igual(registro.motivo, "", "o registro com a retomada é refeito");
});

teste("Superko: quando só ele impede, a dica não aponta e o Mestre passa", () => {
    // 2x2: preto (0,0), branco (0,1), preto (1,0), branco (1,1) captura,
    // preto (0,0), branco (1,0) captura. Preto na vez com ".O/OO": capturar
    // em (0,0) recriaria a posição depois do 1º lance.
    const jogo = criarJogo(2);
    for (const [linha, coluna] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 0], [1, 0]]) {
        igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`);
    }
    igual(tabuleiroEmTexto(jogo.tabuleiro), "02/22", "posição esperada");
    igual(jogar(jogo, 0, 0).startsWith("Superko"), true, "capturar é superko");
    igual(temJogadaPermitida(jogo), false, "nenhuma jogada permitida");
    igual(capturasPossiveis(jogo, PRETO).length, 0, "nenhuma captura possível");
    igual(dicaPara(jogo)?.ponto ?? null, null, "a dica não aponta ponto");
    igual(escolherLanceDoMestre(jogo, "mestre", () => 0), null, "o Mestre passa");
});

// Os outros arquivos de testes, na ordem em que rodam. Importados aqui, no
// fim, para somar no resumo: se um não carregar, a página não chega ao
// resumo e o rodar-testes.ps1 acusa. Arquivo novo de testes entra na lista.
const ARQUIVOS = [
    "testes-etapa-17", // achados do testador na etapa 17
    "testes-etapa-18", // 18a: heurísticas e busca do adversário computador
    "testes-testador-18a",
    "testes-etapa-18b", // teto da árvore, pedras mortas, níveis e Workers
    "testes-testador-18b",
    "testes-etapa-18c", // a partida contra o computador, sem a tela
    "testes-etapa-18d", // partida salva, escolha guardada e pedras mortas
    "testador-18d",
    "testes-etapa-19a1", // árvore de variações e SGF completo
    "testador-19a1",
    "testes-etapa-19a2", // variações na revisão, contorno e aviso de posição repetida (19a3)
    "testes-etapa-19b1", // biblioteca de partidas
    "testador-19b1",
    "testes-etapa-19b2", // personagem ao trocar de modo e .sgf contra o computador
    "testador-19b2",
    "testes-etapa-19c" // barra de quem está ganhando
];
for (const arquivo of ARQUIVOS) {
    if (SO === null || SO === arquivo) {
        /** @type {{ resultado: { passou: number, falhou: number } }} */
        const { resultado } = await import(`./${arquivo}.js`);
        totalPassou += resultado.passou;
        totalFalhou += resultado.falhou;
    }
}
// Nome fora da lista: falha, em vez de um "0 passaram, 0 falharam" verde.
if (SO !== null && SO !== "testes" && !ARQUIVOS.includes(SO)) {
    const item = document.createElement("li");
    item.className = "falhou";
    item.textContent = `FALHOU - ${SO} não está na lista ARQUIVOS do testes/testes.js`;
    document.getElementById("lista")?.appendChild(item);
    totalFalhou++;
}

// Resumo no topo da página.
var resumo =existe(document.getElementById("resumo"), "#resumo");
resumo.textContent = totalPassou + " passaram, " + totalFalhou + " falharam";
if (totalFalhou === 0) {
    resumo.className = "passou";
} else {
    resumo.className = "falhou";
}

// O mesmo no console, para o rodar-testes.ps1. O resumo vai por último: é
// ele que diz que a página terminou.
for (const marca of ["falhou", "medida"]) {
    document.querySelectorAll("#lista li." + marca).forEach(item => console.info(`[${marca}] ${item.textContent}`));
}
console.info("[resumo] " + resumo.textContent);
