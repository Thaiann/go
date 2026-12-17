// =====================================================================
// dica.js - O Mestre no canto da partida.
// 1. Botão "Dica": o 1º clique mostra a região (cantoneiras douradas no
//    tabuleiro) e o Mestre explica o que está acontecendo ali; o 2º
//    mostra o ponto exato e o porquê. A dica vale só para a posição em
//    que foi pedida: qualquer lance, passe ou desfazer apaga.
// 2. Comentários na revisão de lances: o Mestre comenta o lance mostrado
//    (captura, ko, atari, auto-atari, captura perdida...). Um botão liga
//    e desliga, e a escolha fica salva.
// A lógica (o que dá para provar) fica em js/analise.js; o desenho das
// marcas no tabuleiro fica em js/tela.js (desenharMarcasDoMestre).
// Precisa de regras.js, analise.js, tela.js, revisao.js e mestre.js.
// =====================================================================

// Gaveta do localStorage com a escolha dos comentários na revisão.
const CHAVE_COMENTARIOS = "jogoDeGo.comentariosDoMestre";

// Dica pedida: null, ou { dica, nivel, chave }. "nivel" é 1 (região) ou
// 2 (ponto); "chave" identifica a posição em que a dica foi pedida.
let dicaAtual = null;

// Ponto marcado pelo comentário da revisão ([linha, coluna]) ou null.
let pontoDoComentario = null;

// Comentários da revisão ligados? Começam ligados.
let comentariosLigados = lerComentariosLigados();

// O Mestre e o balão do canto (criados quando a página carrega), e quem
// abriu o balão agora: "dica" ou "revisao".
let mestreDoCanto = null;
let balaoDoCanto = null;
let assuntoDoCanto = "";

function lerComentariosLigados() {
    try {
        return localStorage.getItem(CHAVE_COMENTARIOS) !== "desligados";
    } catch {
        return true;
    }
}

function salvarComentariosLigados() {
    try {
        localStorage.setItem(CHAVE_COMENTARIOS, comentariosLigados ? "ligados" : "desligados");
    } catch {
        // Sem localStorage: a escolha vale só até fechar a página.
    }
}

// Identifica uma posição: o tabuleiro, de quem é a vez e quantos lances
// já foram feitos (assim desfazer e refazer o mesmo lance também conta
// como mudança).
const chaveDaPosicao = jogo => `${tabuleiroEmTexto(jogo.tabuleiro)}|${jogo.vez}|${jogo.lances.length}`;

// A dica pedida ainda vale para a posição de agora?
const dicaValida = () => dicaAtual !== null && revisao === null && dicaAtual.chave === chaveDaPosicao(jogo);

// O que desenhar no tabuleiro: { regiao, ponto, cor } (cada um pode ser
// null). Usado por desenharMarcasDoMestre, em tela.js.
function marcasDoMestre() {
    if (licao !== null) {
        return marcasDaLicao(); // js/telalicoes.js
    }
    if (revisao !== null) {
        return { regiao: null, ponto: comentariosLigados ? pontoDoComentario : null, cor: VAZIO };
    }
    if (!dicaValida()) {
        return { regiao: null, ponto: null, cor: VAZIO };
    }
    const { dica, nivel } = dicaAtual;
    return { regiao: dica.regiao, ponto: nivel === 2 ? dica.ponto : null, cor: jogo.vez };
}

// Mostra o Mestre no canto falando as falas indicadas.
function abrirMestreDoCanto(falas, assunto) {
    assuntoDoCanto = assunto;
    elemento("mestreCanto").hidden = false;
    mestreDoCanto.continuar();
    balaoDoCanto.abrir(falas);
}

// Fecha o balão (se estiver aberto) e esconde o Mestre do canto.
function esconderMestreDoCanto() {
    if (balaoDoCanto?.aberto) {
        balaoDoCanto.pular(); // aoTerminar esconde o Mestre
    }
}

// ---------------------------------------------------------------------
// Dica
// ---------------------------------------------------------------------

// Botão "Dica" / "Mostrar o ponto".
function aoPedirDica() {
    if (jogo.fim || revisao !== null) {
        return;
    }
    if (!dicaValida()) {
        dicaAtual = { dica: dicaPara(jogo), nivel: 0, chave: chaveDaPosicao(jogo) };
    }
    const { dica } = dicaAtual;
    // Sem região (nada urgente), a dica já vai direto para a fala final.
    dicaAtual.nivel = dicaAtual.nivel === 0 && dica.falaRegiao !== null ? 1 : 2;
    abrirMestreDoCanto([dicaAtual.nivel === 1 ? dica.falaRegiao : dica.falaPonto], "dica");
    desenhar();
    atualizarBotaoDica();
}

