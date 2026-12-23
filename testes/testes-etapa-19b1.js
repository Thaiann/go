// @ts-check
// testes-etapa-19b1.js - Testes da biblioteca de partidas (js/biblioteca.js,
// js/telabiblioteca.js e js/salvar.js). Usa bancos só dos testes, apagados no
// fim: as partidas de verdade não são tocadas. O testes.js importa no fim.

import { Biblioteca, criarRegistro, lerRegistro, lerResumo, quemJogou, resumirPartida, situacaoDaPartida } from "../js/biblioteca.js";
import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO, concordar, criarJogo, desistir, jogar, passar } from "../js/regras.js";
import { CHAVE_PARTIDA_PENDENTE, CHAVE_PARTIDA_SALVA, lerPartidaEmTexto } from "../js/salvar.js";

/** @typedef {import("../js/regras.js").Jogo} Jogo */

let passou = 0;
let falhou = 0;

/**
 * @param {string} nome
 * @param {() => void | Promise<void>} funcao
 */
async function teste(nome, funcao) {
    console.info("[teste] " + nome);
    const item = document.createElement("li");
    // No Chrome sem janela, o relógio da página para enquanto há um pedido de
    // rede, mas não enquanto o IndexedDB responde: sem isto, o tempo dela
    // (rodar-testes.ps1) acabaria no meio do teste.
    let rodando = true;
    const segurarRelogio = (async () => {
        while (rodando) {
            await (await fetch(import.meta.url, { cache: "no-store" })).text();
        }
    })();
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [19b1] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [19b1] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
        falhou++;
    } finally {
        rodando = false;
        await segurarRelogio;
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
 * Espera pela rede, e não por setTimeout: no Chrome sem janela o relógio
 * da página corre mais que os Workers.
 * @param {() => boolean} condicao
 * @param {string} oQue
 */
async function esperarAte(condicao, oQue) {
    for (let i = 0; i < 3000; i++) {
        if (condicao()) {
            return;
        }
        await (await fetch(import.meta.url, { cache: "no-store" })).text();
    }
    throw new Error("não aconteceu a tempo: " + oQue);
}

const ANA_E_BIA = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Ana", personagem: "monge" }, [BRANCO]: { nome: "Bia", personagem: "princesa" } }));
const CAIO_E_DUDA = lerJogadores(JSON.stringify({ [PRETO]: { nome: "Caio", personagem: "raposa" }, [BRANCO]: { nome: "Duda", personagem: "espadachim" } }));

/** Uma partida no 9x9 com estes lances. @param {...[number, number]} lances */
function partidaCom(...lances) {
    const jogo = criarJogo(9);
    lances.forEach(([linha, coluna]) => igual(jogar(jogo, linha, coluna), "", `lance ${linha},${coluna}`));
    return jogo;
}

/** @param {string} nome @returns {Promise<void>} */
const apagarBanco = nome => new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.deleteDatabase(nome);
    pedido.onsuccess = () => resolver();
    pedido.onerror = () => rejeitar(pedido.error);
});

// ---------------------------------------------------------------
// Textos e conferência do que está guardado
// ---------------------------------------------------------------

await teste("Resumo: situação e resultado de cada partida", () => {
    const registro = criarRegistro();
    /** @param {Jogo} jogo */
    const situacao = jogo => situacaoDaPartida(resumirPartida(registro, jogo, ANA_E_BIA, null));
    const jogo = partidaCom([4, 4]);
    igual(situacao(jogo), "Em andamento, vez do Branco", "em andamento");
    passar(jogo);
    passar(jogo);
    igual(situacao(jogo), "Na contagem de pontos", "contagem");
    concordar(jogo, PRETO);
    concordar(jogo, BRANCO);
    igual(situacao(jogo), "Preto venceu por 73,5 pontos", "contada");
    const desistida = partidaCom([4, 4]);
    desistir(desistida, BRANCO);
    igual(situacao(desistida), "Preto venceu: Branco desistiu", "desistência");
});

