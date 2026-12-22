// @ts-check
// =====================================================================
// salvar.js - Guardar a partida para não perdê-la.
// 1. Salvar automático: a cada mudança, a partida vai para o
//    localStorage (uma memória do navegador que sobrevive a F5, a fechar
//    o navegador e a desligar o computador). Ao abrir o jogo, a tela
//    "Novo jogo" pergunta se quer continuar a partida salva.
// 2. Exportar a partida para um arquivo .sgf e abrir um .sgf para
//    revisão (veja js/sgf.js e js/revisao.js).
// =====================================================================

import { app } from "./app.js";
import { elemento } from "./dom.js";
import { nomeDaCor } from "./regras.js";
import { abrirRevisaoDeTexto } from "./revisao.js";
import { dataDeHojeSgf, gerarSgf } from "./sgf.js";
import { tocarSom } from "./sons.js";
import { mostrarMensagem, mostrarPartida } from "./tela.js";

/** @typedef {import("./regras.js").Jogo} Jogo */

// Nome da gaveta do localStorage onde a partida fica guardada.
export const CHAVE_PARTIDA_SALVA = "jogoDeGo.partidaSalva";

// Versão do formato salvo. Se um dia o formato mudar, partidas salvas
// com uma versão antiga são ignoradas em vez de abrir errado.
export const VERSAO_SALVAMENTO = 1;

// Guarda a partida atual no localStorage.
// Uma partida que acabou de vez (desistência ou contagem aceita pelos
// dois) não tem mais o que continuar: nesse caso o salvamento é apagado.
export function salvarPartida() {
    if (app.jogo === null) {
        return;
    }
    try {
        if (app.jogo.motivoFim === "desistencia" || app.jogo.contagemConfirmada) {
            localStorage.removeItem(CHAVE_PARTIDA_SALVA);
            return;
        }
        localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: VERSAO_SALVAMENTO, jogo: app.jogo }));
    } catch {
        // Alguns navegadores bloqueiam o localStorage (por exemplo, em
        // janela anônima ou com o arquivo aberto direto do disco).
        // O jogo continua funcionando, só não salva.
    }
}

// Lê a partida salva. Devolve o jogo, ou null se não houver uma
// partida salva válida (ou se o localStorage estiver bloqueado).
/** @returns {Jogo | null} */
export function lerPartidaSalva() {
    try {
        const texto = localStorage.getItem(CHAVE_PARTIDA_SALVA);
        if (texto === null) {
            return null;
        }
        const dados = JSON.parse(texto);
        const salvo = dados.jogo;
        if (dados.versao !== VERSAO_SALVAMENTO || !salvo?.tabuleiro || !salvo.lances || !salvo.historico) {
            return null;
        }
        return salvo;
    } catch {
        return null;
    }
}

// Na tela "Novo jogo": se existe uma partida salva e nenhuma partida
// aberta agora, mostra o aviso com o botão "Continuar a partida salva".
export function mostrarAvisoPartidaSalva() {
    const aviso = elemento("avisoPartidaSalva");
    const salvo = app.jogo === null ? lerPartidaSalva() : null;
    if (salvo === null) {
        aviso.hidden = true;
        return;
    }
    const situacao = salvo.fim ? "na contagem de pontos" : "vez do " + nomeDaCor(salvo.vez);
    elemento("textoPartidaSalva").textContent = `Você tem uma partida salva: tabuleiro ${salvo.tamanho}x${salvo.tamanho}, ${salvo.lances.length} lances, ${situacao}.`;
    aviso.hidden = false;
}

// Botão "Continuar a partida salva".
export function aoContinuarPartidaSalva() {
    const salvo = lerPartidaSalva();
    if (salvo === null) {
        mostrarAvisoPartidaSalva();
        return;
    }
    app.jogo = salvo;
    // A partida salva é sempre entre dois jogadores.
    app.partidaDoMestre = null;
    app.computador = null;
    mostrarMensagem("Partida salva carregada.", "info");
    mostrarPartida();
    tocarSom("inicio");
}

// ---------------------------------------------------------------------
// Exportar e importar .sgf
// ---------------------------------------------------------------------

// Botão "Exportar .sgf": baixa a partida atual como arquivo.
export function aoExportar() {
    const arquivo = new Blob([gerarSgf(app.jogo)], { type: "application/x-go-sgf" });
    const endereco = URL.createObjectURL(arquivo);
    const link = document.createElement("a");
    link.href = endereco;
    link.download = `partida-go-${app.jogo.tamanho}x${app.jogo.tamanho}-${dataDeHojeSgf()}.sgf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(endereco);
    mostrarMensagem(`Partida exportada para o arquivo ${link.download} (na pasta de downloads).`, "info");
}

// Botão "Revisar partida de um arquivo .sgf" (tela inicial): abre a
// janela para escolher o arquivo.
export function aoClicarRevisarArquivo() {
    const entrada = elemento("arquivoSgf", HTMLInputElement);
    entrada.value = ""; // permite escolher o mesmo arquivo de novo
    entrada.click();
}

// Mostra uma mensagem de erro onde o jogador está olhando: na partida
// ou na tela "Novo jogo".
/** @param {string} texto */
export function mostrarErroDoArquivo(texto) {
    if (elemento("areaJogo").hidden) {
        const mensagem = elemento("mensagemNovoJogo");
        mensagem.textContent = texto;
        mensagem.className = "";
    } else {
        mostrarMensagem(texto);
    }
}

// Depois de escolher o arquivo: lê o texto e abre a revisão dos lances
// (abrirRevisaoDeTexto fica em js/revisao.js).
/** @param {Event} evento */
export async function aoEscolherArquivoSgf(evento) {
    const arquivo = evento.target instanceof HTMLInputElement ? evento.target.files?.[0] : undefined;
    if (!arquivo) {
        return;
    }
    let texto = "";
    try {
        texto = await arquivo.text();
    } catch {
        mostrarErroDoArquivo("Não deu para ler o arquivo.");
        return;
    }
    const motivo = abrirRevisaoDeTexto(texto);
    if (motivo !== "") {
        mostrarErroDoArquivo("Não deu para abrir o arquivo: " + motivo);
    }
}

// Liga os botões quando a página termina de carregar.
// (Roda depois do iniciar() de tela.js, que foi registrado antes.)
export function iniciarSalvar() {
    elemento("botaoContinuarSalva").addEventListener("click", aoContinuarPartidaSalva);
    elemento("botaoExportar").addEventListener("click", aoExportar);
    elemento("botaoRevisarArquivo").addEventListener("click", aoClicarRevisarArquivo);
    elemento("arquivoSgf").addEventListener("change", aoEscolherArquivoSgf);
}
