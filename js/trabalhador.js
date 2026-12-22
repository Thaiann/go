// @ts-check
// =====================================================================
// trabalhador.js - O Web Worker do adversário computador: recebe a
// partida, faz a parte dele da busca (js/busca.js) ou acha as pedras mortas
// da contagem (js/mortas.js) e responde. Quem cria e
// fala com ele é js/adversario.js.
// A busca roda em fatias de ~20 ms; entre elas o Worker ouve as mensagens,
// então cancelar vale quase na hora, sem destruir e recriar o Worker.
// Atenção: o import map da página não vale dentro de um Worker, então os
// arquivos daqui vêm sem o ?v= (ver `conferirArquivos` em adversario.js).
// =====================================================================

import { buscarEmPartes } from "./busca.js";
import { chavesMortas } from "./mortas.js";
import { Motor } from "./motor.js";

/** @typedef {import("./adversario.js").MensagemParaOTrabalhador} MensagemParaOTrabalhador */
/** @typedef {import("./adversario.js").RespostaDoTrabalhador} RespostaDoTrabalhador */

/** O pedido em andamento (0 = nenhum): muda quando chega outro ou um cancelamento. */
let pedidoAtual = 0;

/** Devolve a vez ao navegador, para as mensagens que chegaram serem entregues (sem o atraso do setTimeout). */
const canal = new MessageChannel();
/** @type {(() => void) | null} */
let aoVoltar = null;
canal.port1.onmessage = () => aoVoltar?.();
const respirar = () => new Promise(resolver => {
    aoVoltar = () => resolver(undefined);
    canal.port2.postMessage(null);
});

/** @param {RespostaDoTrabalhador} resposta */
const responder = resposta => self.postMessage(resposta);

/** @param {Extract<MensagemParaOTrabalhador, { tipo: "pensar" }>} pedido */
async function pensar({ id, partida, parte }) {
    try {
        const busca = buscarEmPartes(Motor.doJogo(partida), { ...parte, quantosMelhores: Infinity });
        let passo = busca.next();
        while (!passo.done) {
            await respirar();
            if (pedidoAtual !== id) {
                return;
            }
            passo = busca.next();
        }
        responder({ tipo: "resultado", id, resultado: passo.value });
    } catch (erro) {
        responder({ tipo: "erro", id, mensagem: erro instanceof Error ? erro.message : String(erro) });
    }
}

/** @param {Extract<MensagemParaOTrabalhador, { tipo: "mortas" }>} pedido */
function acharMortas({ id, partida }) {
    try {
        responder({ tipo: "resultado", id, resultado: chavesMortas(Motor.doJogo(partida)) });
    } catch (erro) {
        responder({ tipo: "erro", id, mensagem: erro instanceof Error ? erro.message : String(erro) });
    }
}

self.onmessage = (/** @type {MessageEvent<MensagemParaOTrabalhador>} */ { data }) => {
    if (data.tipo === "pensar") {
        pedidoAtual = data.id;
        void pensar(data);
    } else if (data.tipo === "mortas") {
        pedidoAtual = data.id;
        acharMortas(data);
    } else {
        pedidoAtual = 0;
    }
};