await teste("Resumo: quem jogou, com nome, sem nome e com o computador", () => {
    const registro = criarRegistro();
    const jogo = partidaCom([4, 4]);
    igual(quemJogou(resumirPartida(registro, jogo, ANA_E_BIA, null)), "Ana (Preto) x Bia (Branco)", "com nomes");
    igual(quemJogou(resumirPartida(registro, jogo, ANA_E_BIA, { cor: BRANCO, nivel: 3, jogadores: ANA_E_BIA })), "Ana (Preto) x Computador, nível 3 (Branco)", "computador");
    igual(quemJogou(resumirPartida(registro, jogo, lerJogadores(null), null)).includes("undefined"), false, "sem nome, o do personagem");
});

await teste("Registro e resumo estragados são recusados, sem erro", () => {
    for (const ruim of [null, undefined, 3, "x", {}, { id: "" }, { id: "a", criada: 1 }, { id: "a", criada: "1", mudada: 2 }, { id: 5, criada: 1, mudada: 2 }]) {
        igual(lerRegistro(ruim), null, JSON.stringify(ruim));
        igual(lerResumo(ruim), null, "resumo " + JSON.stringify(ruim));
    }
    const bom = resumirPartida(criarRegistro(), partidaCom([4, 4]), ANA_E_BIA, null);
    igual(JSON.stringify(lerResumo(bom)), JSON.stringify(bom), "o bom volta igual");
    igual(lerResumo({ ...bom, tamanho: 7 }), null, "tamanho");
    igual(lerResumo({ ...bom, situacao: "?" }), null, "situação");
    igual(lerResumo({ ...bom, jogadores: "?" })?.jogadores[PRETO].nome, "", "jogadores voltam ao padrão");
    igual(new Set(Array.from({ length: 500 }, () => criarRegistro().id)).size, 500, "ids não se repetem");
});

// ---------------------------------------------------------------
// O banco
// ---------------------------------------------------------------

await teste("Banco: guarda, lista da mais nova para a mais antiga, lê, troca e apaga", async () => {
    const nome = "jogoDeGo.teste.banco";
    await apagarBanco(nome);
    const biblioteca = new Biblioteca();
    igual(await biblioteca.guardar(resumirPartida(criarRegistro(), partidaCom([4, 4]), ANA_E_BIA, null), "x"), false, "fechada, não guarda");
    igual(biblioteca.disponivel, false, "nem está disponível");
    igual(await biblioteca.abrir(nome), true, "abre");
    try {
        /** @param {string} id @param {number} mudada @param {Jogo} jogo */
        const resumo = (id, mudada, jogo) => resumirPartida({ id, criada: 1, mudada }, jogo, ANA_E_BIA, null);
        // Sem esperar uma pela outra, como no jogo.
        await Promise.all([
            biblioteca.guardar(resumo("a", 10, partidaCom([4, 4])), "A1"),
            biblioteca.guardar(resumo("b", 20, partidaCom([4, 4])), "B1"),
            biblioteca.guardar(resumo("a", 30, partidaCom([4, 4], [2, 2])), "A2")
        ]);
        const ids = async () => (await biblioteca.listar())?.map(({ id, lances }) => id + lances).join(" ");
        igual(await ids(), "a2 b1", "ordem, uma vez cada");
        igual(await biblioteca.ler("a"), "A2", "a última versão");
        igual(await biblioteca.guardar(resumo("a", 25, partidaCom([4, 4])), "velha"), true, "versão mais velha");
        igual(await biblioteca.ler("a"), "A2", "não passa por cima da mais nova");
        igual(await biblioteca.ler("z"), null, "a que não existe");
        igual(await biblioteca.apagar("a"), true, "apaga");
        igual(await ids(), "b1", "só ela");
        igual(await biblioteca.ler("a"), null, "por inteiro");
    } finally {
        await biblioteca.fechar();
        await apagarBanco(nome);
    }
    igual(await biblioteca.listar(), null, "fechada, não lista");
    igual(await biblioteca.apagar("b"), false, "nem apaga");
});

/**
 * As conexões que esta janela usar daqui em diante, para o teste derrubar.
 * @param {any} janela
 */
