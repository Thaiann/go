// =====================================================================
// regras.js - Lógica das regras do Go.
// Este arquivo NÃO desenha nada na tela: só guarda o estado do jogo
// e decide o que é permitido. O desenho fica em tela.js.
// =====================================================================

// Valores possíveis de cada cruzamento do tabuleiro.
const VAZIO = 0;
const PRETO = 1;
const BRANCO = 2;

// Pontos extras do branco por começar depois. O meio ponto evita empate.
const KOMI = 7.5;

// Cria uma grade tamanho x tamanho com o mesmo valor em todos os pontos.
function criarGrade(tamanho, valor) {
    return Array.from({ length: tamanho }, () => Array(tamanho).fill(valor));
}

// Chave de texto de um ponto ("linha,coluna"), usada nos objetos que
// guardam pontos (pedras mortas, pontos já visitados...).
function chaveDe(linha, coluna) {
    return linha + "," + coluna;
}

// Cria um jogo novo, com o tabuleiro vazio e o preto começando.
// "tamanho" é o número de linhas (9 para o tabuleiro 9x9).
function criarJogo(tamanho) {
    return {
        tamanho,                         // número de linhas e de colunas
        tabuleiro: criarGrade(tamanho, VAZIO), // tabuleiro[linha][coluna] = VAZIO, PRETO ou BRANCO
        vez: PRETO,                      // de quem é a vez: o preto sempre começa
        ultimaJogada: null,              // { linha, coluna } da última pedra colocada
        capturas: { [PRETO]: 0, [BRANCO]: 0 }, // pedras capturadas por cada um
        posicaoAnterior: null,           // o tabuleiro (em texto) de antes da última jogada, para a regra do ko
        passesSeguidos: 0,               // quantos passes seguidos aconteceram (2 encerra a partida)
        ultimoPasse: VAZIO,              // cor de quem acabou de passar (VAZIO se a última ação foi uma jogada)
        fim: false,                      // true quando a partida acabou
        motivoFim: "",                   // "passes" (dois passes seguidos) ou "desistencia"
        vencedor: VAZIO,                 // a cor de quem ganhou (na desistência ou depois da contagem)
        mortas: {},                      // pedras marcadas como mortas na contagem, no formato "linha,coluna"
        acordo: { [PRETO]: false, [BRANCO]: false }, // true quando aquele jogador concordou com a contagem
        contagemConfirmada: false,       // true quando os dois concordaram
        resultado: null,                 // os pontos finais, guardados quando os dois concordam
        historico: [],                   // cópias do jogo de antes de cada jogada ou passe, para o "Desfazer"
        lances: []                       // lista de lances na ordem: { cor, linha, coluna } ou { cor, passe: true } (para o .sgf)
    };
}

// Devolve a cor do adversário.
function outraCor(cor) {
    return cor === PRETO ? BRANCO : PRETO;
}

// Diz se o ponto (linha, coluna) está dentro do tabuleiro.
function dentroDoTabuleiro(jogo, linha, coluna) {
    return linha >= 0 && linha < jogo.tamanho && coluna >= 0 && coluna < jogo.tamanho;
}

// Confere se a jogada é permitida.
// Devolve "" (texto vazio) quando pode, ou o motivo quando não pode.
function motivoJogadaProibida(jogo, linha, coluna) {
    if (jogo.fim) {
        return "A partida acabou.";
    }
    if (!dentroDoTabuleiro(jogo, linha, coluna)) {
        return "Fora do tabuleiro.";
    }
    if (jogo.tabuleiro[linha][coluna] !== VAZIO) {
        return "Já tem uma pedra aí.";
    }
    return "";
}

// Devolve os vizinhos de um ponto: cima, baixo, esquerda e direita.
// Diagonal não conta. Pontos fora do tabuleiro ficam de fora da lista.
function vizinhos(jogo, linha, coluna) {
    const candidatos = [
        [linha - 1, coluna],
        [linha + 1, coluna],
        [linha, coluna - 1],
        [linha, coluna + 1]
    ];
    return candidatos.filter(([l, c]) => dentroDoTabuleiro(jogo, l, c));
}

