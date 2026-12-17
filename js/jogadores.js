// =====================================================================
// jogadores.js - A tela dos personagens (etapa 14).
// 1. Escolha "Quem vai jogar?": depois do tamanho do tabuleiro, cada
//    jogador digita o nome e escolhe um dos 4 personagens. A escolha
//    fica guardada no localStorage para as próximas partidas.
// 2. Na partida entre dois jogadores, os dois personagens ficam ao lado
//    do tabuleiro: o da vez fica em destaque. Eles comemoram capturas,
//    levam susto quando perdem pedras e reagem à vitória e à derrota.
// Desenhos e lógica pura em js/personagens.js. Precisa de regras.js,
// tela.js (elemento, comecarPartida, mostrarTelaNovoJogo) e, para saber
// o modo da tela, das globais revisao, licao e partidaDoMestre.
// =====================================================================

// Gaveta do localStorage com a escolha dos jogadores.
const CHAVE_JOGADORES = "jogoDeGo.jogadores";

// Escolha atual: { [PRETO]: { personagem, nome }, [BRANCO]: { ... } }.
let jogadores = lerJogadores(lerTextoGuardado(CHAVE_JOGADORES));

// Tamanho escolhido na tela "Novo jogo", esperando a escolha dos jogadores.
let tamanhoEscolhido = 9;

// Personagens animados: os 4 de cada cor na tela de escolha
// (cor → Map de id → Personagem) e os 2 da partida (cor → Personagem).
const opcoesNaEscolha = { [PRETO]: new Map(), [BRANCO]: new Map() };
const personagensNaPartida = {};

// Escala dos desenhos (pixels da página por pixel de arte).
const ESCALA_NA_ESCOLHA = 2;
const ESCALA_NA_PARTIDA = 2;

function lerTextoGuardado(chave) {
    try {
        return localStorage.getItem(chave);
    } catch {
        return null;
    }
}

function guardarJogadores() {
    try {
        localStorage.setItem(CHAVE_JOGADORES, JSON.stringify(jogadores));
    } catch {
        // Sem localStorage: a escolha vale só até fechar a página.
    }
}

// Jogadores que valem para os textos da partida atual. Contra o Mestre,
// ninguém tem nome nem personagem: os textos usam as cores.
const jogadoresDaPartida = () => partidaDoMestre === null ? jogadores : null;

// ---------------------------------------------------------------------
// 1. Tela de escolha
// ---------------------------------------------------------------------

// Mostra a tela de escolha depois do clique num tamanho de tabuleiro.
function escolherJogadores(tamanho) {
    tamanhoEscolhido = tamanho;
    elemento("telaNovoJogo").hidden = true;
    elemento("telaJogadores").hidden = false;
    elemento("textoTamanhoEscolhido").textContent = `Tabuleiro ${tamanho}x${tamanho}. Cada jogador digita o nome e escolhe um personagem.`;
    for (const cor of [PRETO, BRANCO]) {
        campoDoNome(cor).value = jogadores[cor].nome;
    }
    atualizarEscolha();
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.continuar());
    }
    campoDoNome(PRETO).focus();
}

// Esconde a tela de escolha e para as animações dela.
function fecharEscolha() {
    elemento("telaJogadores").hidden = true;
    for (const opcoes of Object.values(opcoesNaEscolha)) {
        opcoes.forEach(personagem => personagem.parar());
    }
}

const campoDoNome = cor => elemento(cor === PRETO ? "nomePreto" : "nomeBranco");
const cartaoDaEscolha = cor => document.querySelector(`#telaJogadores .cartaoEscolha[data-cor="${cor}"]`);

