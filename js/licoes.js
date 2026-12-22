// @ts-check
// =====================================================================
// licoes.js - Os DADOS das lições do Mestre (só textos e posições).
// Pode editar à vontade: as falas, os objetivos e as posições ficam
// aqui. A lógica que confere as jogadas fica em js/tutorial.js e a tela
// em js/telalicoes.js.
//
// Como uma lição é montada:
//   {
//     id: nome curto e único (guardado no progresso; não mude depois),
//     titulo: o que aparece na lista de lições,
//     resumo: uma linha explicando a lição na lista,
//     exercicios: [ exercício, exercício, ... ]
//   }
//
// Cada exercício:
//   {
//     desenho: o tabuleiro 9x9, uma linha de texto por linha do
//              tabuleiro, de cima para baixo: "X" = pedra preta,
//              "O" = pedra branca, "." = vazio. Linhas que faltarem
//              ficam vazias.
//     vez: "preto" ou "branco" (quem joga primeiro; o padrão é "preto").
//          O jogador joga com a cor da vez; o Mestre, com a outra.
//     lancesAntes: (opcional) lances feitos com as regras antes do
//              exercício começar, como [[4, 3]] (linha, coluna). Serve
//              para o ko, que depende da jogada anterior.
//     marcar: (opcional) [linha, coluna] de um ponto que fica marcado
//              com o quadrado dourado.
//     liberdades: (opcional) [linha, coluna] de uma pedra: as
//              liberdades do grupo dela aparecem como pontinhos.
//     falas: o que o Mestre diz ao começar o exercício.
//     passos: [ passo, passo, ... ] (o exercício acaba no último)
//   }
//
// Cada passo:
//   {
//     objetivo: o texto que fica embaixo do tabuleiro,
//     falas: (opcional) o que o Mestre explica quando o passo começa
//              (a partir do 2º passo; o 1º usa as falas do exercício),
//     meta: o que o jogador precisa fazer (veja os tipos abaixo),
//     acerto: falas do Mestre quando o jogador consegue,
//     erro: fala do Mestre quando o jogador erra (opcional),
//     errosEm: (opcional) falas para erros em pontos específicos,
//              como { "8,1": "..." } (linha,coluna),
//     resposta: (opcional) o que o Mestre joga depois do acerto:
//              "passe", ou uma lista de pontos [[l, c], ...] (ele joga
//              no primeiro que for permitido),
//     solucao: um jeito de cumprir o passo. Usado SÓ pelos testes
//              (testes.html), para garantir que toda lição tem solução.
//              Se mudar a posição, atualize a solução.
//   }
//
// Tipos de meta:
//   { tipo: "jogar" }                       qualquer jogada permitida
//   { tipo: "pontos", pontos: [[l, c]] }    jogar num desses pontos
//   { tipo: "capturar", pedras: 1 }         capturar pelo menos tantas pedras
//   { tipo: "proibida", ponto: [l, c], motivo: "suicida" ou "Ko" }
//                                           tentar a jogada e ver a recusa
//   { tipo: "vida" }                        deixar o grupo da pedra jogada
//                                           vivo com certeza (dois olhos)
//   { tipo: "passar" }                      clicar em "Passar a vez"
//   { tipo: "marcarMortos", pedras: [[l, c]] }
//                                           marcar os grupos mortos dessas pedras
//   { tipo: "placar" }                      escolher quem venceu e por
//                                           quanto (as opções são calculadas)
//
// Fala: um texto, ou { texto, pose, expressao }.
//   pose: "maos", "explicando" ou "apontando".
//   expressao: "neutro", "feliz" ou "preocupado".
// Mandarim: de vez em quando, sem parênteses: primeiro o mandarim, depois
// o mesmo em português ("Duì le, isso mesmo!").
// =====================================================================

// Os tipos abaixo (JSDoc) descrevem o mesmo formato para o TypeScript:
// se um texto ou posição for escrito no formato errado, a checagem de
// tipos avisa.

/** @typedef {import("./mestre.js").Fala} FalaCompleta */
/** @typedef {string | FalaCompleta} Fala Um texto, ou { texto, pose, expressao }. */
/** @typedef {[linha: number, coluna: number]} Ponto */