// Acha o grupo da pedra em (linha, coluna): todas as pedras da mesma cor
// ligadas a ela na horizontal ou vertical, e as liberdades do grupo
// (os pontos vazios vizinhos de qualquer pedra do grupo, sem repetir).
// Devolve { pedras: [[linha, coluna], ...], liberdades: [[linha, coluna], ...] }.
function grupoDe(jogo, linha, coluna) {
    const cor = jogo.tabuleiro[linha][coluna];
    const pedras = [];
    const liberdades = [];
    const visitado = { [chaveDe(linha, coluna)]: true }; // pontos já olhados
    const aVisitar = [[linha, coluna]];

    // Vai "espalhando" a partir da primeira pedra, como tinta escorrendo.
    while (aVisitar.length > 0) {
        const atual = aVisitar.pop();
        pedras.push(atual);

        for (const [l, c] of vizinhos(jogo, atual[0], atual[1])) {
            const chave = chaveDe(l, c);
            if (visitado[chave]) {
                continue;
            }
            if (jogo.tabuleiro[l][c] === cor) {
                // Mesma cor: faz parte do grupo.
                visitado[chave] = true;
                aVisitar.push([l, c]);
            } else if (jogo.tabuleiro[l][c] === VAZIO) {
                // Vazio: é uma liberdade do grupo.
                visitado[chave] = true;
                liberdades.push([l, c]);
            }
        }
    }

    return { pedras, liberdades };
}

// Tira do tabuleiro todas as pedras de um grupo.
function removerPedras(jogo, pedras) {
    for (const [l, c] of pedras) {
        jogo.tabuleiro[l][c] = VAZIO;
    }
}

// ---------------------------------------------------------------------
// Histórico e "Desfazer"
// ---------------------------------------------------------------------

// Guarda no histórico uma cópia completa do jogo como está agora
// (tabuleiro, vez, capturas, situação do ko, passes...).
// O próprio histórico e a lista de lances ficam de fora da cópia
// (a lista de lances só cresce no fim, então o "Desfazer" só tira o último).
function guardarNoHistorico(jogo) {
    const { historico, lances, ...resto } = jogo;
    historico.push(JSON.parse(JSON.stringify(resto)));
}

// Diz se dá para desfazer agora: precisa ter algo no histórico, e a
// partida não pode ter acabado de vez (desistência ou contagem aceita
// pelos dois). Na contagem ainda em andamento, dá para desfazer o
// último passe e voltar a jogar.
function podeDesfazer(jogo) {
    return jogo.historico.length > 0 && jogo.motivoFim !== "desistencia" && !jogo.contagemConfirmada;
}

// Volta o jogo para como estava antes da última jogada ou passe.
// Pode ser usado várias vezes seguidas, até o início da partida.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function desfazer(jogo) {
    if (jogo.historico.length === 0) {
        return "Não há jogada para desfazer.";
    }
    if (!podeDesfazer(jogo)) {
        return "A partida acabou.";
    }
    // "historico" e "lances" continuam os mesmos. (A cópia não tem esses
    // dois, mas partidas salvas por versões antigas têm, com null.)
    const { historico, lances, ...anterior } = jogo.historico.pop();
    Object.assign(jogo, anterior);
    // Cada cópia do histórico corresponde a um lance: tira o último.
    jogo.lances.pop();
    return "";
}

// Faz uma cópia do tabuleiro, para testar uma jogada sem mexer no original.
function copiarTabuleiro(tabuleiro) {
    return tabuleiro.map(linha => linha.slice());
}

// Transforma o tabuleiro num texto, para comparar duas posições facilmente.
function tabuleiroEmTexto(tabuleiro) {
    return tabuleiro.map(linha => linha.join("")).join("/");
}