function vigiarConexoes(janela) {
    const { prototype } = janela.IDBDatabase;
    const { transaction } = prototype;
    /** @type {Set<IDBDatabase>} */
    const conexoes = new Set();
    prototype.transaction = function(/** @type {any[]} */ ...dados) {
        conexoes.add(this);
        return transaction.apply(this, dados);
    };
    return {
        /** Fecha as usadas, com o aviso que o navegador dá ou sem a biblioteca saber. */
        derrubar: (avisando = false) => {
            conexoes.forEach(conexao => {
                conexao.close();
                if (avisando) {
                    conexao.dispatchEvent(new Event("close"));
                }
            });
            conexoes.clear();
        },
        parar: () => { prototype.transaction = transaction; }
    };
}

await teste("Banco: a conexão que cai, com ou sem aviso, volta sozinha; fechada de propósito, não", async () => {
    const nome = "jogoDeGo.teste.queda";
    await apagarBanco(nome);
    const biblioteca = new Biblioteca();
    const conexoes = vigiarConexoes(window);
    /** @param {string} id */
    const guardar = id => biblioteca.guardar(resumirPartida({ id, criada: 1, mudada: 1 }, partidaCom([4, 4]), ANA_E_BIA, null), id);
    try {
        await biblioteca.abrir(nome);
        igual(await guardar("a"), true, "guarda");
        conexoes.derrubar();
        igual(await guardar("b"), true, "guarda depois da queda");
        conexoes.derrubar();
        igual((await biblioteca.listar())?.length, 2, "lista depois da queda");
        conexoes.derrubar();
        igual(await biblioteca.ler("a"), "a", "lê depois da queda");
        conexoes.derrubar();
        igual((await Promise.all([biblioteca.apagar("a"), guardar("c"), guardar("d")])).join(), "true,true,true", "várias ao mesmo tempo");
        igual((await biblioteca.listar())?.length, 3, "nada se perdeu");
        conexoes.derrubar(true);
        igual(biblioteca.disponivel, true, "com aviso, segue disponível: a próxima operação reabre");
        igual(await guardar("f"), true, "guarda depois da queda com aviso");
        igual((await biblioteca.listar())?.length, 4, "e lista");
        await biblioteca.fechar();
        igual(await guardar("e"), false, "fechada de propósito, não reabre");
    } finally {
        conexoes.parar();
        await biblioteca.fechar();
        await apagarBanco(nome);
    }
});

// ---------------------------------------------------------------
// A página de verdade, num iframe com um banco só dela
// ---------------------------------------------------------------

const BANCO_DA_PAGINA = "jogoDeGo.teste.pagina";

/**
 * @typedef {object} Pagina
 * @property {any} app
 * @property {any} modulos Os módulos da página, pelo nome.
 * @property {(id: string) => any} pegar
 * @property {(id: string) => void} clicar
 * @property {(linha: number, coluna: number) => void} jogarEm
 * @property {() => Promise<string[]>} lista Abre "Minhas partidas" e devolve os textos.
 * @property {(indice: number, qual: 0 | 1) => void} botaoDaLista 0 = Continuar ou Rever; 1 = Apagar.
 * @property {(tamanho: number, jogadores: any, computador?: any) => void} comecar
 */

/**
 * Abre o index.html com o localStorage como está.
 * @param {(pagina: Pagina) => void | Promise<void>} funcao
 * @param {string | null} [banco]
 */
