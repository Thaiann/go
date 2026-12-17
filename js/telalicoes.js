// =====================================================================
// telalicoes.js - A TELA das lições e da partida contra o Mestre.
// 1. Lista de lições (com o progresso salvo) e a partida contra o
//    Mestre, liberada quando todas as lições estão feitas.
// 2. Modo lição: o tabuleiro da partida mostra a posição do exercício,
//    a barra da lição fica embaixo dele e o Mestre fala no canto.
// 3. Partida contra o Mestre: o jogador é o Preto; o Mestre joga de
//    Branco sozinho e comenta os lances perigosos.
// Os dados das lições ficam em js/licoes.js e a lógica em
// js/tutorial.js. Usa tela.js, dica.js (Mestre do canto) e sons.js.
// =====================================================================

// Gaveta do localStorage com as lições já feitas (lista de ids).
const CHAVE_LICOES = "jogoDeGo.licoesFeitas";

// Lição aberta agora: { numero, exercicio, estado } (estado vem de
// iniciarExercicio, em tutorial.js), ou null fora das lições.
let licao = null;

// Partida contra o Mestre: { cor, nivel } (a cor do Mestre), ou null
// numa partida entre dois jogadores.
let partidaDoMestre = null;

// A partida que estava aberta antes de entrar nas lições, para voltar a
// ela depois (as lições usam o mesmo tabuleiro).
let jogoForaDasLicoes = null;

// Relógio do lance do Mestre (ele "pensa" um pouquinho antes de jogar).
let relogioDoMestre = null;
const TEMPO_DO_MESTRE = 700;

// ---------------------------------------------------------------------
// Progresso
// ---------------------------------------------------------------------

