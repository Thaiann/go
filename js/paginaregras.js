// @ts-check
// =====================================================================
// paginaregras.js - Módulo de entrada da página de regras (regras.html):
// a paisagem do fundo, a música, os diagramas e as falas do Mestre.
// =====================================================================

import { desenharTodosOsDiagramas } from "./diagramas.js";
import { iniciarFundo } from "./fundo.js";
import { prepararFalasDoMestre } from "./mestre.js";
import { iniciarMusica } from "./musica.js";

addEventListener("load", () => {
    iniciarFundo();
    iniciarMusica();
    desenharTodosOsDiagramas();
    prepararFalasDoMestre();
}, { once: true });