async function naPagina(funcao, banco = BANCO_DA_PAGINA) {
    const quadro = document.createElement("iframe");
    quadro.style.cssText = "width: 1280px; height: 900px";
    if (banco !== null) {
        quadro.dataset.banco = banco;
    }
    quadro.src = new URL("../index.html", import.meta.url).href;
    /** @type {string[]} */
    const erros = [];
    /** @type {any} */
    let modulos;
    try {
        await new Promise(resolver => {
            quadro.onload = resolver;
            document.body.append(quadro);
        });
        const janela = /** @type {any} */ (quadro.contentWindow);
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        janela.addEventListener("unhandledrejection", (/** @type {PromiseRejectionEvent} */ evento) => erros.push(String(evento.reason)));
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const nomes = ["app", "tela", "biblioteca", "salvar", "revisao", "regras", "telalicoes"]; const m = await Promise.all(nomes.map(nome => import(`./js/${nome}.js`))); window.doTeste = Object.fromEntries(nomes.map((nome, i) => [nome, m[i]]));';
        janela.document.head.append(script);
        await esperarAte(() => janela.doTeste !== undefined, "os módulos da página");
        modulos = janela.doTeste;
        const { app } = modulos.app;
        /** @param {string} id */
        const pegar = id => janela.document.getElementById(id);
        janela.document.dispatchEvent(new janela.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        if (banco !== null) {
            await esperarAte(() => modulos.biblioteca.biblioteca.disponivel, "o banco abrir");
        }
        await funcao({
            app, modulos, pegar,
            clicar: id => pegar(id).click(),
            jogarEm: (linha, coluna) => {
                const { left, top, width } = pegar("tabuleiro").getBoundingClientRect();
                /** @param {number} indice */
                const px = indice => modulos.tela.posicaoEmPixels(indice) * width / modulos.tela.LADO_ARTE;
                pegar("tabuleiro").dispatchEvent(new janela.MouseEvent("click", { clientX: left + px(coluna), clientY: top + px(linha), bubbles: true }));
            },
            lista: async () => {
                modulos.tela.mostrarTelaNovoJogo();
                pegar("listaPartidas").replaceChildren();
                pegar("botaoMinhasPartidas").click();
                await esperarAte(() => pegar("listaPartidas").children.length > 0 || pegar("mensagemBiblioteca").textContent !== "", "a lista");
                return [...pegar("listaPartidas").children].map(item => [...item.querySelectorAll("p")].slice(0, 2).map(p => p.textContent).join(" | "));
            },
            botaoDaLista: (indice, qual) => pegar("listaPartidas").children[indice].querySelectorAll("button")[qual].click(),
            comecar: (tamanho, jogadores, computador = null) => {
                app.jogadores = computador === null ? jogadores : app.jogadores;
                modulos.tela.comecarPartida(tamanho, computador);
            }
        });
        igual(erros.join("; "), "", "sem erros na página");
    } finally {
        await modulos?.biblioteca.biblioteca.fechar();
        quadro.remove();
    }
}

/** Um teste com o localStorage e o banco vazios, devolvidos no fim. @param {string} nome @param {() => Promise<void>} funcao */
const testeLimpo = (nome, funcao) => teste(nome, async () => {
    const antes = Object.entries(localStorage);
    localStorage.clear();
    await apagarBanco(BANCO_DA_PAGINA);
    try {
        await funcao();
    } finally {
        localStorage.clear();
        antes.forEach(([chave, valor]) => localStorage.setItem(chave, valor));
        await apagarBanco(BANCO_DA_PAGINA);
    }
});

await testeLimpo("Página: a partida salva antiga abre, com os nomes dela, e entra na lista uma vez só", async () => {
    localStorage.setItem("jogoDeGo.jogadores", JSON.stringify(ANA_E_BIA));
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo: partidaCom([4, 4], [2, 2]) }));
    await naPagina(async ({ lista, pegar }) => {
        igual((await lista()).join(";"), "Ana (Preto) x Bia (Branco) | Em andamento, vez do Preto", "na lista");
        igual(pegar("textoOutraPartida").textContent.includes("continua em Minhas partidas"), true, "o aviso muda");
    });
    // Abrir de novo e continuar não repete.
    await naPagina(async ({ app, clicar, jogarEm, lista }) => {
        clicar("botaoContinuarSalva");
        igual(app.jogo.lances.length, 2, "abre");
        jogarEm(6, 6);
        igual((await lista()).join(";"), "Ana (Preto) x Bia (Branco) | Em andamento, vez do Branco", "a mesma, com o lance novo");
    });
});