function lerLicoesFeitas() {
    try {
        const lista = JSON.parse(localStorage.getItem(CHAVE_LICOES) ?? "[]");
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

function salvarLicoesFeitas(lista) {
    try {
        localStorage.setItem(CHAVE_LICOES, JSON.stringify(lista));
    } catch {
        // Sem localStorage: o progresso vale só até fechar a página.
    }
}

function marcarLicaoFeita(id) {
    const feitas = lerLicoesFeitas();
    if (!feitas.includes(id)) {
        salvarLicoesFeitas([...feitas, id]);
    }
}

// ---------------------------------------------------------------------
// 1. Tela com a lista de lições
// ---------------------------------------------------------------------

// Mostra a lista. Se uma lição estava aberta, sai dela e devolve a
// partida que estava aberta antes.
function abrirTelaLicoes() {
    sairDoModoLicao();
    elemento("telaNovoJogo").hidden = true;
    elemento("areaJogo").hidden = true;
    elemento("telaLicoes").hidden = false;
    montarListaDeLicoes();
}

// Volta da lista para a tela inicial.
function voltarDasLicoes() {
    elemento("telaLicoes").hidden = true;
    mostrarTelaNovoJogo();
}

function montarListaDeLicoes() {
    const feitas = lerLicoesFeitas();
    const lista = elemento("listaLicoes");
    lista.replaceChildren(...LICOES.map(({ id, titulo, resumo }, numero) => {
        const item = document.createElement("li");
        const feita = feitas.includes(id);
        item.innerHTML = `
            <button type="button" class="${feita ? "" : "botaoDourado"}">${numero + 1}. ${titulo}</button>
            <span class="resumoLicao">${resumo}</span>
            <span class="marcaLicao">${feita ? "✓ Concluída" : ""}</span>`;
        item.querySelector("button").addEventListener("click", () => comecarLicao(numero));
        return item;
    }));

    // A partida contra o Mestre só é liberada com todas as lições feitas.
    const liberada = todasAsLicoesFeitas(feitas);
    elemento("textoPartidaMestre").textContent = liberada
        ? "Aplique o que aprendeu numa partida no 9x9. Você joga de Preto."
        : `${PARTIDA_DO_MESTRE.trancada} Concluídas: ${LICOES.filter(({ id }) => feitas.includes(id)).length} de ${LICOES.length}.`;
    for (const botao of elemento("caixaPartidaMestre").querySelectorAll("button[data-nivel]")) {
        botao.disabled = !liberada;
    }
    elemento("botaoApagarProgresso").hidden = feitas.length === 0;
}

// Botão "Apagar o progresso": pede confirmação antes.
function aoApagarProgresso() {
    pedirConfirmacao("Apagar o progresso das lições? As marcas de lição feita somem e a partida contra o Mestre fica trancada de novo.", () => {
        salvarLicoesFeitas([]);
        montarListaDeLicoes();
    });
}

// ---------------------------------------------------------------------
// 2. Modo lição
// ---------------------------------------------------------------------

// Liga ou desliga o modo lição: os botões da partida dão lugar à barra
// da lição.
function mostrarControlesDaLicao(naLicao) {
    elemento("botoes").hidden = naLicao;
    elemento("botoesExtras").hidden = naLicao;
    elemento("barraLicao").hidden = !naLicao;
}

// Começa a lição número "numero" (a partir de 0), no exercício indicado.
function comecarLicao(numero, exercicio = 0) {
    if (licao === null) {
        jogoForaDasLicoes = jogo;
    }
    clearTimeout(relogioDoMestre);
    licao = { numero, exercicio, estado: iniciarExercicio(LICOES[numero].exercicios[exercicio]) };
    jogo = licao.estado.jogo;
    elemento("telaLicoes").hidden = true;
    mostrarControlesDaLicao(true);
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
    ouvirOMestre();
}

// Sai do modo lição (se estiver nele) e devolve a partida de antes.
function sairDoModoLicao() {
    if (licao === null) {
        return;
    }
    licao = null;
    jogo = jogoForaDasLicoes;
    jogoForaDasLicoes = null;
    mostrarControlesDaLicao(false);
    mostrarMensagem("");
    esconderMestreDoCanto();
}

// O Mestre fala (de novo, se pedir) a explicação do passo em que o
// jogador está: no 1º passo, as falas do exercício; nos outros, as do
// passo (ou as do exercício, se o passo não tiver); com o exercício
// concluído, o que ele disse no fim.
function ouvirOMestre() {
    const { estado, falasDoFim } = licao;
    const passo = passoAtual(estado);
    const falas = estado.concluido
        ? falasDoFim
        : estado.passo > 0 && passo.falas ? passo.falas : estado.exercicio.falas;
    abrirMestreDoCanto(falas ?? estado.exercicio.falas, "licao");
}

// Faz uma ação na lição, toca o som e mostra o que o Mestre disse.
function agirETocar(acao) {
    if (licao.estado.concluido) {
        return;
    }
    const antes = resumoParaSom(jogo);
    const { certo, falas, motivo } = agirNaLicao(licao.estado, acao);
    // Erro ou jogada recusada pelas regras: som de proibida. Senão, o som
    // do que aconteceu no tabuleiro (pedra, captura, passe, marcar...).
    tocarSom(certo === false || motivo !== "" ? "proibida" : somDaAcao(antes, resumoParaSom(jogo), ""));
    mostrarMensagem(motivo);

    const falasDoMestre = [...falas];
    if (licao.estado.concluido) {
        falasDoMestre.push(...falasDoFimDoExercicio());
    }
    if (falasDoMestre.length > 0) {
        abrirMestreDoCanto(falasDoMestre, "licao");
        // Com o exercício concluído, "Ouvir o Mestre de novo" repete isto
        // (o elogio, a explicação da conta, o fim da lição).
        if (licao.estado.concluido) {
            licao.falasDoFim = falasDoMestre;
        }
    }
    atualizarTudo();
}

// Exercício concluído: se era o último da lição, ela fica marcada como
// feita (e, se era a última que faltava, a partida contra o Mestre é
// liberada).
function falasDoFimDoExercicio() {
    const { numero, exercicio } = licao;
    const dados = LICOES[numero];
    if (exercicio < dados.exercicios.length - 1) {
        return [{ texto: "Clique em Próximo exercício para continuar.", pose: "apontando" }];
    }
    const jaEstavamTodas = todasAsLicoesFeitas(lerLicoesFeitas());
    marcarLicaoFeita(dados.id);
    tocarSom("vitoria");
    if (!jaEstavamTodas && todasAsLicoesFeitas(lerLicoesFeitas())) {
        return [{ texto: "Gōngxǐ, parabéns! Você completou todas as lições. A partida contra o Mestre está liberada na lista de lições.", expressao: "feliz" }];
    }
    return [{ texto: `Lição "${dados.titulo}" completa! Muito bem.`, expressao: "feliz" }];
}

// Clique no tabuleiro durante a lição (chamado por tela.js).
function aoClicarNaLicao(linha, coluna) {
    agirETocar({ tipo: "ponto", linha, coluna });
}

// Botão "Próximo exercício" (ou "Próxima lição", no último).
function aoProximoNaLicao() {
    const { numero, exercicio } = licao;
    if (exercicio < LICOES[numero].exercicios.length - 1) {
        comecarLicao(numero, exercicio + 1);
    } else {
        comecarLicao(numero + 1);
    }
}

// O que o Mestre marca no tabuleiro durante a lição (chamado por
// marcasDoMestre, em dica.js): o ponto do exercício e as liberdades.
function marcasDaLicao() {
    const { exercicio, jogo: jogoDaLicao, concluido } = licao.estado;
    const ponto = !concluido && exercicio.marcar ? exercicio.marcar : null;
    const [l, c] = exercicio.liberdades ?? [];
    const temPedra = exercicio.liberdades && jogoDaLicao.tabuleiro[l][c] !== VAZIO;
    return {
        regiao: null,
        ponto,
        cor: VAZIO,
        liberdades: temPedra ? grupoDe(jogoDaLicao, l, c).liberdades : []
    };
}

// Atualiza os textos e botões da lição (chamado por tela.js a cada
// mudança).
function mostrarBarraLicao() {
    const { numero, exercicio, estado } = licao;
    const dados = LICOES[numero];
    const passo = passoAtual(estado);
    elemento("vez").textContent = `Lição ${numero + 1}: ${dados.titulo}`;
    elemento("resultado").textContent = estado.concluido
        ? "Exercício concluído!"
        : `Exercício ${exercicio + 1} de ${dados.exercicios.length}: ${passo.objetivo}`;

    // Respostas da pergunta do placar.
    const opcoes = elemento("opcoesLicao");
    if (!estado.concluido && passo.meta.tipo === "placar") {
        if (opcoes.childElementCount === 0) {
            opcoes.replaceChildren(...opcoesDoPlacar(estado.jogo).map(({ texto }, indice) => {
                const botao = document.createElement("button");
                botao.type = "button";
                botao.textContent = texto;
                botao.addEventListener("click", () => agirETocar({ tipo: "resposta", indice }));
                return botao;
            }));
        }
    } else {
        opcoes.replaceChildren();
    }

    elemento("botaoLicaoPassar").disabled = estado.concluido || estado.jogo.fim;
    const ultimoExercicio = exercicio === dados.exercicios.length - 1;
    // Depois do último exercício da última lição, só sobra "Voltar às lições".
    const proximo = elemento("botaoLicaoProximo");
    proximo.hidden = !estado.concluido || (ultimoExercicio && numero === LICOES.length - 1);
    proximo.textContent = ultimoExercicio ? "Próxima lição" : "Próximo exercício";
}

// ---------------------------------------------------------------------
// 3. Partida contra o Mestre
// ---------------------------------------------------------------------

// Começa a partida (botões "Aprendiz" e "Mestre" da lista de lições).
function comecarPartidaDoMestre(nivel) {
    sairDoModoLicao();
    clearTimeout(relogioDoMestre);
    relogioDoMestre = null;
    jogo = criarJogo(9);
    partidaDoMestre = { cor: BRANCO, nivel };
    elemento("telaLicoes").hidden = true;
    mostrarMensagem("");
    mostrarPartida();
    tocarSom("inicio");
    abrirMestreDoCanto(PARTIDA_DO_MESTRE.inicio, "partida");
}

// Clique do jogador na partida contra o Mestre (chamado por tela.js).
// Depois do lance, o Mestre comenta se viu algum perigo.
function jogarContraOMestre(linha, coluna) {
    if (jogo.vez === partidaDoMestre.cor || jogo.fim) {
        return; // vez do Mestre
    }
    const antes = { ...jogo, tabuleiro: copiarTabuleiro(jogo.tabuleiro), capturas: { ...jogo.capturas } };
    const motivo = comSom(() => jogar(jogo, linha, coluna));
    mostrarMensagem(motivo);
    if (motivo === "") {
        const comentario = comentarioNaPartida(antes, jogo, jogo.lances.at(-1));
        if (comentario !== null) {
            abrirMestreDoCanto([comentario], "partida");
        }
    }
    atualizarTudo();
}

// Chamado por tela.js a cada mudança na partida contra o Mestre: se é a
// vez dele, ele joga daqui a pouco.
function acompanharPartidaDoMestre() {
    if (jogo.fim || jogo.vez !== partidaDoMestre.cor || relogioDoMestre !== null) {
        return;
    }
    const jogoDaVez = jogo;
    relogioDoMestre = setTimeout(() => {
        relogioDoMestre = null;
        // Algo mudou enquanto ele pensava (saiu da partida, desfez, abriu
        // a revisão...): não joga.
        const naPartida = !elemento("areaJogo").hidden && revisao === null && licao === null;
        if (jogo !== jogoDaVez || partidaDoMestre === null || !naPartida || jogo.fim || jogo.vez !== partidaDoMestre.cor) {
            return;
        }
        fazerLanceDoMestre();
    }, TEMPO_DO_MESTRE);
}

// O Mestre joga (ou passa, se não vê mais nada a ganhar).
function fazerLanceDoMestre() {
    const ponto = escolherLanceDoMestre(jogo, partidaDoMestre.nivel);
    if (ponto === null) {
        comSom(() => passar(jogo));
        mostrarMensagem("O Mestre passou a vez.", "info");
        abrirMestreDoCanto([{ texto: PARTIDA_DO_MESTRE.passe, pose: "explicando" }], "partida");
    } else {
        comSom(() => jogar(jogo, ...ponto));
        mostrarMensagem("");
    }
    atualizarTudo();
}

// ---------------------------------------------------------------------
// Ligações dos botões
// ---------------------------------------------------------------------

window.addEventListener("load", () => {
    elemento("botaoLicoes").addEventListener("click", abrirTelaLicoes);
    elemento("botaoVoltarLicoes").addEventListener("click", voltarDasLicoes);
    elemento("botaoApagarProgresso").addEventListener("click", aoApagarProgresso);
    for (const botao of elemento("caixaPartidaMestre").querySelectorAll("button[data-nivel]")) {
        botao.addEventListener("click", () => comecarPartidaDoMestre(botao.dataset.nivel));
    }

    elemento("botaoLicaoPassar").addEventListener("click", () => agirETocar({ tipo: "passe" }));
    elemento("botaoLicaoOuvir").addEventListener("click", ouvirOMestre);
    elemento("botaoLicaoRecomecar").addEventListener("click", () => comecarLicao(licao.numero, licao.exercicio));
    elemento("botaoLicaoProximo").addEventListener("click", aoProximoNaLicao);
    elemento("botaoLicaoSair").addEventListener("click", abrirTelaLicoes);
});
