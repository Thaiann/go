// @ts-check
// =====================================================================
// salvar.js - Guardar a partida para não perdê-la.
// 1. Salvar automático: a cada mudança, a partida vai para o
//    localStorage (uma memória do navegador que sobrevive a F5, a fechar
//    o navegador e a desligar o computador). Ao abrir o jogo, a tela
//    "Novo jogo" pergunta se quer continuar a partida salva. Essa é só a
//    partida atual; todas ficam na biblioteca (js/biblioteca.js), que
//    recebe a mesma partida daqui.
// 2. Exportar a partida para um arquivo .sgf e abrir um .sgf para
//    revisão (veja js/sgf.js e js/revisao.js).
// =====================================================================

import { app } from "./app.js";
import { biblioteca, criarRegistro, lerRegistro, partidaTerminada, resumirPartida } from "./biblioteca.js";
import { elemento } from "./dom.js";
import { ehCor, ehNivel } from "./escolha.js";
import { lerJogadores } from "./personagens.js";
import { BRANCO, PRETO, VAZIO, nomeDaCor } from "./regras.js";
import { abrirRevisaoDeTexto } from "./revisao.js";
import { dataDeHojeSgf, decodificarSgf, gerarSgf } from "./sgf.js";
import { tocarSom } from "./sons.js";
import { mostrarMensagem, mostrarPartida } from "./tela.js";

/** @typedef {import("./regras.js").Jogo} Jogo */
/** @typedef {import("./computador.js").PartidaDoComputador} PartidaDoComputador */
/** @typedef {import("./personagens.js").Jogadores} Jogadores */
/** @typedef {import("./biblioteca.js").Registro} Registro */

/**
 * Uma partida guardada, já conferida. "jogadores" (de uma partida entre
 * dois) e "registro" são null nas salvas antes da biblioteca (etapa 19b1).
 * @typedef {object} PartidaGuardada
 * @property {Jogo} jogo
 * @property {PartidaDoComputador | null} computador
 * @property {Jogadores | null} jogadores
 * @property {Registro | null} registro
 */

// Nome da gaveta do localStorage onde a partida fica guardada.
export const CHAVE_PARTIDA_SALVA = "jogoDeGo.partidaSalva";

// Versão do formato salvo. Se um dia o formato mudar, partidas salvas
// com uma versão antiga são ignoradas em vez de abrir errado.
// O adversário (etapa 18d) é um campo a mais: sem ele, como nas partidas
// salvas antes, a partida é entre dois jogadores. A identidade e os
// jogadores (etapa 19b1) também são campos a mais.
export const VERSAO_SALVAMENTO = 1;

// Gaveta das partidas que acabaram e ainda não chegaram à biblioteca (uma
// lista de textos): se a página fechar ou o banco falhar bem nessa hora, a
// próxima abertura termina de guardar.
export const CHAVE_PARTIDA_PENDENTE = "jogoDeGo.partidaPendente";

// O que a partida atual tinha na última vez que passou por aqui, para a data
// dela só mudar quando ela muda (e não ao abrir de novo).
let ultimoConteudo = "";

// A data que a partida atual tinha quando esta aba a abriu ou criou: se
// outra aba gravar depois disso, as duas jogaram na mesma partida.
let versaoAberta = 0;

// Partidas em que outra aba também jogou (ou que ela apagou): o id antigo e a
// identidade nova da cópia desta aba.
/** @type {Map<string, Registro>} */
const separadas = new Map();

// O que se guarda da partida atual, sem a identidade.
const conteudoAtual = () => JSON.stringify({
    versao: VERSAO_SALVAMENTO,
    jogo: app.jogo,
    computador: app.computador,
    // Contra o computador, os jogadores já vão dentro dele.
    jogadores: app.computador === null ? app.jogadores : null
});

/**
 * Junta a identidade a um conteúdo já em texto (uma partida longa é grande:
 * assim ela vira texto uma vez só).
 * @param {Registro | null} registro
 * @param {string} conteudo
 */
const comRegistro = (registro, conteudo) => `{"registro":${JSON.stringify(registro)},${conteudo.slice(1)}`;

/** Os jogadores de uma partida, contra o computador ou não. @returns {Jogadores} */
const jogadoresDe = (/** @type {Pick<PartidaGuardada, "computador" | "jogadores">} */ { computador, jogadores }) =>
    computador?.jogadores ?? jogadores ?? app.jogadores;