await testeLimpo("Página: duas partidas em andamento não se misturam, nem os nomes", async () => {
    await naPagina(async ({ app, botaoDaLista, comecar, jogarEm, lista }) => {
        comecar(9, ANA_E_BIA);
        igual((await lista()).length, 0, "sem lance, não entra");
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        comecar(13, CAIO_E_DUDA);
        jogarEm(3, 3);
        jogarEm(9, 9);
        igual((await lista()).join(";"), "Caio (Preto) x Duda (Branco) | Em andamento, vez do Preto;Ana (Preto) x Bia (Branco) | Em andamento, vez do Branco", "as duas");
        botaoDaLista(1, 0);
        await esperarAte(() => app.jogo.tamanho === 9, "abrir a primeira");
        igual(app.jogo.lances.length, 1, "os lances dela");
        igual(app.jogadores[PRETO].nome + app.jogadores[PRETO].personagem, "Anamonge", "e os jogadores");
        igual((await lista())[0].startsWith("Caio"), true, "só abrir não muda a data");
        botaoDaLista(1, 0);
        jogarEm(2, 2);
        igual((await lista()).join(";"), "Ana (Preto) x Bia (Branco) | Em andamento, vez do Preto;Caio (Preto) x Duda (Branco) | Em andamento, vez do Preto", "jogar muda só ela");
    });
    // Recarregou: a salva é a última, com os nomes dela.
    await naPagina(({ app, clicar }) => {
        clicar("botaoContinuarSalva");
        igual(app.jogadores[PRETO].nome, "Ana", "nomes depois de recarregar");
        igual(app.jogo.lances.length, 2, "e os lances");
    });
});

await testeLimpo("Página: contra o computador, guarda e continua com a cor, o nível e o nome", async () => {
    await naPagina(async ({ app, botaoDaLista, comecar, jogarEm, lista, modulos }) => {
        comecar(9, null, { cor: BRANCO, nivel: 2, jogadores: ANA_E_BIA });
        jogarEm(4, 4);
        // A resposta dele, sem os Workers: o Chrome sem janela trava se a
        // página some com um deles começando. (Ele jogando de verdade numa
        // partida reaberta está nos testes da 19a2.)
        igual(modulos.regras.jogar(app.jogo, 2, 2), "", "a resposta do computador");
        modulos.tela.atualizarTudo();
        comecar(9, CAIO_E_DUDA);
        jogarEm(4, 4);
        const textos = await lista();
        const qual = textos.findIndex(texto => texto.startsWith("Ana (Preto) x Computador, nível 2 (Branco)"));
        igual(qual >= 0, true, textos.join(";"));
        botaoDaLista(qual, 0);
        await esperarAte(() => app.computador !== null, "abrir");
        igual(app.computador.nivel + app.computador.jogadores[PRETO].nome, "2Ana", "nível e nome");
    });
});

await testeLimpo("Página: a terminada abre na revisão e jogar dela começa outra, sem mudar a original", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        clicar("botaoDesistir");
        clicar("botaoConfirmarDesistir");
        igual(localStorage.getItem(CHAVE_PARTIDA_SALVA), null, "não há o que continuar");
        const fim = "Ana (Preto) x Bia (Branco) | Branco venceu: Preto desistiu";
        igual((await lista()).join(";"), fim, "na lista");
        await esperarAte(() => localStorage.getItem(CHAVE_PARTIDA_PENDENTE) === null, "a pendente sair");
        botaoDaLista(0, 0);
        await esperarAte(() => app.revisao !== null, "a revisão");
        igual(pegar("mensagem").textContent, "Ana (Preto) x Bia (Branco). Branco venceu: Preto desistiu.", "diz o resultado");
        clicar("botaoSairRevisao");
        igual(pegar("telaBiblioteca").hidden, false, "sair volta à lista");
        await lista();
        app.jogadores = CAIO_E_DUDA;
        botaoDaLista(0, 0);
        await esperarAte(() => app.revisao !== null, "a revisão de novo");
        clicar("botaoRevisaoAvancar");
        clicar("botaoJogarDaqui");
        igual(pegar("painelConfirmar").open, false, "nada se perde: não pergunta");
        igual(app.jogadores[PRETO].nome, "Ana", "com os jogadores dela");
        jogarEm(6, 6);
        igual((await lista()).join(";"), `Ana (Preto) x Bia (Branco) | Em andamento, vez do Preto;${fim}`, "duas partidas");
    });
});