/**
 * O que o jogador precisa fazer num passo.
 * @typedef {{ tipo: "jogar" }
 *   | { tipo: "pontos", pontos: Ponto[] }
 *   | { tipo: "capturar", pedras: number }
 *   | { tipo: "proibida", ponto: Ponto, motivo: "suicida" | "Ko" }
 *   | { tipo: "vida" }
 *   | { tipo: "passar" }
 *   | { tipo: "marcarMortos", pedras: Ponto[] }
 *   | { tipo: "placar" }} Meta
 */


/**
 * @typedef {object} Passo
 * @property {string} objetivo O texto que fica embaixo do tabuleiro.
 * @property {Fala[]} [falas] O que o Mestre explica quando o passo começa.
 * @property {Meta} meta
 * @property {Fala[]} acerto Falas do Mestre quando o jogador consegue.
 * @property {Fala} [erro] Fala do Mestre quando o jogador erra.
 * @property {Record<string, Fala>} [errosEm] Falas para erros em pontos específicos ("linha,coluna").
 * @property {"passe" | Ponto[]} [resposta] O que o Mestre joga depois do acerto.
 * @property {Ponto | "passe" | "certa"} solucao Um jeito de cumprir o passo (só para os testes):
 *   um ponto para jogar, "passe", ou "certa" (a opção certa do placar).
 */

/**
 * @typedef {object} Exercicio
 * @property {string[]} desenho O tabuleiro 9x9: "X" preta, "O" branca, "." vazio.
 * @property {"preto" | "branco"} [vez] Quem joga primeiro (padrão: "preto").
 * @property {Ponto[]} [lancesAntes] Lances feitos antes do exercício começar.
 * @property {Ponto} [marcar] Ponto marcado com o quadrado dourado.
 * @property {Ponto} [liberdades] Pedra cujas liberdades aparecem como pontinhos.
 * @property {Fala[]} falas O que o Mestre diz ao começar o exercício.
 * @property {Passo[]} passos
 */

/**
 * @typedef {object} Licao
 * @property {string} id Nome curto e único (guardado no progresso; não mude depois).
 * @property {string} titulo
 * @property {string} resumo
 * @property {Exercicio[]} exercicios
 */