/**
 * Manda uma partida para a biblioteca.
 * @param {PartidaGuardada & { registro: Registro }} partida
 * @param {string} texto Como vai para o localStorage.
 * @param {number} [aberta] Veja Biblioteca.guardar.
 */
function guardarNaBiblioteca({ jogo, computador, jogadores, registro }, texto, aberta) {
    return biblioteca.guardar(resumirPartida(registro, jogo, jogadoresDe({ computador, jogadores }), computador), texto, aberta);
}

/**
 * Guarda a partida atual. Se outra aba jogou nela ou a apagou enquanto isso,
 * a desta aba vira outra partida na lista, e nenhuma das duas se perde.
 * @param {PartidaGuardada & { registro: Registro }} partida
 * @param {string} conteudo A partida em texto, sem a identidade.
 */
async function guardarOuSeparar(partida, conteudo) {
    const guardou = await guardarNaBiblioteca(partida, comRegistro(partida.registro, conteudo), versaoAberta);
    if (guardou !== null) {
        return guardou;
    }
    const registro = separarPartida(partida.registro);
    return guardarNaBiblioteca({ ...partida, registro }, comRegistro(registro, conteudo));
}

/**
 * A identidade nova, também na partida aberta e na salva no localStorage.
 * @param {Registro} antigo
 * @returns {Registro}
 */
function separarPartida({ id, mudada }) {
    const nova = separadas.get(id) ?? criarRegistro();
    separadas.set(id, nova);
    if (app.registro?.id === id) {
        app.registro = { ...nova, mudada: app.registro.mudada };
    }
    try {
        const salva = JSON.parse(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "null");
        if (salva?.registro?.id === id) {
            localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ ...salva, registro: { ...nova, mudada: salva.registro.mudada } }));
        }
    } catch {
        // Sem localStorage (ou com a salva estragada), não há o que trocar.
    }
    return { ...nova, mudada };
}

// Guarda a partida atual no localStorage e na biblioteca, com o computador,
// se é contra ele. Uma partida que acabou de vez (desistência ou contagem
// aceita pelos dois) não tem mais o que continuar: sai do localStorage e
// fica só na biblioteca. Sem nenhum lance, ainda não entra nela.
export function salvarPartida() {
    const { jogo } = app;
    if (jogo === null) {
        return;
    }
    const conteudo = conteudoAtual();
    let mudou = conteudo !== ultimoConteudo;
    ultimoConteudo = conteudo;
    if (app.registro === null) {
        if (jogo.lances.length > 0) {
            app.registro = criarRegistro();
            versaoAberta = app.registro.mudada;
            mudou = true; // é outra partida, mesmo igual à anterior
        }
    } else if (mudou) {
        // Sempre maior que a anterior, mesmo se acertarem o relógio do aparelho.
        app.registro = { ...app.registro, mudada: Math.max(Date.now(), app.registro.mudada + 1) };
    }
    const { registro } = app;
    const terminada = partidaTerminada(jogo);
    try {
        if (terminada) {
            localStorage.removeItem(CHAVE_PARTIDA_SALVA);
        } else {
            localStorage.setItem(CHAVE_PARTIDA_SALVA, comRegistro(registro, conteudo));
        }
    } catch {
        // Alguns navegadores bloqueiam o localStorage (por exemplo, em
        // janela anônima ou com o arquivo aberto direto do disco).
        // O jogo continua funcionando, só não salva.
    }
    if (registro !== null && mudou) {
        const partida = { jogo, computador: app.computador, jogadores: app.jogadores, registro };
        if (terminada) {
            guardarTerminada(partida);
        } else {
            guardarOuSeparar(partida, conteudo);
        }
    }
}

// A terminada só se revê: vai sem as cópias do "Desfazer", que são quase
// todo o tamanho dela. Espera na gaveta dela até a biblioteca confirmar.
/** @param {PartidaGuardada & { registro: Registro }} partida */
async function guardarTerminada(partida) {
    const { jogo, computador, jogadores, registro } = partida;
    const conteudo = JSON.stringify({ versao: VERSAO_SALVAMENTO, jogo: { ...jogo, historico: [] }, computador, jogadores: computador === null ? jogadores : null });
    const texto = comRegistro(registro, conteudo);
    // Mesmo com o banco falhando agora: só não vale a pena onde ele nunca abriu.
    if (biblioteca.jaAbriu) {
        gravarPendentes([...lerPendentes(), texto]);
    }
    if (await guardarOuSeparar(partida, conteudo)) {
        esquecerPendente(pendente => pendente === texto);
    }
}