await testeLimpo("Página: rever a que acabou de terminar e jogar de um lance também começa outra", async () => {
    await naPagina(async ({ clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        clicar("botaoDesistir");
        clicar("botaoConfirmarDesistir");
        clicar("botaoRevisar");
        clicar("botaoRevisaoVoltar");
        clicar("botaoJogarDaqui");
        igual(pegar("painelConfirmar").open, false, "não pergunta");
        igual((await lista()).length, 2, "a original fica");
        // Já na partida em andamento, corta os lances dela, com pergunta.
        clicar("botaoVoltarBiblioteca");
        clicar("botaoCancelarNovoJogo");
        jogarEm(6, 6);
        clicar("botaoRevisar");
        clicar("botaoRevisaoVoltar");
        clicar("botaoJogarDaqui");
        igual(pegar("textoConfirmar").textContent.includes("será apagado"), true, "pergunta");
        clicar("botaoConfirmarSim");
        igual((await lista()).length, 2, "e continua a mesma");
    });
});

await testeLimpo("Página: apagar pede confirmação e tira também a partida aberta e a salva", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, CAIO_E_DUDA);
        jogarEm(4, 4);
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        // Pelo nome: no mesmo milissegundo, a ordem das duas não é certa.
        const caio = (await lista()).findIndex(texto => texto.startsWith("Caio"));
        botaoDaLista(caio, 1);
        igual(pegar("painelConfirmar").open, true, "pergunta");
        clicar("botaoConfirmarNao");
        igual((await lista()).length, 2, "Cancelar não apaga");
        botaoDaLista(caio, 1);
        clicar("botaoConfirmarSim");
        await esperarAte(() => pegar("listaPartidas").children.length === 1, "apagar a outra");
        igual(app.jogo !== null && localStorage.getItem(CHAVE_PARTIDA_SALVA) !== null, true, "a aberta fica");
        botaoDaLista(0, 1);
        clicar("botaoConfirmarSim");
        await esperarAte(() => pegar("listaPartidas").children.length === 0, "apagar a aberta");
        igual(app.jogo, null, "sai do tabuleiro");
        igual(localStorage.getItem(CHAVE_PARTIDA_SALVA), null, "e da salva");
        clicar("botaoVoltarBiblioteca");
        igual(pegar("botaoCancelarNovoJogo").hidden && pegar("avisoPartidaSalva").hidden, true, "nada para voltar");
    });
    await naPagina(async ({ lista }) => igual((await lista()).length, 0, "não volta ao recarregar"));
});

await testeLimpo("Página: a conexão cai no meio da partida, e começar outra não perde os lances da primeira", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        const conexoes = vigiarConexoes(pegar("tabuleiro").ownerDocument.defaultView);
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        comecar(9, CAIO_E_DUDA);
        jogarEm(4, 4);
        await lista();
        clicar("botaoVoltarBiblioteca");
        clicar("botaoCancelarNovoJogo");
        conexoes.derrubar();
        jogarEm(2, 2);
        jogarEm(6, 6);
        comecar(13, ANA_E_BIA);
        jogarEm(3, 3);
        const caio = (await lista()).findIndex(texto => texto.startsWith("Caio"));
        botaoDaLista(caio, 0);
        await esperarAte(() => app.jogo.tamanho === 9, "abrir a primeira");
        igual(app.jogo.lances.length, 3, "com todos os lances");
    });
});

await testeLimpo("Página: a conexão cai com aviso, e jogar de um lance da terminada não a corta", async () => {
    await naPagina(async ({ app, clicar, comecar, jogarEm, lista, pegar }) => {
        const conexoes = vigiarConexoes(pegar("tabuleiro").ownerDocument.defaultView);
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        clicar("botaoDesistir");
        clicar("botaoConfirmarDesistir");
        await lista();
        clicar("botaoVoltarBiblioteca");
        clicar("botaoCancelarNovoJogo");
        conexoes.derrubar(true);
        clicar("botaoRevisar");
        clicar("botaoRevisaoInicio");
        clicar("botaoRevisaoAvancar");
        clicar("botaoJogarDaqui");
        igual(pegar("painelConfirmar").open, false, "nada se perde: não pergunta");
        jogarEm(6, 6);
        igual(app.jogo.lances.length, 2, "joga dali");
        const textos = await lista();
        igual(textos.length, 2, "as duas na lista");
        igual(textos.some(texto => texto.includes("desistiu")), true, "e a terminada como estava");
    });
});