// Tenta colocar uma pedra da cor da vez no ponto (linha, coluna).
// Se puder, coloca a pedra, captura os grupos do adversário que ficaram
// sem liberdades, passa a vez e devolve "".
// Se não puder, não muda nada e devolve o motivo.
// A pedra colocada nunca se move: só existe a ação de colocar.
function jogar(jogo, linha, coluna) {
    const motivo = motivoJogadaProibida(jogo, linha, coluna);
    if (motivo !== "") {
        return motivo;
    }

    const cor = jogo.vez;
    const adversario = outraCor(cor);

    // A jogada é feita primeiro num rascunho (cópia do tabuleiro).
    // Só passa para o jogo de verdade se não for suicídio nem ko.
    const rascunho = { tamanho: jogo.tamanho, tabuleiro: copiarTabuleiro(jogo.tabuleiro) };
    rascunho.tabuleiro[linha][coluna] = cor;

    // Captura: olha cada grupo adversário encostado na pedra nova.
    // Se ele ficou sem nenhuma liberdade, sai do tabuleiro.
    let capturadas = 0;
    for (const [l, c] of vizinhos(rascunho, linha, coluna)) {
        // Confere a cor de novo: o grupo pode já ter sido removido
        // por ser vizinho da pedra nova por dois lados.
        if (rascunho.tabuleiro[l][c] === adversario) {
            const grupo = grupoDe(rascunho, l, c);
            if (grupo.liberdades.length === 0) {
                removerPedras(rascunho, grupo.pedras);
                capturadas += grupo.pedras.length;
            }
        }
    }

    // Suicídio: depois das capturas, o grupo da pedra nova precisa ter
    // pelo menos uma liberdade. (Se a jogada capturou algo, ela ganhou
    // liberdade no lugar das pedras capturadas, então é permitida.)
    if (grupoDe(rascunho, linha, coluna).liberdades.length === 0) {
        return "Jogada suicida: sua pedra ficaria sem liberdades.";
    }

    // Ko: a jogada não pode deixar o tabuleiro igualzinho ao que era
    // antes da última jogada do adversário.
    if (tabuleiroEmTexto(rascunho.tabuleiro) === jogo.posicaoAnterior) {
        return "Ko: não pode recapturar agora. Jogue em outro lugar primeiro.";
    }

    // Jogada aceita: guarda uma cópia do jogo para o "Desfazer",
    // guarda a posição de agora (para o ko) e aplica o rascunho.
    guardarNoHistorico(jogo);
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.tabuleiro = rascunho.tabuleiro;
    jogo.capturas[cor] += capturadas;
    jogo.ultimaJogada = { linha, coluna };
    jogo.lances.push({ cor, linha, coluna });
    jogo.passesSeguidos = 0;
    jogo.ultimoPasse = VAZIO;
    jogo.vez = adversario;
    return "";
}

// Diz se o jogador da vez tem pelo menos uma jogada permitida.
// Testa cada ponto vazio numa cópia do jogo (o jogo de verdade não muda).
// Quando devolve false, todas as jogadas seriam suicídio ou ko: a única
// saída do jogador é passar a vez. (Isso não encerra a partida sozinho:
// ela só acaba com dois passes seguidos.)
function temJogadaPermitida(jogo) {
    if (jogo.fim) {
        return false;
    }
    for (let linha = 0; linha < jogo.tamanho; linha++) {
        for (let coluna = 0; coluna < jogo.tamanho; coluna++) {
            if (jogo.tabuleiro[linha][coluna] !== VAZIO) {
                continue;
            }
            // Cópia só com o que a jogada precisa (sem o histórico, que
            // pode ser grande).
            const copia = {
                ...criarJogo(jogo.tamanho),
                tabuleiro: copiarTabuleiro(jogo.tabuleiro),
                vez: jogo.vez,
                posicaoAnterior: jogo.posicaoAnterior
            };
            if (jogar(copia, linha, coluna) === "") {
                return true;
            }
        }
    }
    return false;
}

// O jogador da vez passa (não coloca pedra).
// Dois passes seguidos encerram a partida.
// Devolve "" quando deu certo, ou o motivo quando não pode passar.
function passar(jogo) {
    if (jogo.fim) {
        return "A partida acabou.";
    }

    // Guarda uma cópia do jogo para o "Desfazer".
    guardarNoHistorico(jogo);

    // Depois de um passe, o adversário não fica preso a nenhum ko:
    // a "posição de antes" passa a ser a de agora.
    jogo.posicaoAnterior = tabuleiroEmTexto(jogo.tabuleiro);
    jogo.ultimaJogada = null;
    jogo.lances.push({ cor: jogo.vez, passe: true });
    jogo.ultimoPasse = jogo.vez;
    jogo.passesSeguidos++;
    jogo.vez = outraCor(jogo.vez);

    if (jogo.passesSeguidos >= 2) {
        jogo.fim = true;
        jogo.motivoFim = "passes";
    }
    return "";
}

// O jogador da cor indicada desiste: a partida acaba e o outro ganha.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function desistir(jogo, cor) {
    if (jogo.fim) {
        return "A partida acabou.";
    }
    jogo.fim = true;
    jogo.motivoFim = "desistencia";
    jogo.vencedor = outraCor(cor);
    return "";
}

