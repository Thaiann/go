// =====================================================================
// boasvindas.js - O Mestre na tela inicial ("Novo jogo").
// Na primeira visita, ele abre a conversa de boas-vindas sozinho. Depois
// disso fica só o Mestre com o botão "Falar com o Mestre", para ouvir de
// novo quando quiser. Usa js/mestre.js (Mestre e BalaoDeFala).
// =====================================================================

// Gaveta do localStorage que lembra se as boas-vindas já foram vistas.
const CHAVE_BOAS_VINDAS = "jogoDeGo.boasVindasVistas";

// Falas da conversa. Cada fala diz também como o Mestre fica nela.
// Se há uma partida salva, o Mestre lembra dela antes de convidar.
function falasDeBoasVindas() {
    const temPartidaSalva = !document.getElementById("avisoPartidaSalva").hidden;
    return [
        { texto: "Nǐ hǎo! Seja bem-vindo. Eu sou o Mestre, o Shīfu, e vou acompanhar você no caminho do Go.", expressao: "feliz" },
        { texto: "O Go, o wéiqí, tem poucas regras: cada jogador coloca uma pedra por vez e tenta cercar mais área do tabuleiro.", pose: "explicando" },
        { texto: "Se for sua primeira vez, comece pelas \"Lições do Mestre\": eu ensino as regras no tabuleiro, passo a passo. Ficou com dúvida? É só abrir as \"Regras do Go\".", pose: "apontando" },
        { texto: "Para jogar entre dois jogadores, comece pelo tabuleiro 9x9. É pequeno e a partida é rápida.", pose: "explicando" },
        ...(temPartidaSalva
            ? [{ texto: "Vejo que ficou uma partida guardada. Se quiser, dá para continuar de onde parou.", pose: "apontando" }]
            : []),
        { texto: "Vamos para a partida? Escolha o tamanho do tabuleiro aqui embaixo. Zhù nǐ hǎoyùn, boa sorte!", expressao: "feliz" }
    ];
}

// As boas-vindas já foram vistas (ou puladas) alguma vez?
function boasVindasJaVistas() {
    try {
        return localStorage.getItem(CHAVE_BOAS_VINDAS) === "sim";
    } catch {
        return false;
    }
}

function marcarBoasVindasVistas() {
    try {
        localStorage.setItem(CHAVE_BOAS_VINDAS, "sim");
    } catch {
        // Sem localStorage: as boas-vindas voltam na próxima visita.
    }
}

window.addEventListener("load", () => {
    const tela = document.getElementById("telaNovoJogo");
    const botaoFalar = document.getElementById("botaoFalarMestre");
    const mestre = new Mestre(document.getElementById("mestreInicio"), { escala: 3, expressao: "feliz" });
    const balao = new BalaoDeFala(document.getElementById("balaoInicio"), {
        mestre,
        aoTerminar: () => {
            marcarBoasVindasVistas();
            mestre.mudar({ pose: "maos", expressao: "feliz" });
            botaoFalar.hidden = false;
        }
    });

    const abrirConversa = () => {
        botaoFalar.hidden = true;
        balao.abrir(falasDeBoasVindas());
    };
    botaoFalar.addEventListener("click", abrirConversa);

    if (boasVindasJaVistas()) {
        botaoFalar.hidden = false;
    } else {
        // Espera a tela de abertura (js/abertura.js) fechar: assim a
        // conversa começa com o som já liberado pelo clique do jogador.
        aberturaFechada.then(abrirConversa);
    }

    // Quando a tela inicial some (começou ou voltou a partida), o Mestre
    // para de se mexer e a conversa aberta é encerrada; quando ela volta,
    // ele volta a se mexer.
    new MutationObserver(() => {
        if (tela.hidden) {
            if (balao.aberto) {
                balao.pular();
            }
            mestre.parar();
        } else {
            mestre.continuar();
        }
    }).observe(tela, { attributes: true, attributeFilter: ["hidden"] });
});