// Marca o personagem escolhido de cada cor e desliga, em cada cor, o
// personagem que o outro jogador já pegou.
function atualizarEscolha() {
    for (const cor of [PRETO, BRANCO]) {
        const escolhido = jogadores[cor].personagem;
        const doOutro = jogadores[outraCor(cor)].personagem;
        for (const botao of cartaoDaEscolha(cor).querySelectorAll(".opcaoPersonagem")) {
            const { personagem } = botao.dataset;
            botao.setAttribute("aria-pressed", String(personagem === escolhido));
            botao.disabled = personagem === doOutro;
            botao.title = personagem === doOutro ? "Já escolhido pelo outro jogador" : PERSONAGENS[personagem].descricao;
        }
        const { nome, descricao } = PERSONAGENS[escolhido];
        cartaoDaEscolha(cor).querySelector(".personagemEscolhido").textContent = `${nome}: ${descricao.toLowerCase()}`;
    }
}

// Clique num personagem: ele fica com essa cor e dá um pulinho.
function aoEscolherPersonagem(cor, id) {
    jogadores[cor].personagem = id;
    guardarJogadores();
    atualizarEscolha();
    opcoesNaEscolha[cor].get(id)?.reagir("escolhido");
}

function aoComecarPartida() {
    for (const cor of [PRETO, BRANCO]) {
        jogadores[cor].nome = limparNome(campoDoNome(cor).value);
    }
    guardarJogadores();
    fecharEscolha();
    comecarPartida(tamanhoEscolhido); // js/tela.js
}

// Monta os botões dos personagens de cada cor e liga os eventos.
function prepararEscolha() {
    for (const cor of [PRETO, BRANCO]) {
        const lista = cartaoDaEscolha(cor).querySelector(".opcoesPersonagem");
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
                aoComecarPartida();
            }
        });
    }
    elemento("botaoComecarPartida").addEventListener("click", aoComecarPartida);
    elemento("botaoVoltarJogadores").addEventListener("click", () => {
        fecharEscolha();
        mostrarTelaNovoJogo();
    });
}

// ---------------------------------------------------------------------
// 2. Personagens ao lado do tabuleiro
// ---------------------------------------------------------------------

const cartaoNaPartida = cor => document.querySelector(`#jogadoresPartida .cartaoJogador[data-cor="${cor}"]`);

// Só aparecem na partida entre dois jogadores (nem na revisão, nem nas
// lições, nem contra o Mestre).
const personagensVisiveis = () => jogo !== null && revisao === null && licao === null && partidaDoMestre === null;

// Atualiza os personagens da partida (chamado a cada mudança, por
// atualizarTextos em js/tela.js).
function atualizarJogadoresNaPartida() {
    const painel = elemento("jogadoresPartida");
    const visivel = personagensVisiveis();
    painel.hidden = !visivel;
    if (!visivel) {
        Object.values(personagensNaPartida).forEach(personagem => personagem.parar());
        return;
    }
    const resumo = resumoParaPersonagens(jogo);
    for (const cor of [PRETO, BRANCO]) {
        const cartao = cartaoNaPartida(cor);
        const { personagem: id, nome } = jogadores[cor];
        const expressao = expressaoDoJogador(resumo, cor);
        // O da vez fica pensando, com o balão de reticências em cima.
        personagensNaPartida[cor] ??= new Personagem(cartao.querySelector(".desenhoJogador"), id, {
            escala: ESCALA_NA_PARTIDA,
            expressao,
            bolha: cartao.querySelector(".bolhaPensamento")
        });
        personagensNaPartida[cor].mudar({ id, expressao });
        personagensNaPartida[cor].continuar();
        cartao.querySelector(".nomeNoCartao").textContent = nome || PERSONAGENS[id].nome;
        cartao.classList.toggle("daVez", !jogo.fim && jogo.vez === cor);
        cartao.classList.toggle("venceu", resumo.acabou && resumo.vencedor === cor);
    }
}

// Reações a uma ação da partida (chamado por comSom, em js/tela.js).
function reagirPersonagens(antes, depois) {
    if (!personagensVisiveis()) {
        return;
    }
    const reacoes = reacoesDoLance(antes, depois);
    for (const cor of [PRETO, BRANCO]) {
        if (reacoes[cor]) {
            personagensNaPartida[cor]?.reagir(reacoes[cor]);
        }
    }
}

window.addEventListener("load", prepararEscolha);