// Faz um lance da lista ({ cor, linha, coluna } ou { cor, passe: true })
// com as regras de verdade. Normalmente as cores alternam; se a lista
// tiver dois lances seguidos da mesma cor, vale a cor da lista.
// Devolve "" quando deu certo, ou o motivo quando não pode.
// Usado pela revisão de lances e pela leitura do .sgf.
function fazerLance(jogo, lance) {
    jogo.vez = lance.cor;
    return lance.passe ? passar(jogo) : jogar(jogo, lance.linha, lance.coluna);
}

// Refaz uma partida do zero, aplicando só os "quantos" primeiros lances
// da lista, um por um, com as regras de verdade (capturas, ko e o
// histórico do "Desfazer" ficam certos). Usado pela revisão de lances.
// Devolve { jogo, motivo }: motivo é "" quando deu certo, ou explica
// qual lance não pôde ser feito (nesse caso o jogo para antes dele).
function refazerLances(tamanho, lances, quantos) {
    const jogo = criarJogo(tamanho);
    for (let i = 0; i < quantos && i < lances.length; i++) {
        const motivo = fazerLance(jogo, lances[i]);
        if (motivo !== "") {
            return { jogo, motivo: `O lance ${i + 1} não é permitido pelas regras: ${motivo}` };
        }
    }
    return { jogo, motivo: "" };
}

// ---------------------------------------------------------------------
// Contagem de pontos (regra chinesa, por área)
// ---------------------------------------------------------------------

// Diz se a partida está na fase de contagem: acabou por dois passes
// e a contagem ainda não foi confirmada.
function emContagem(jogo) {
    return jogo.fim && jogo.motivoFim === "passes" && !jogo.contagemConfirmada;
}

// Acha as pedras de uma cor que estão vivas COM CERTEZA, pelo algoritmo
// de Benson. Não é palpite: é uma prova. Um grupo que passa nesse teste
// não pode ser capturado nem que o adversário jogue quantas vezes quiser
// (o caso típico é um grupo com dois "olhos" separados).
// Grupos que não passam podem estar vivos ou mortos: aí só os jogadores decidem.
// Devolve um objeto com as pedras vivas no formato "linha,coluna" = true.
function vidaGarantida(jogo, cor) {
    const tamanho = jogo.tamanho;
    const tabuleiro = jogo.tabuleiro;

    // 1) Grupos (cadeias) da cor: numera cada um e anota de qual grupo é cada pedra.
    const grupoDoPonto = {};    // "linha,coluna" -> número do grupo
    const grupos = [];          // grupos[n] = lista de pedras
    for (let l = 0; l < tamanho; l++) {
        for (let c = 0; c < tamanho; c++) {
            if (tabuleiro[l][c] === cor && grupoDoPonto[chaveDe(l, c)] === undefined) {
                const pedras = grupoDe(jogo, l, c).pedras;
                for (const [pl, pc] of pedras) {
                    grupoDoPonto[chaveDe(pl, pc)] = grupos.length;
                }
                grupos.push(pedras);
            }
        }
    }

    // 2) Regiões: pedaços ligados de pontos que NÃO são da cor (vazios ou do
    //    adversário). Para cada região, anota os pontos vazios e os grupos
    //    da cor que encostam nela.
    const regioes = [];
    const vista = {};
    for (let l = 0; l < tamanho; l++) {
        for (let c = 0; c < tamanho; c++) {
            if (tabuleiro[l][c] === cor || vista[chaveDe(l, c)]) {
                continue;
            }
            const vazios = [];
            const gruposVizinhos = new Set();
            const aVisitar = [[l, c]];
            vista[chaveDe(l, c)] = true;
            while (aVisitar.length > 0) {
                const atual = aVisitar.pop();
                if (tabuleiro[atual[0]][atual[1]] === VAZIO) {
                    vazios.push(atual);
                }
                for (const vizinho of vizinhos(jogo, atual[0], atual[1])) {
                    const chave = chaveDe(vizinho[0], vizinho[1]);
                    if (tabuleiro[vizinho[0]][vizinho[1]] === cor) {
                        gruposVizinhos.add(grupoDoPonto[chave]);
                    } else if (!vista[chave]) {
                        vista[chave] = true;
                        aVisitar.push(vizinho);
                    }
                }
            }
            regioes.push({ vazios, gruposVizinhos, ativa: true });
        }
    }

    // Uma região é "vital" (um olho de verdade) para um grupo quando o grupo
    // encosta nela e TODOS os pontos vazios dela são liberdades desse grupo.
    const regiaoVitalPara = (regiao, numeroDoGrupo) =>
        regiao.gruposVizinhos.has(numeroDoGrupo) &&
        regiao.vazios.every(([vl, vc]) =>
            vizinhos(jogo, vl, vc).some(([l, c]) => grupoDoPonto[chaveDe(l, c)] === numeroDoGrupo));

    // 3) Repete até não mudar mais:
    //    - tira os grupos com menos de 2 regiões vitais;
    //    - tira as regiões que encostam num grupo que foi tirado.
    const grupoAtivo = grupos.map(() => true);
    let mudou = true;
    while (mudou) {
        mudou = false;
        grupos.forEach((grupo, g) => {
            if (!grupoAtivo[g]) {
                return;
            }
            const vitais = regioes.filter(regiao => regiao.ativa && regiaoVitalPara(regiao, g)).length;
            if (vitais < 2) {
                grupoAtivo[g] = false;
                mudou = true;
            }
        });
        for (const regiao of regioes) {
            if (regiao.ativa && [...regiao.gruposVizinhos].some(g => !grupoAtivo[g])) {
                regiao.ativa = false;
                mudou = true;
            }
        }
    }

    // 4) Os grupos que sobraram estão vivos com certeza.
    const vivas = {};
    grupos.forEach((grupo, g) => {
        if (grupoAtivo[g]) {
            for (const [l, c] of grupo) {
                vivas[chaveDe(l, c)] = true;
            }
        }
    });
    return vivas;
}