/** @type {Licao[]} */
export const LICOES = [
    // -----------------------------------------------------------------
    {
        id: "liberdades",
        titulo: "Pedras e liberdades",
        resumo: "Onde colocar as pedras e o que são liberdades.",
        exercicios: [
            {
                desenho: [],
                falas: [
                    { texto: "Nǐ hǎo! Vamos começar do começo. No Go, as pedras vão nos cruzamentos das linhas, não dentro dos quadradinhos.", expressao: "feliz" },
                    { texto: "O Preto sempre começa e depois as cores se alternam: uma pedra por vez.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Coloque uma pedra preta em qualquer cruzamento.",
                        meta: { tipo: "jogar" },
                        acerto: [{ texto: "Hǎo, muito bem! A pedra fica onde você colocou e nunca mais se move. Ela só sai do tabuleiro se for capturada.", expressao: "feliz" }],
                        solucao: [4, 4]
                    }
                ]
            },
            {
                desenho: ["", "", "", "", "....O"],
                liberdades: [4, 4],
                falas: [
                    { texto: "Os cruzamentos vazios logo ao lado de uma pedra são as liberdades dela. Em chinês, qì, o fôlego da pedra.", pose: "explicando" },
                    { texto: "Esta pedra branca tem 4 liberdades, os pontinhos: em cima, embaixo, à esquerda e à direita. A diagonal não conta!", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Tire uma liberdade da pedra branca: jogue num dos pontinhos.",
                        meta: { tipo: "pontos", pontos: [[3, 4], [5, 4], [4, 3], [4, 5]] },
                        acerto: [{ texto: "Duì le, isso mesmo! Agora a pedra branca tem só 3 liberdades.", expressao: "feliz" }],
                        erro: { texto: "Esse ponto não encosta na pedra branca. As liberdades são só os vizinhos de cima, de baixo, da esquerda e da direita; a diagonal não conta.", expressao: "preocupado" },
                        solucao: [3, 4]
                    }
                ]
            },
            {
                desenho: ["", "", "", "", "....OO"],
                liberdades: [4, 4],
                falas: [
                    { texto: "Pedras da mesma cor encostadas na horizontal ou na vertical formam um grupo. O grupo divide as liberdades: estas duas pedras brancas têm 6.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Tire uma liberdade do grupo branco.",
                        meta: { tipo: "pontos", pontos: [[3, 4], [3, 5], [5, 4], [5, 5], [4, 3], [4, 6]] },
                        acerto: [{ texto: "Isso! Um grupo é tão forte quanto as liberdades que tem. Quanto mais liberdades, mais difícil de capturar.", expressao: "feliz" }],
                        erro: { texto: "Esse ponto não encosta em nenhuma das duas pedras brancas. Procure um dos pontinhos.", expressao: "preocupado" },
                        solucao: [4, 6]
                    }
                ]
            },
            {
                desenho: ["....O"],
                liberdades: [0, 4],
                falas: [
                    { texto: "Na borda do tabuleiro a pedra tem menos liberdades: esta tem só 3. No canto, teria só 2.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Tire uma liberdade da pedra branca na borda.",
                        meta: { tipo: "pontos", pontos: [[0, 3], [0, 5], [1, 4]] },
                        acerto: [{ texto: "Muito bem! Por isso pedras na borda ficam em perigo mais depressa. Você já entende o qì.", expressao: "feliz" }],
                        erro: { texto: "Esse ponto não é uma liberdade da pedra branca. Olhe os pontinhos.", expressao: "preocupado" },
                        solucao: [1, 4]
                    }
                ]
            }
        ]
    },
    // -----------------------------------------------------------------
    {
        id: "capturar",
        titulo: "Capturar",
        resumo: "Tirar a última liberdade e capturar pedras.",
        exercicios: [
            {
                desenho: ["", "", "", "....X", "...XO", "....X"],
                liberdades: [4, 4],
                falas: [
                    { texto: "Quando uma pedra fica sem nenhuma liberdade, ela é capturada: sai do tabuleiro. Em chinês, tízi.", pose: "explicando" },
                    { texto: "Esta pedra branca tem uma liberdade só. Quando sobra uma só, dizemos que ela está em atari.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Capture a pedra branca.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [{ texto: "Tízi, captura! A pedra saiu do tabuleiro e conta como sua captura.", expressao: "feliz" }],
                        erro: { texto: "A pedra branca ainda está lá. Jogue na última liberdade dela, o pontinho.", expressao: "preocupado" },
                        solucao: [4, 5]
                    }
                ]
            },
            {
                desenho: ["...XO", "....X"],
                falas: [
                    { texto: "Agora sem os pontinhos. Esta pedra branca está na borda: conte as liberdades dela.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Capture a pedra branca na borda.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [{ texto: "Duì le! Na borda bastaram três pedras pretas.", expressao: "feliz" }],
                        erro: { texto: "Ainda não. Procure o único vizinho vazio da pedra branca.", expressao: "preocupado" },
                        solucao: [0, 5]
                    }
                ]
            },
            {
                desenho: ["", "", "", "", "", "", "", "", ".......XO"],
                falas: [
                    { texto: "E no canto? Lá a pedra tem só duas liberdades.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Capture a pedra branca no canto.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [{ texto: "Hǎo! No canto, duas pedras bastam para capturar.", expressao: "feliz" }],
                        erro: { texto: "A pedra do canto ainda tem uma liberdade. Olhe em cima dela.", expressao: "preocupado" },
                        solucao: [7, 8]
                    }
                ]
            },
            {
                desenho: ["", "", "", "....XX", "...XOOX", "....X"],
                falas: [
                    { texto: "Um grupo é capturado inteiro, de uma vez, quando fica sem nenhuma liberdade. Este grupo branco tem uma liberdade só.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Capture o grupo de duas pedras brancas.",
                        meta: { tipo: "capturar", pedras: 2 },
                        acerto: [{ texto: "Tízi, captura! As duas de uma vez: pedras ligadas vivem juntas e são capturadas juntas.", expressao: "feliz" }],
                        erro: { texto: "O grupo branco ainda tem uma liberdade. Procure embaixo dele.", expressao: "preocupado" },
                        solucao: [5, 5]
                    }
                ]
            }
        ]
    },
    // -----------------------------------------------------------------
    {
        id: "suicidio",
        titulo: "Suicídio proibido",
        resumo: "Onde não dá para jogar, e a exceção.",
        exercicios: [
            {
                desenho: ["", "", "", "....O", "...O.O", "....O"],
                marcar: [4, 4],
                falas: [
                    { texto: "Não pode colocar uma pedra onde ela, ou o grupo dela, fica sem nenhuma liberdade. Isso é suicídio, e é proibido.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Tente jogar no ponto marcado e veja o que acontece.",
                        meta: { tipo: "proibida", ponto: [4, 4], motivo: "suicida" },
                        acerto: [{ texto: "Viu? O jogo recusou: a pedra preta ficaria cercada, sem nenhuma liberdade.", pose: "apontando" }],
                        erro: "Agora clique exatamente no ponto marcado, cercado pelas pedras brancas.",
                        solucao: [4, 4]
                    }
                ]
            },
            {
                desenho: [".OX", "OX"],
                marcar: [0, 0],
                falas: [
                    { texto: "Mas tem uma exceção: se a jogada captura pedras do adversário, ela é permitida. A captura abre liberdades para a sua pedra.", pose: "explicando" },
                    { texto: "Olhe o canto marcado: parece suicídio, mas a pedra branca de cima está em atari.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Jogue no canto marcado e capture.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [{ texto: "Duì le, isso mesmo! A pedra branca saiu, e a sua pedra ganhou a liberdade que ela ocupava.", expressao: "feliz" }],
                        erro: { texto: "Jogue no canto marcado: é a única jogada que captura aqui.", expressao: "preocupado" },
                        solucao: [0, 0]
                    }
                ]
            }
        ]
    },
    // -----------------------------------------------------------------
    {
        id: "ko",
        titulo: "Ko",
        resumo: "A captura que não pode ser desfeita na hora.",
        exercicios: [
            {
                desenho: ["", "", "", "..XO", ".XO.O", "..XO"],
                falas: [
                    { texto: "Agora uma regra especial: jié, o ko. Primeiro, capture a pedra branca que está em atari.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Capture a pedra branca.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [
                            { texto: "Tízi, captura! Mas olhe: a sua pedra nova também ficou com uma liberdade só, bem no lugar da pedra que saiu.", pose: "apontando" },
                            { texto: "Se o Branco pudesse recapturar na hora, os dois ficariam capturando para sempre. Por isso existe a regra do ko.", pose: "explicando" }
                        ],
                        erro: { texto: "A pedra branca em atari é a que está entre as pretas. Jogue na última liberdade dela.", expressao: "preocupado" },
                        solucao: [4, 3]
                    }
                ]
            },
            {
                desenho: ["", "", "", "..OX", ".OX.X", "..OX"],
                vez: "branco",
                lancesAntes: [[4, 3]],
                marcar: [4, 2],
                falas: [
                    { texto: "Agora é o contrário: eu, de Branco, acabei de capturar no ko. A regra: não pode repetir a posição de antes da última jogada do adversário. No fim das contas, nenhuma posição pode se repetir na partida.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Tente retomar agora, no ponto marcado.",
                        meta: { tipo: "proibida", ponto: [4, 2], motivo: "Ko" },
                        acerto: [{ texto: "Viu? Recusado. Retomar agora faria o tabuleiro voltar a ser como era antes da minha jogada.", pose: "apontando" }],
                        erro: "Primeiro clique no ponto marcado, para ver a regra funcionando.",
                        solucao: [4, 2]
                    },
                    {
                        objetivo: "Jogue em outro lugar do tabuleiro.",
                        meta: { tipo: "jogar" },
                        acerto: [{ texto: "Isso. Agora eu também jogo em outro lugar, e a posição já não é a mesma de antes.", pose: "explicando" }],
                        resposta: [[7, 7], [1, 7], [7, 1]],
                        solucao: [1, 1]
                    },
                    {
                        objetivo: "Agora retome o ko: capture a pedra branca.",
                        meta: { tipo: "capturar", pedras: 1 },
                        acerto: [{ texto: "Hǎo! Agora pode. No ko, quem quer retomar precisa jogar em outro lugar primeiro: de preferência uma ameaça que o adversário tenha que responder.", expressao: "feliz" }],
                        erro: { texto: "A pedra branca do ko está no ponto marcado. Jogue na liberdade dela.", expressao: "preocupado" },
                        solucao: [4, 2]
                    }
                ]
            }
        ]
    },
    // -----------------------------------------------------------------
    {
        id: "olhos",
        titulo: "Olhos e grupos vivos",
        resumo: "Por que dois olhos deixam um grupo vivo para sempre.",
        exercicios: [
            {
                desenho: [".O.OX", "OOOOX", "XXXXX"],
                marcar: [0, 0],
                falas: [
                    { texto: "Um olho, em chinês yǎn, é um ponto vazio cercado pelas pedras de um grupo. Este grupo branco tem dois olhos, nos cantinhos.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Tente jogar dentro de um olho do Branco.",
                        meta: { tipo: "proibida", ponto: [0, 0], motivo: "suicida" },
                        acerto: [
                            { texto: "Proibido: seria suicídio, porque o grupo branco ainda tem o outro olho.", pose: "apontando" },
                            { texto: "Para capturar, o Preto teria que tapar os dois olhos ao mesmo tempo, e isso é impossível. Por isso: dois olhos, grupo vivo para sempre.", pose: "explicando", expressao: "feliz" }
                        ],
                        erro: "Clique no ponto marcado, dentro de um olho do Branco.",
                        solucao: [0, 0]
                    }
                ]
            },
            {
                desenho: ["", "", "", "", "", "", "OOOOOO", "XXXXXO", "X...XO"],
                falas: [
                    { texto: "Este grupo preto está cercado. Tem um espaço de três pontos embaixo, mas por enquanto é um olho só.", pose: "apontando", expressao: "preocupado" },
                    { texto: "Divida o espaço em dois olhos e o grupo estará vivo para sempre.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Faça dois olhos para o grupo preto.",
                        meta: { tipo: "vida" },
                        acerto: [{ texto: "Duì le! Agora são dois olhos separados. Esse grupo nunca mais pode ser capturado.", expressao: "feliz" }],
                        erro: { texto: "Assim o grupo ainda não tem dois olhos. Jogue dentro do espaço de três pontos, de um jeito que sobrem dois olhos separados.", expressao: "preocupado" },
                        errosEm: {
                            "8,1": { texto: "Assim sobra um espaço de dois pontos só, que é um olho só. Jogue no meio do espaço.", expressao: "preocupado" },
                            "8,3": { texto: "Assim sobra um espaço de dois pontos só, que é um olho só. Jogue no meio do espaço.", expressao: "preocupado" }
                        },
                        solucao: [8, 2]
                    }
                ]
            },
            {
                desenho: ["", "", "", "", "", "", "XXXXXX", "OOOOOX", "O...OX"],
                falas: [
                    { texto: "Agora é o contrário: o grupo branco tem o mesmo espaço de três pontos. Se o Branco jogar no meio, vive.", pose: "apontando" },
                    { texto: "O segredo é jogar antes dele, no ponto vital.", pose: "explicando" }
                ],
                passos: [
                    {
                        objetivo: "Jogue no ponto vital e impeça o Branco de fazer dois olhos.",
                        meta: { tipo: "pontos", pontos: [[8, 2]] },
                        acerto: [{ texto: "Hǎo! Sem o ponto do meio, o Branco não consegue fazer dois olhos. O grupo branco está morto, mesmo ainda no tabuleiro.", expressao: "feliz" }],
                        erro: { texto: "Assim o Branco joga no meio e faz dois olhos. O ponto vital é o do meio do espaço.", expressao: "preocupado" },
                        solucao: [8, 2]
                    }
                ]
            }
        ]
    },
    // -----------------------------------------------------------------
    {
        id: "contagem",
        titulo: "Passar e contar pontos",
        resumo: "Como a partida acaba e quem vence.",
        exercicios: [
            {
                desenho: [
                    "....XO", "....XO", "....XO", "....XO", ".O..XO",
                    "....XO", "....XO", "....XO", "....XO"
                ],
                falas: [
                    { texto: "Esta partida está no fim: as fronteiras estão fechadas e não há mais nada a ganhar.", pose: "explicando" },
                    { texto: "Quando um jogador acha que não há mais nada a ganhar, ele passa a vez. Dois passes seguidos acabam a partida.", pose: "apontando" }
                ],
                passos: [
                    {
                        objetivo: "Clique em Passar a vez.",
                        meta: { tipo: "passar" },
                        acerto: [{ texto: "Isso. Eu também passo: dois passes seguidos e a partida acaba.", pose: "explicando" }],
                        resposta: "passe",
                        solucao: "passe"
                    },
                    {
                        objetivo: "Marque a pedra branca morta: clique nela.",
                        falas: [
                            { texto: "Agora, antes de contar, os jogadores marcam as pedras mortas: pedras presas na área do outro, que não têm como fazer dois olhos.", pose: "explicando" },
                            { texto: "Olhe a pedra branca sozinha do lado do Preto. Ela não tem como escapar nem viver ali: está morta. Clique nela para marcar.", pose: "apontando" }
                        ],
                        meta: { tipo: "marcarMortos", pedras: [[4, 1]] },
                        acerto: [{ texto: "Essa pedra branca está presa na sua área, sem como fazer dois olhos: está morta. Ela sai e o lugar dela vira território seu.", expressao: "feliz" }],
                        erro: { texto: "Esse grupo não está preso na área do outro. Marque só a pedra branca sozinha do lado do Preto.", expressao: "preocupado" },
                        solucao: [4, 1]
                    },
                    {
                        objetivo: "Quem venceu? Pontos = pedras + território. O Branco ganha 7,5 de komi por começar depois.",
                        falas: [
                            { texto: "Hora de contar. Cada jogador soma as pedras dele no tabuleiro mais os pontos vazios cercados só por ele, os quadradinhos. O Branco ganha mais 7,5 de komi.", pose: "explicando" },
                            { texto: "Agora é com você: conte com calma e tente indicar quem ganhou. Clique numa das respostas embaixo do tabuleiro.", pose: "apontando" }
                        ],
                        meta: { tipo: "placar" },
                        acerto: [{ texto: "Duì le, isso mesmo!", expressao: "feliz" }],
                        solucao: "certa"
                    }
                ]
            }
        ]
    }
];

