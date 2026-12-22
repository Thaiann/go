// @ts-check
// testador-19a1.js - Testes da etapa 19a1 escritos pelo subagente testador:
// arquivos .sgf que o leitor antigo (antes da árvore de variações) abria e
// o novo recusa, abre com outra linha principal ou demora a abrir.
// O testes.js importa este arquivo no fim e soma o resultado no resumo.
// P1, P2 ou P3 no nome é a gravidade do achado.

import { decodificarSgf, importarSgf } from "../js/sgf.js";

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void | Promise<void>} funcao
 */
async function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [testador 19a1] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 19a1] " + nome + ": " + (erro instanceof Error ? erro.name + ": " + erro.message : String(erro));
        falhou++;
    }
    document.getElementById("lista")?.appendChild(item);
}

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

/**
 * Tamanho e lances da linha principal, para comparar com o leitor antigo.
 * @param {string} texto
 */
function partida(texto) {
    const { jogo: { tamanho, lances } } = importarSgf(texto);
    return `${tamanho}: ` + lances.map(({ passe, linha, coluna }) => (passe ? "passe" : `${linha},${coluna}`)).join(" ");
}

/** @param {string} texto Uma letra por byte. */
const bytes = texto => Uint8Array.from(texto, letra => letra.charCodeAt(0)).buffer;

await teste("P2: tamanho repetido na raiz vale o último, como antes", () => {
    igual(partida("(;SZ[19]SZ[9];B[ee])"), "9: 4,4", "SZ repetido");
});

await teste("P2: lance repetido no mesmo nó vale o último, como antes", () => {
    igual(partida("(;SZ[9];B[aa]B[bb])"), "9: 1,1", "B repetido");
});

await teste("Tamanho com barra de proteção abre, e nome repetido fica com o último", () => {
    igual(partida("(;SZ[\\9];B[ee])"), "9: 4,4", "SZ com barra");
    const { propriedades } = importarSgf("(;SZ[9]PB[Ana]PB[Bia]TR[aa]TR[bb])").arvore.raiz;
    igual(propriedades.PB.join("|"), "Bia", "nome do preto");
    igual(propriedades.TR.join("|"), "aa|bb", "as marcas se somam");
});

await teste("P2: GM repetido na raiz vale o último, como antes", () => {
    igual(partida("(;GM[2]GM[1]SZ[9];B[ee])"), "9: 4,4", "GM repetido");
});

await teste("P2: arquivo só com letras simples que diz ser UTF-16 abre, como antes", () => {
    for (const codificacao of ["UTF-16", "unicode", "UCS-2"]) {
        igual(partida(decodificarSgf(bytes(`(;CA[${codificacao}]SZ[9];B[ee])`))), "9: 4,4", codificacao);
    }
});

await teste("P2: 5.000 variações num 19x19 abrem sem travar", () => {
    const texto = "(;SZ[19];B[pp]" + "(;W[dd];B[pd])".repeat(5000) + ")";
    const inicio = performance.now();
    importarSgf(texto);
    const tempo = Math.round(performance.now() - inicio);
    // Leva uns 0,6 s; a folga é para a máquina ocupada (o defeito eram 2,6 s).
    // Só mede com a página aberta: no Chrome sem janela o relógio não anda.
    igual(tempo < 2000, true, `levou ${tempo} ms`);
});

// Diferente de antes, de propósito: "()" é erro de escrita e não guarda
// nada, então a 1ª variação com lances é a continuação da partida (o
// leitor antigo parava ali e perdia o resto dos lances).
await teste("P3: um parêntese vazio é ignorado, e a partida continua na variação seguinte", () => {
    igual(partida("(;SZ[9];B[ee]()(;W[cc]))"), "9: 4,4 2,2", "a partida continua");
});

await teste("P3: propriedade com 200.000 valores não estoura a pilha", () => {
    igual(partida("(;SZ[9];B[ee]LB" + "[aa:A]".repeat(200000) + ")"), "9: 4,4", "muitos valores");
});

await teste("P3: um byte estragado num arquivo UTF-8 não estraga os outros acentos", () => {
    const utf8 = String.fromCharCode(...new TextEncoder().encode("ação 围棋 "));
    const { arvore } = importarSgf(decodificarSgf(bytes(`(;CA[UTF-8]SZ[9]C[${utf8}\xFF])`)));
    igual(arvore.raiz.comentario.startsWith("ação 围棋"), true, "o comentário veio " + arvore.raiz.comentario);
});

await teste("P3: \"CA[\" repetido num comentário não trava a leitura", () => {
    const arquivo = bytes("(;SZ[9]C[" + "CA[".repeat(10000) + "\xE9");
    const inicio = performance.now();
    decodificarSgf(arquivo);
    const tempo = Math.round(performance.now() - inicio);
    // Também só mede com a página aberta.
    igual(tempo < 500, true, `30 KB levaram ${tempo} ms`);
});

export const resultado = { passou, falhou };