// Marca como morto o grupo inteiro da pedra clicada.
// Se o grupo já estava marcado, desmarca.
// Grupos com vida garantida (vidaGarantida) não podem ser marcados.
// Qualquer mudança apaga os acordos: os dois precisam concordar de novo.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function marcarGrupoMorto(jogo, linha, coluna) {
    if (!emContagem(jogo)) {
        return "Só dá para marcar grupos mortos na contagem, depois de dois passes.";
    }
    if (!dentroDoTabuleiro(jogo, linha, coluna) || jogo.tabuleiro[linha][coluna] === VAZIO) {
        return "Clique numa pedra para marcar o grupo dela.";
    }

    const grupo = grupoDe(jogo, linha, coluna);
    // Se a pedra clicada já está marcada, o grupo todo é desmarcado; senão, marcado.
    const jaMarcado = jogo.mortas[chaveDe(linha, coluna)] === true;

    if (!jaMarcado && vidaGarantida(jogo, jogo.tabuleiro[linha][coluna])[chaveDe(linha, coluna)] === true) {
        return "Esse grupo está vivo com certeza (tem dois olhos) e não pode ser marcado como morto.";
    }

    jogo.acordo[PRETO] = false;
    jogo.acordo[BRANCO] = false;
    for (const [l, c] of grupo.pedras) {
        if (jaMarcado) {
            delete jogo.mortas[chaveDe(l, c)];
        } else {
            jogo.mortas[chaveDe(l, c)] = true;
        }
    }
    return "";
}

