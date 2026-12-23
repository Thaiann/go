// @ts-check
// =====================================================================
// principal.js - Módulo de entrada da página do jogo (index.html).
//
// Cada módulo só define coisas; quem liga as telas é este arquivo, numa
// ordem fixa e explícita (antes dos módulos ES essa ordem vinha da
// posição das tags <script>, o que era frágil). Tudo começa no "load",
// depois das fontes e imagens, como na versão 1.
// =====================================================================

import { iniciarAbertura } from "./abertura.js";
import { iniciarBoasVindas } from "./boasvindas.js";
import { iniciarDica } from "./dica.js";
import { iniciarFundo } from "./fundo.js";
import { prepararEscolha } from "./jogadores.js";
import { prepararFalasDoMestre } from "./mestre.js";
import { iniciarMusica } from "./musica.js";
import { iniciarRevisao } from "./revisao.js";
import { iniciarSalvar } from "./salvar.js";
import { iniciarSons } from "./sons.js";
import { iniciar } from "./tela.js";
import { iniciarBiblioteca } from "./telabiblioteca.js";
import { iniciarLicoes } from "./telalicoes.js";

addEventListener("load", () => {
    // Cenário e som primeiro; depois o tabuleiro, que cria a partida
    // (app.jogo); por fim as telas que dependem dela.
    iniciarFundo();
    iniciarSons();
    iniciarMusica();
    iniciar();
    iniciarSalvar();
    iniciarBiblioteca();
    iniciarRevisao();
    prepararFalasDoMestre();
    iniciarAbertura();
    iniciarBoasVindas();
    iniciarDica();
    prepararEscolha();
    iniciarLicoes();
}, { once: true });