// Atualiza o botão da dica. Chamado por tela.js a cada mudança na
// partida: se a posição mudou, a dica antiga é apagada (e o Mestre, se
// estava falando dela, se cala).
function atualizarBotaoDica() {
    const botao = elemento("botaoDica");
    if (dicaAtual !== null && !dicaValida()) {
        dicaAtual = null;
        if (assuntoDoCanto === "dica") {
            esconderMestreDoCanto();
        }
    }
    botao.disabled = jogo.fim;
    botao.textContent = dicaValida() && dicaAtual.nivel === 1 ? "Mostrar o ponto" : "Dica";
    darParabens();
}

// Partida para a qual o Mestre já deu os parabéns (para não repetir a
// cada redesenho).
let partidaComParabens = null;

// Quando a partida acaba de vez (contagem aceita ou desistência), o
// Mestre aparece para dar os parabéns a quem venceu.
function darParabens() {
    const acabou = jogo.contagemConfirmada || jogo.motivoFim === "desistencia";
    if (!acabou || partidaComParabens === jogo || !mestreDoCanto) {
        return;
    }
    partidaComParabens = jogo;
    // Contra o Mestre, ele fala da vitória ou da derrota do jogador.
    if (partidaDoMestre !== null) {
        const { vitoria, derrota } = PARTIDA_DO_MESTRE;
        abrirMestreDoCanto(jogo.vencedor === partidaDoMestre.cor ? derrota : vitoria, "parabens");
        return;
    }
    // Com os nomes digitados na escolha dos jogadores (js/jogadores.js).
    const vencedor = nomeDoJogador(jogadores, jogo.vencedor);
    const perdedor = jogadores[outraCor(jogo.vencedor)].nome || `O ${nomeDaCor(outraCor(jogo.vencedor))}`;
    const comoFoi = jogo.motivoFim === "desistencia"
        ? `${perdedor} desistiu. Saber a hora de desistir também faz parte do Go.`
        : `Venceu por ${formatarPontos(jogo.resultado.diferenca)} pontos.`;
    abrirMestreDoCanto([
        { texto: `Gōngxǐ huòshèng, ${vencedor}! Parabéns pela vitória! ${comoFoi}`, pose: "explicando", expressao: "feliz" },
        { texto: "Quer entender a partida? Clique em Revisar lances e eu comento cada jogada.", pose: "apontando" }
    ], "parabens");
}

// ---------------------------------------------------------------------
// Comentários na revisão
// ---------------------------------------------------------------------

// Comenta o lance mostrado agora na revisão (chamado por revisao.js a
// cada mudança de lance, antes de redesenhar).
function comentarNaRevisao() {
    pontoDoComentario = null;
    const n = revisao.posicao;
    const comentarios = comentariosLigados && n > 0
        ? comentarLance(refazerLances(revisao.tamanho, revisao.lances, n - 1).jogo, jogo, revisao.lances[n - 1])
        : [];
    if (comentarios.length === 0) {
        // Nada a dizer: o Mestre se cala (e uma dica aberta antes de
        // entrar na revisão também some).
        esconderMestreDoCanto();
        return;
    }
    pontoDoComentario = comentarios.find(comentario => comentario.ponto)?.ponto ?? null;
    abrirMestreDoCanto(comentarios, "revisao");
}

// Mostra no botão se os comentários estão ligados.
function atualizarBotaoComentarios() {
    elemento("botaoComentarios").textContent = `Comentários do Mestre: ${comentariosLigados ? "ligados" : "desligados"}`;
}

// Botão que liga e desliga os comentários.
function aoTrocarComentarios() {
    comentariosLigados = !comentariosLigados;
    salvarComentariosLigados();
    atualizarBotaoComentarios();
    if (revisao !== null) {
        comentarNaRevisao();
        desenhar();
    }
}

window.addEventListener("load", () => {
    const cena = elemento("mestreCanto");
    mestreDoCanto = new Mestre(elemento("mestreCantoDesenho"), { escala: 2 });
    mestreDoCanto.parar(); // só se mexe quando aparece
    balaoDoCanto = new BalaoDeFala(elemento("balaoCanto"), {
        mestre: mestreDoCanto,
        aoTerminar: () => {
            cena.hidden = true;
            assuntoDoCanto = "";
            mestreDoCanto.parar();
        }
    });

    elemento("botaoDica").addEventListener("click", aoPedirDica);
    elemento("botaoComentarios").addEventListener("click", aoTrocarComentarios);
    atualizarBotaoComentarios();

    // Saindo da partida (tela "Novo jogo"), a dica e o Mestre do canto somem.
    new MutationObserver(() => {
        if (elemento("areaJogo").hidden) {
            dicaAtual = null;
            esconderMestreDoCanto();
        }
    }).observe(elemento("areaJogo"), { attributes: true, attributeFilter: ["hidden"] });
});