// Calcula os pontos de cada jogador pela regra chinesa (área):
// pedras vivas no tabuleiro + pontos vazios cercados só por pedras suas.
// As pedras marcadas como mortas saem antes da conta, e o lugar delas
// vira território de quem as cercou. O branco ganha o komi.
// Devolve um objeto com tudo o que a tela precisa mostrar:
//   pedras[cor], territorio[cor], total[cor], vencedor, diferenca,
//   donos[linha][coluna] = de quem é cada ponto vazio (VAZIO = de ninguém).
function calcularPontos(jogo) {
    // Tabuleiro sem as pedras mortas.
    const tabuleiro = copiarTabuleiro(jogo.tabuleiro);
    for (const chave in jogo.mortas) {
        const [l, c] = chave.split(",").map(Number);
        tabuleiro[l][c] = VAZIO;
    }
    const semMortas = { tamanho: jogo.tamanho, tabuleiro };

    const pedras = { [PRETO]: 0, [BRANCO]: 0 };
    const territorio = { [PRETO]: 0, [BRANCO]: 0 };

    // donos começa tudo VAZIO e vai sendo preenchido.
    const donos = criarGrade(jogo.tamanho, VAZIO);
    const visitado = criarGrade(jogo.tamanho, false);

    for (let linha = 0; linha < jogo.tamanho; linha++) {
        for (let coluna = 0; coluna < jogo.tamanho; coluna++) {
            const cor = tabuleiro[linha][coluna];

            // Pedra viva: 1 ponto para a cor dela.
            if (cor !== VAZIO) {
                pedras[cor]++;
                continue;
            }
            if (visitado[linha][coluna]) {
                continue;
            }

            // Ponto vazio ainda não visto: acha a região vazia inteira
            // (pontos vazios ligados) e as cores das pedras que encostam nela.
            const regiao = [];
            let tocaPreto = false;
            let tocaBranco = false;
            const aVisitar = [[linha, coluna]];
            visitado[linha][coluna] = true;
            while (aVisitar.length > 0) {
                const atual = aVisitar.pop();
                regiao.push(atual);
                for (const [vl, vc] of vizinhos(semMortas, atual[0], atual[1])) {
                    const corVizinho = tabuleiro[vl][vc];
                    if (corVizinho === VAZIO) {
                        if (!visitado[vl][vc]) {
                            visitado[vl][vc] = true;
                            aVisitar.push([vl, vc]);
                        }
                    } else if (corVizinho === PRETO) {
                        tocaPreto = true;
                    } else {
                        tocaBranco = true;
                    }
                }
            }

            // A região é de alguém só se encosta numa cor só.
            if (tocaPreto !== tocaBranco) {
                const dono = tocaPreto ? PRETO : BRANCO;
                territorio[dono] += regiao.length;
                for (const [rl, rc] of regiao) {
                    donos[rl][rc] = dono;
                }
            }
        }
    }

    const total = {
        [PRETO]: pedras[PRETO] + territorio[PRETO],
        [BRANCO]: pedras[BRANCO] + territorio[BRANCO] + KOMI
    };

    return {
        pedras,
        territorio,
        total,
        // Com o komi de meio ponto, nunca dá empate.
        vencedor: total[PRETO] > total[BRANCO] ? PRETO : BRANCO,
        diferenca: Math.abs(total[PRETO] - total[BRANCO]),
        donos
    };
}

// O jogador da cor indicada concorda com as marcações da contagem.
// Quando os dois concordam, a contagem é confirmada: o resultado final
// e o vencedor ficam guardados.
// Devolve "" quando deu certo, ou o motivo quando não pode.
function concordar(jogo, cor) {
    if (!emContagem(jogo)) {
        return "Não há contagem para concordar.";
    }
    jogo.acordo[cor] = true;
    if (jogo.acordo[PRETO] && jogo.acordo[BRANCO]) {
        jogo.resultado = calcularPontos(jogo);
        jogo.vencedor = jogo.resultado.vencedor;
        jogo.contagemConfirmada = true;
    }
    return "";
}

// Os jogadores não chegaram a um acordo sobre os grupos mortos:
// as marcações são apagadas e a partida volta, para resolver no tabuleiro.
// Joga quem jogaria em seguida (o adversário de quem passou por último).
// Devolve "" quando deu certo, ou o motivo quando não pode.
function continuarJogando(jogo) {
    if (!emContagem(jogo)) {
        return "Só dá para continuar jogando durante a contagem.";
    }
    Object.assign(jogo, {
        fim: false,
        motivoFim: "",
        mortas: {},
        acordo: { [PRETO]: false, [BRANCO]: false },
        passesSeguidos: 0,
        ultimoPasse: VAZIO
    });
    return "";
}

// ---------------------------------------------------------------------
// Ajudantes de texto e dados do tabuleiro
// Não desenham nada: só devolvem textos e listas que a tela, o .sgf e
// os testes usam. Ficam aqui para os testes poderem usá-los sem a tela.
// ---------------------------------------------------------------------

// Mostra pontos com vírgula, do jeito brasileiro (7.5 vira "7,5").
function formatarPontos(numero) {
    return String(numero).replace(".", ",");
}

// Devolve o nome da cor para mostrar em textos.
function nomeDaCor(cor) {
    return cor === PRETO ? "Preto" : "Branco";
}

// Devolve a lista de pontos de estrela (os pontinhos de referência)
// para cada tamanho de tabuleiro.
function pontosDeEstrela(tamanho) {
    switch (tamanho) {
        case 9:
            return [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];
        case 13:
            return [[3, 3], [3, 9], [6, 6], [9, 3], [9, 9]];
        case 19:
            return [
                [3, 3], [3, 9], [3, 15],
                [9, 3], [9, 9], [9, 15],
                [15, 3], [15, 9], [15, 15]
            ];
        default:
            return [];
    }
}