await testeLimpo("Página: Continuar avisa antes de perder a partida contra o Mestre", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, modulos, pegar }) => {
        const pergunta = () => pegar("painelConfirmar").open;
        comecar(13, ANA_E_BIA);
        jogarEm(4, 4);
        modulos.telalicoes.comecarPartidaDoMestre("aprendiz");
        // Os dois lances sem os Workers, como na partida contra o computador.
        igual(modulos.regras.jogar(app.jogo, 2, 2) + modulos.regras.jogar(app.jogo, 6, 6), "", "lances contra o Mestre");
        await lista();
        botaoDaLista(0, 0);
        await esperarAte(pergunta, "a pergunta");
        igual(pegar("textoConfirmar").textContent.includes("contra o Mestre"), true, "diz o que se perde");
        clicar("botaoConfirmarNao");
        igual(app.partidaDoMestre !== null && app.jogo.lances.length === 2 && !pegar("telaBiblioteca").hidden, true, "Cancelar não muda nada");
        botaoDaLista(0, 0);
        await esperarAte(pergunta, "a pergunta de novo");
        clicar("botaoConfirmarSim");
        igual(app.partidaDoMestre === null && app.jogo.tamanho === 13 && pegar("telaBiblioteca").hidden, true, "Sim abre a outra");
        // Sem lances, não há o que perder.
        modulos.telalicoes.comecarPartidaDoMestre("aprendiz");
        await lista();
        botaoDaLista(0, 0);
        await esperarAte(() => app.jogo.tamanho === 13, "abrir direto");
        igual(pergunta(), false, "sem lances, não pergunta");
    });
});

await testeLimpo("Página: a pergunta de apagar recebe o foco, em Cancelar, e o devolve", async () => {
    await naPagina(async ({ botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        const apagar = pegar("listaPartidas").querySelectorAll("button")[1];
        apagar.focus();
        botaoDaLista(0, 1);
        const pagina = apagar.ownerDocument;
        igual(pagina.activeElement?.id, "botaoConfirmarNao", "o foco vai para a pergunta");
        igual(pegar("painelConfirmar").matches(":modal"), true, "e a lista atrás não responde");
        clicar("botaoConfirmarNao");
        igual(pagina.activeElement === apagar, true, "e volta para o botão");
    });
});

await testeLimpo("Página: o que ficou só no localStorage chega à lista na próxima abertura", async () => {
    const registro = { id: "x", criada: 1, mudada: 2 };
    const jogo = partidaCom([4, 4]);
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ registro, versao: 1, jogo, computador: null, jogadores: ANA_E_BIA }));
    await naPagina(async ({ lista }) => igual((await lista()).length, 1, "entra"));
    // A página fechou antes de gravar o 2º lance e o fim da outra.
    jogar(jogo, 2, 2);
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ registro: { ...registro, mudada: 3 }, versao: 1, jogo, computador: null, jogadores: ANA_E_BIA }));
    const terminada = partidaCom([4, 4]);
    desistir(terminada, BRANCO);
    localStorage.setItem(CHAVE_PARTIDA_PENDENTE, JSON.stringify([JSON.stringify({ registro: { id: "y", criada: 1, mudada: 1 }, versao: 1, jogo: { ...terminada, historico: [] }, computador: null, jogadores: CAIO_E_DUDA })]));
    await naPagina(async ({ lista }) => {
        igual((await lista()).join(";"), "Ana (Preto) x Bia (Branco) | Em andamento, vez do Preto;Caio (Preto) x Duda (Branco) | Preto venceu: Branco desistiu", "as duas em dia");
        igual(localStorage.getItem(CHAVE_PARTIDA_PENDENTE), null, "a gaveta da pendente se esvazia");
    });
});

await testeLimpo("Página: sem IndexedDB, o jogo salva e continua como antes, sem o botão", async () => {
    await naPagina(async ({ comecar, jogarEm, pegar }) => {
        igual(pegar("botaoMinhasPartidas").hidden, true, "sem o botão");
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        igual(lerPartidaEmTexto(localStorage.getItem(CHAVE_PARTIDA_SALVA) ?? "")?.jogo.lances.length, 1, "salva");
    }, null);
    await naPagina(({ app, clicar, pegar }) => {
        igual(pegar("textoOutraPartida").textContent.includes("será substituída"), true, "o aviso de antes");
        clicar("botaoContinuarSalva");
        igual(app.jogo.lances.length, 1, "e continua");
    }, null);
});

export const resultado = { passou, falhou };
