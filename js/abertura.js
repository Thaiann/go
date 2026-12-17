// =====================================================================
// abertura.js - Tela de abertura do jogo, como nos jogos antigos: o
// título sobre a paisagem e "Clique ou toque para começar". Esse primeiro
// clique é o gesto que o navegador exige para liberar o som: a música de
// fundo (js/musica.js) começa nele, e só depois o Mestre dá as
// boas-vindas (js/boasvindas.js espera a promessa aberturaFechada).
// Aparece uma vez por visita (sessionStorage): voltar das regras para a
// tela inicial não mostra a abertura de novo.
// =====================================================================

// Gaveta do sessionStorage: "sim" quando a abertura já foi vista nesta visita.
const CHAVE_ABERTURA = "jogoDeGo.aberturaVista";

// Promessa que se cumpre quando a abertura fecha (ou logo, se ela não
// for mostrada). Quem precisa esperar o jogador entrar usa .then().
const aberturaFechada = new Promise(resolver => {
    window.addEventListener("load", () => {
        const tela = document.getElementById("telaAbertura");
        let jaVista = false;
        try {
            jaVista = sessionStorage.getItem(CHAVE_ABERTURA) === "sim";
        } catch {
            // Sem sessionStorage: mostra a abertura toda vez.
        }
        if (!tela || jaVista) {
            resolver();
            return;
        }
        tela.hidden = false;
        document.body.classList.add("comAbertura");
        tela.focus();

        const fechar = () => {
            removeEventListener("keydown", aoTeclar, true);
            try {
                sessionStorage.setItem(CHAVE_ABERTURA, "sim");
            } catch {
                // Sem sessionStorage: nada a guardar.
            }
            tocarSom("inicio");
            // A tela some com um esmaecer curto e depois sai de vez.
            tela.classList.add("saindo");
            document.body.classList.remove("comAbertura");
            setTimeout(() => {
                tela.hidden = true;
                resolver();
            }, 450);
        };
        // Qualquer tecla serve (menos as de modificar, como Shift e Ctrl,
        // e Tab, que só passeia pelos botões).
        const aoTeclar = evento => {
            if (["Shift", "Control", "Alt", "Meta", "Tab"].includes(evento.key)) {
                return;
            }
            evento.preventDefault();
            fechar();
        };
        tela.addEventListener("click", fechar, { once: true });
        addEventListener("keydown", aoTeclar, true);
    });
});