// Falas da partida contra o Mestre, que é liberada depois de todas as
// lições. O jogador joga de Preto, no 9x9, e o Mestre de Branco.
/**
 * Falas da partida contra o Mestre (depois das lições).
 * @type {{ titulo: string, trancada: string, inicio: Fala[], vitoria: Fala[], derrota: Fala[], passe: string }}
 */
export const PARTIDA_DO_MESTRE = {
    titulo: "Partida contra o Mestre",
    trancada: "Complete as 6 lições para liberar.",
    inicio: [
        { texto: "Gōngxǐ, parabéns! Você completou as lições. Agora vamos jogar uma partida de verdade no 9x9.", expressao: "feliz" },
        { texto: "Você joga de Preto e começa. Eu jogo de Branco. Se eu vir algum perigo nos seus lances, eu aviso. O botão Dica também funciona.", pose: "explicando" }
    ],
    vitoria: [{ texto: "Gōngxǐ huòshèng, parabéns pela vitória! Você aplicou bem as lições.", expressao: "feliz" }],
    derrota: [{ texto: "Desta vez eu venci. Nàixīn, paciência: cada partida ensina alguma coisa. Revise os lances e jogue de novo!", pose: "explicando" }],
    passe: "Não vejo mais nada a ganhar: eu passo. Se você também passar, a partida acaba e contamos os pontos."
};

// O que o Mestre diz quando o computador vence (js/dica.js). Na derrota por
// pontos, a diferença ("Foi por 3,5 pontos.") entra depois da 1ª fala.
export const DERROTA_PARA_O_COMPUTADOR = {
    pontos: "Desta vez o computador venceu. Bié huīxīn, não desanime: toda partida ensina alguma coisa.",
    desistencia: "Você desistiu, e o computador venceu. Méi guānxi, não faz mal: saber a hora de desistir também faz parte do Go.",
    revisar: "Clique em Revisar lances e eu comento cada jogada: assim você descobre onde a partida mudou.",
    nivelMenor: "Se foi difícil demais, tente um nível abaixo e suba aos poucos."
};