/** Os textos das partidas pendentes. @returns {string[]} */
function lerPendentes() {
    try {
        const pendentes = JSON.parse(localStorage.getItem(CHAVE_PARTIDA_PENDENTE) ?? "[]");
        return Array.isArray(pendentes) ? pendentes.filter(texto => typeof texto === "string") : [];
    } catch {
        return []; // sem localStorage, ou gaveta estragada
    }
}

/** @param {string[]} textos */
function gravarPendentes(textos) {
    try {
        if (textos.length === 0) {
            localStorage.removeItem(CHAVE_PARTIDA_PENDENTE);
        } else {
            localStorage.setItem(CHAVE_PARTIDA_PENDENTE, JSON.stringify(textos));
        }
    } catch {
        // Sem localStorage, resta a gravação de agora.
    }
}

/** Tira da gaveta as partidas pendentes que "qual" diz. @param {(texto: string) => boolean} qual */
const esquecerPendente = qual => gravarPendentes(lerPendentes().filter(texto => !qual(texto)));

/** Tira do localStorage a partida salva, se for a que "qual" diz. @param {(texto: string) => boolean} qual */
function esquecerSalva(qual) {
    try {
        const salva = localStorage.getItem(CHAVE_PARTIDA_SALVA);
        if (salva !== null && qual(salva)) {
            localStorage.removeItem(CHAVE_PARTIDA_SALVA);
        }
    } catch {
        // Sem localStorage, não há partida salva.
    }
}

/**
 * Ao abrir a página: leva para a biblioteca o que ficou no localStorage e
 * ela ainda não tem (a partida salva antes de existir biblioteca, ou a
 * última mudança, se a página fechou antes de gravar). A partida antiga
 * ganha a identidade na hora, no próprio localStorage: por isso aparece
 * uma vez só, mesmo que a página feche no meio. A que foi apagada em outra
 * aba sai do localStorage.
 */
export async function conciliarBiblioteca() {
    await Promise.all([...lerPendentes().map(conciliarPendente), conciliarSalva()]);
}

/** @param {string} texto */
async function conciliarPendente(texto) {
    const partida = lerPartidaEmTexto(texto);
    // Sai da gaveta quando chega à biblioteca, ou se não serve ou foi apagada.
    if (partida === null || partida.registro === null
        || await guardarNaBiblioteca({ ...partida, registro: partida.registro }, texto) !== false) {
        esquecerPendente(pendente => pendente === texto);
    }
}

async function conciliarSalva() {
    try {
        let texto = localStorage.getItem(CHAVE_PARTIDA_SALVA);
        const partida = texto === null ? null : lerPartidaEmTexto(texto);
        if (texto === null || partida === null || partida.jogo.lances.length === 0) {
            return;
        }
        let { registro } = partida;
        if (registro === null) {
            registro = criarRegistro();
            const { jogo, computador } = partida;
            const jogadores = computador === null ? app.jogadores : null;
            texto = JSON.stringify({ registro, versao: VERSAO_SALVAMENTO, jogo, computador, jogadores });
            localStorage.setItem(CHAVE_PARTIDA_SALVA, texto);
        }
        if (await guardarNaBiblioteca({ ...partida, registro }, texto) === null) {
            esquecerSalva(salva => salva === texto);
        }
    } catch {
        // Sem localStorage, não há o que levar.
    }
}

/**
 * Uma partida foi apagada da biblioteca: ela também sai do tabuleiro e do
 * "Continuar a partida salva", senão voltaria à lista.
 * @param {string} id
 */
export function esquecerPartida(id) {
    /** @param {string} texto */
    const ehEla = texto => lerPartidaEmTexto(texto)?.registro?.id === id;
    esquecerPendente(ehEla);
    esquecerSalva(ehEla);
    if (app.registro?.id === id) {
        app.jogo = /** @type {Jogo} */ (/** @type {unknown} */ (null));
        app.computador = null;
        app.registro = null;
    }
}

/**
 * O adversário guardado, conferido; null se não há um que sirva.
 * @param {unknown} guardado
 * @returns {PartidaDoComputador | null}
 */
