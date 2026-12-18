// @ts-check
// =====================================================================
// abertura.js - Tela de abertura do jogo, como nos jogos antigos: o
// título sobre a paisagem e "Clique ou toque para começar". Esse primeiro
// clique é o gesto que o navegador exige para liberar o som: a música de
// fundo (js/musica.js) começa nele, e só depois o Mestre dá as
// boas-vindas (js/boasvindas.js espera a promessa aberturaFechada).
// Aparece uma vez por visita (sessionStorage): voltar das regras para a
// tela inicial não mostra a abertura de novo.
// =====================================================================

import { tocarSom } from "./sons.js";

/** Gaveta do sessionStorage: "sim" quando a abertura já foi vista nesta visita. */
export const CHAVE_ABERTURA = "jogoDeGo.aberturaVista";

/** Duração do esmaecer da saída, igual à animação `.saindo` do CSS (ms). */
const DURACAO_DA_SAIDA = 450;

/** Teclas que não fecham a abertura (modificadoras e Tab, que só passeia pelos botões). */
const TECLAS_IGNORADAS = new Set(["Shift", "Control", "Alt", "Meta", "Tab"]);

const { promise, resolve } = Promise.withResolvers();

/**
 * Promessa que se cumpre quando a abertura fecha (ou logo, se ela não for
 * mostrada). Quem precisa esperar o jogador entrar usa `.then()` ou `await`.
 * @type {Promise<void>}
 */
export const aberturaFechada = promise;

/** @returns {boolean} se a abertura já apareceu nesta visita. */
function aberturaJaVista() {
    try {
        return sessionStorage.getItem(CHAVE_ABERTURA) === "sim";
    } catch {
        return false; // sem sessionStorage: mostra a abertura toda vez
    }
}

/** Mostra a abertura (se ainda não foi vista) e espera o primeiro gesto. */
export function iniciarAbertura() {
    const tela = document.getElementById("telaAbertura");
    if (!tela || aberturaJaVista()) {
        resolve(undefined);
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
            resolve(undefined);
        }, DURACAO_DA_SAIDA);
    };
    /** @param {KeyboardEvent} evento */
    const aoTeclar = evento => {
        if (TECLAS_IGNORADAS.has(evento.key)) {
            return;
        }
        evento.preventDefault();
        fechar();
    };
    tela.addEventListener("click", fechar, { once: true });
    addEventListener("keydown", aoTeclar, true);
}