export function lerComputadorSalvo(guardado) {
    if (typeof guardado !== "object" || guardado === null) {
        return null;
    }
    const { cor, nivel, jogadores, discordou, discordouNoLance, marcou } = /** @type {Record<string, unknown>} */ (guardado);
    return ehCor(cor) && ehNivel(nivel)
        ? { cor, nivel, jogadores: lerJogadores(JSON.stringify(jogadores ?? {})), discordou: discordou === true, ...(typeof discordouNoLance === "number" ? { discordouNoLance } : {}), ...(marcou === true ? { marcou } : {}) }
        : null;
}

/**
 * A partida guardada tem a forma que a tela espera? (Um salvamento
 * estragado some, em vez de quebrar a página ao continuar.)
 * @param {any} jogo
 * @returns {jogo is Jogo}
 */
export function ehJogoSalvo(jogo) {
    const casas = [VAZIO, PRETO, BRANCO];
    /** @type {(valor: unknown) => boolean} */
    const ehObjeto = valor => typeof valor === "object" && valor !== null;
    return ehObjeto(jogo) && [9, 13, 19].includes(jogo.tamanho) && ehCor(jogo.vez)
        && Array.isArray(jogo.lances) && jogo.lances.every(ehObjeto) && Array.isArray(jogo.historico)
        && ehObjeto(jogo.mortas) && ehObjeto(jogo.capturas) && ehObjeto(jogo.acordo)
        && Array.isArray(jogo.tabuleiro) && jogo.tabuleiro.length === jogo.tamanho
        && jogo.tabuleiro.every((/** @type {unknown} */ linha) => Array.isArray(linha) && linha.length === jogo.tamanho && linha.every(casa => casas.includes(casa)));
}

/**
 * Lê uma partida guardada em texto, do localStorage ou da biblioteca.
 * @param {string} texto
 * @returns {PartidaGuardada | null} null se não é uma partida válida.
 */
export function lerPartidaEmTexto(texto) {
    try {
        const { versao, jogo, computador, jogadores, registro } = JSON.parse(texto);
        if (versao !== VERSAO_SALVAMENTO || !ehJogoSalvo(jogo)) {
            return null;
        }
        return {
            jogo,
            computador: lerComputadorSalvo(computador),
            jogadores: typeof jogadores === "object" && jogadores !== null ? lerJogadores(JSON.stringify(jogadores)) : null,
            registro: lerRegistro(registro)
        };
    } catch {
        return null;
    }
}

// Lê a partida salva; null se não houver uma válida (ou se o localStorage
// estiver bloqueado).
/** @returns {PartidaGuardada | null} */
export function lerPartidaSalva() {
    try {
        return lerPartidaEmTexto(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "");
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
    const { jogo: { tamanho, lances, fim, vez }, computador } = salvo;
    const situacao = fim ? "na contagem de pontos" : "vez do " + nomeDaCor(vez);
    const adversario = computador === null ? "" : ` contra o computador (nível ${computador.nivel})`;
    elemento("textoPartidaSalva").textContent = `Você tem uma partida salva${adversario}: tabuleiro ${tamanho}x${tamanho}, ${lances.length} ${lances.length === 1 ? "lance" : "lances"}, ${situacao}.`;
    // Com a biblioteca, começar outra não perde esta (se já tem algum lance).
    const continuaGuardada = biblioteca.disponivel && lances.length > 0;
    elemento("textoOutraPartida").textContent = `Ou escolha um tamanho abaixo para começar outra (a salva ${continuaGuardada ? "continua em Minhas partidas" : "será substituída"}).`;
    aviso.hidden = false;
}

// Botão "Continuar a partida salva".
export function aoContinuarPartidaSalva() {
    const salvo = lerPartidaSalva();
    if (salvo === null) {
        mostrarAvisoPartidaSalva();
        return;
    }
    continuarPartida(salvo);
}

/**
 * Põe no tabuleiro uma partida guardada, com os jogadores dela.
 * @param {PartidaGuardada} partida
 */
export function continuarPartida({ jogo, computador, jogadores, registro }) {
    app.jogo = jogo;
    app.computador = computador;
    app.jogadores = jogadores ?? app.jogadores;
    app.registro = registro;
    versaoAberta = registro?.mudada ?? 0;
    separadas.delete(registro?.id ?? "");
    // A partida contra o Mestre não é salva.
    app.partidaDoMestre = null;
    ultimoConteudo = conteudoAtual(); // abrir não é mudar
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
        texto = decodificarSgf(await arquivo.arrayBuffer());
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
