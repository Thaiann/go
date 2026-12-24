// @ts-check
// testador-19b1.js - Testes da etapa 19b1 (biblioteca de partidas) escritos
// pelo subagente testador: gravação que falha, duas abas, dados estragados e
// cliques no meio de uma gravação. Só usa um banco de teste, apagado no fim.
// P2 ou P3 no nome é a gravidade do achado; sem isso, é caso que resistiu.
// Os ajudantes são cópia dos de testes-etapa-19b1.js (que não os exporta).

import { LICOES } from "../js/licoes.js";
import { lerJogadores } from "../js/personagens.js";
import { BRANCO, PRETO, criarJogo, desistir, jogar } from "../js/regras.js";
import { CHAVE_PARTIDA_PENDENTE, CHAVE_PARTIDA_SALVA } from "../js/salvar.js";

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
            await Promise.all(Array.from({ length: 12 }, async () => (await fetch(import.meta.url, { cache: "no-store" })).text()));
        }
    })();
    try {
        await funcao();
        item.className = "passou";
        item.textContent = "OK - [testador 19b1] " + nome;
        passou++;
    } catch (erro) {
        item.className = "falhou";
        item.textContent = "FALHOU - [testador 19b1] " + nome + ": " + (erro instanceof Error ? erro.message : String(erro));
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

const BANCO_DA_PAGINA = "jogoDeGo.teste.testador";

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
        // Sem animações nem música: elas gastam o tempo da página (rodar-testes.ps1).
        janela.requestAnimationFrame = () => 0;
        janela.setTimeout = () => 0;
        janela.addEventListener("error", (/** @type {ErrorEvent} */ evento) => erros.push(evento.message));
        janela.addEventListener("unhandledrejection", (/** @type {PromiseRejectionEvent} */ evento) => erros.push(String(evento.reason)));
        const script = janela.document.createElement("script");
        script.type = "module";
        script.textContent = 'const nomes = ["app", "tela", "biblioteca", "salvar", "revisao", "regras"]; const m = await Promise.all(nomes.map(nome => import(`./js/${nome}.js`))); window.doTeste = Object.fromEntries(nomes.map((nome, i) => [nome, m[i]]));';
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

/** @param {Pagina} pagina */
const janelaDe = ({ pegar }) => pegar("tabuleiro").ownerDocument.defaultView;

/** Desiste pela tela. @param {Pagina} pagina */
function desistirNaTela({ clicar }) {
    clicar("botaoDesistir");
    clicar("botaoConfirmarDesistir");
}

/** Da lista de volta ao tabuleiro. @param {Pagina} pagina */
function voltarAoTabuleiro({ clicar }) {
    clicar("botaoVoltarBiblioteca");
    clicar("botaoCancelarNovoJogo");
}

/**
 * As gravações passam a falhar como na falta de espaço: a transação é
 * abortada. Devolve a função que conserta.
 * @param {Pagina} pagina
 */
function quebrarGravacao(pagina) {
    const { prototype } = janelaDe(pagina).IDBObjectStore;
    const { put } = prototype;
    prototype.put = function(/** @type {any[]} */ ...dados) {
        const pedido = put.apply(this, dados);
        if (this.name === "partidas") { // o último put da gravação
            this.transaction.abort();
        }
        return pedido;
    };
    return () => { prototype.put = put; };
}

/** Umas voltas pela rede, para o que está no meio terminar. */
async function respirar() {
    for (let i = 0; i < 4; i++) {
        await (await fetch(import.meta.url, { cache: "no-store" })).text();
    }
}

const ANA_X_BIA = "Ana (Preto) x Bia (Branco)";
const CAIO_X_DUDA = "Caio (Preto) x Duda (Branco)";

// ---------------------------------------------------------------
// Gravação que falha
// ---------------------------------------------------------------

await testeLimpo("P2 gravação falha no meio e no fim: a partida terminada não se perde", async () => {
    await naPagina(async pagina => {
        const { comecar, jogarEm, lista, modulos } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        igual((await lista()).length, 1, "o 1º lance entrou");
        voltarAoTabuleiro(pagina);
        quebrarGravacao(pagina);
        jogarEm(2, 2);
        await esperarAte(() => !modulos.biblioteca.biblioteca.disponivel, "a gravação falhar");
        desistirNaTela(pagina);
        await respirar();
    });
    await naPagina(async ({ lista }) => igual((await lista()).join(";"), `${ANA_X_BIA} | Branco venceu: Preto desistiu`, "na próxima abertura"));
});

await testeLimpo("P2 banco fechado pelo navegador no meio: a partida terminada não se perde", async () => {
    await naPagina(async pagina => {
        const { comecar, jogarEm, lista, modulos } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        voltarAoTabuleiro(pagina);
        await modulos.biblioteca.biblioteca.fechar(); // o mesmo que o onclose faz
        jogarEm(2, 2);
        desistirNaTela(pagina);
        await respirar();
    });
    await naPagina(async ({ lista }) => igual((await lista()).join(";"), `${ANA_X_BIA} | Branco venceu: Preto desistiu`, "na próxima abertura"));
});

await testeLimpo("P2 pendente única: terminar a 2ª partida não apaga a 1ª, que ainda esperava", async () => {
    await naPagina(async pagina => {
        const { comecar, jogarEm, lista, modulos } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        voltarAoTabuleiro(pagina);
        const consertar = quebrarGravacao(pagina);
        desistirNaTela(pagina);
        await esperarAte(() => !modulos.biblioteca.biblioteca.disponivel, "a gravação falhar");
        igual(localStorage.getItem(CHAVE_PARTIDA_PENDENTE)?.includes("Ana"), true, "a 1ª espera na gaveta");
        consertar(); // a falha foi passageira
        comecar(9, CAIO_E_DUDA);
        jogarEm(4, 4);
        await esperarAte(() => modulos.biblioteca.biblioteca.disponivel, "voltar a gravar");
        desistirNaTela(pagina);
        await respirar();
    });
    await naPagina(async ({ lista }) => {
        const fim = "Preto venceu: Branco desistiu";
        igual((await lista()).sort().join(";"), `${ANA_X_BIA} | ${fim};${CAIO_X_DUDA} | ${fim}`, "as duas terminadas");
    });
});

await testeLimpo("Gravação que falha só na terminada: a próxima abertura termina de guardar", async () => {
    await naPagina(async pagina => {
        const { comecar, jogarEm, lista, modulos } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        voltarAoTabuleiro(pagina);
        quebrarGravacao(pagina);
        desistirNaTela(pagina);
        await esperarAte(() => !modulos.biblioteca.biblioteca.disponivel, "a gravação falhar");
    });
    await naPagina(async ({ lista }) => igual((await lista()).join(";"), `${ANA_X_BIA} | Preto venceu: Branco desistiu`, "terminada, uma vez"));
});

// ---------------------------------------------------------------
// Duas abas com o mesmo banco
// ---------------------------------------------------------------

await testeLimpo("P2 duas abas: um lance na aba atrasada não apaga a partida que terminou na outra", async () => {
    await naPagina(async abaA => {
        abaA.comecar(9, ANA_E_BIA);
        abaA.jogarEm(4, 4);
        await abaA.lista();
        voltarAoTabuleiro(abaA);
        await naPagina(async abaB => {
            abaB.clicar("botaoContinuarSalva");
            for (const [linha, coluna] of [[2, 2], [6, 6], [2, 6], [6, 2]]) {
                abaA.jogarEm(linha, coluna);
            }
            desistirNaTela(abaA);
            const terminada = `${ANA_X_BIA} | Preto venceu: Branco desistiu`;
            igual((await abaA.lista()).join(";"), terminada, "terminou na aba A");
            // O relógio da página de teste pode estar parado: a aba B joga depois.
            const depois = Date.now() + 60000;
            janelaDe(abaB).Date.now = () => depois;
            abaB.jogarEm(3, 3);
            const textos = await abaB.lista();
            igual(textos.includes(terminada), true, `a terminada continua na lista, que ficou "${textos.join(";")}"`);
            await respirar();
            igual((await abaB.lista()).sort().join(";"), [terminada, `${ANA_X_BIA} | Em andamento, vez do Preto`].sort().join(";"), "a da aba B vira outra");
            voltarAoTabuleiro(abaB);
            abaB.jogarEm(6, 6);
            await respirar();
            igual((await abaB.lista()).length, 2, "e continua uma só");
        });
    });
});

await testeLimpo("P2 duas abas: a partida apagada numa não volta porque a outra só a mostrou de novo", async () => {
    await naPagina(async abaA => {
        abaA.comecar(9, ANA_E_BIA);
        abaA.jogarEm(4, 4);
        await abaA.lista();
        voltarAoTabuleiro(abaA);
        await naPagina(async abaB => {
            igual((await abaB.lista()).length, 1, "a aba B vê a partida");
            abaB.botaoDaLista(0, 1);
            abaB.clicar("botaoConfirmarSim");
            await esperarAte(() => abaB.pegar("listaPartidas").children.length === 0, "apagar");
        });
        // Na aba A, sem jogar nada: sai e volta ao tabuleiro.
        abaA.clicar("botaoNovoJogo");
        abaA.clicar("botaoCancelarNovoJogo");
    });
    await naPagina(async ({ lista }) => igual((await lista()).join(";"), "", "ao recarregar, continua apagada"));
});

// ---------------------------------------------------------------
// Apagar e recomeçar, e cliques no meio de uma gravação
// ---------------------------------------------------------------

await testeLimpo("P2 jogar daqui, apagar e jogar daqui de novo: a partida nova entra na lista", async () => {
    await naPagina(async pagina => {
        const { botaoDaLista, clicar, comecar, jogarEm, lista, pegar } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        desistirNaTela(pagina);
        const jogarDaTerminada = async () => {
            const qual = (await lista()).findIndex(texto => texto.includes("desistiu"));
            botaoDaLista(qual, 0);
            await esperarAte(() => pagina.app.revisao !== null, "a revisão");
            clicar("botaoRevisaoAvancar");
            clicar("botaoJogarDaqui");
        };
        await jogarDaTerminada();
        const textos = await lista();
        igual(textos.length, 2, "a 1ª vez entra");
        botaoDaLista(textos.findIndex(texto => texto.includes("andamento")), 1);
        clicar("botaoConfirmarSim");
        await esperarAte(() => pegar("listaPartidas").children.length === 1, "apagar");
        await jogarDaTerminada();
        igual((await lista()).length, 2, "a 2ª vez também");
    });
});

await testeLimpo("P3 Apagar a aberta e clicar logo em Voltar: não sobra 'Voltar para a partida' que quebra", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        botaoDaLista(0, 1);
        clicar("botaoConfirmarSim");
        clicar("botaoVoltarBiblioteca"); // antes de o banco responder
        igual(pegar("telaBiblioteca").hidden, false, "o clique adiantado não vale");
        await esperarAte(() => app.jogo === null, "apagar");
        await respirar();
        clicar("botaoVoltarBiblioteca");
        igual(pegar("botaoCancelarNovoJogo").hidden, true, "o botão de voltar para a partida some");
    });
});

await testeLimpo("P3 Apagar a aberta e clicar logo em Continuar: não fica o tabuleiro sem partida", async () => {
    await naPagina(async ({ app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar }) => {
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        await lista();
        botaoDaLista(0, 1);
        clicar("botaoConfirmarSim");
        botaoDaLista(0, 0); // antes de o banco responder
        await respirar();
        igual(app.jogo === null && !pegar("areaJogo").hidden, false, "tabuleiro na tela sem partida");
    });
});

await testeLimpo("Clique duplo em Continuar e em Rever abre uma vez, sem erro", async () => {
    await naPagina(async pagina => {
        const { app, botaoDaLista, clicar, comecar, jogarEm, lista } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        desistirNaTela(pagina);
        comecar(13, CAIO_E_DUDA);
        jogarEm(3, 3);
        comecar(9, CAIO_E_DUDA);
        const caio = (await lista()).findIndex(texto => texto.startsWith("Caio"));
        botaoDaLista(caio, 0);
        botaoDaLista(caio, 0);
        await esperarAte(() => app.jogo.tamanho === 13, "continuar");
        await respirar();
        const ana = (await lista()).findIndex(texto => texto.startsWith("Ana"));
        botaoDaLista(ana, 0);
        botaoDaLista(ana, 0);
        await esperarAte(() => app.revisao !== null, "rever");
        await respirar();
        clicar("botaoSairRevisao");
        igual(app.jogo.tamanho + "/" + app.jogo.lances.length, "13/1", "a partida aberta volta");
        igual((await lista()).length, 2, "sem repetir");
    });
});

// ---------------------------------------------------------------
// Dados estragados e antigos
// ---------------------------------------------------------------

/**
 * Põe direto no banco uma partida terminada com o que "estragar" mudar.
 * @param {Pagina} pagina
 * @param {(resumo: any, partida: any) => void} estragar
 */
async function porEstragada({ modulos }, estragar) {
    const { biblioteca, resumirPartida } = modulos.biblioteca;
    const jogo = partidaCom([4, 4]);
    igual(desistir(jogo, BRANCO), "", "desistir");
    const registro = { id: "ruim", criada: 1, mudada: 1 };
    const resumo = resumirPartida(registro, jogo, CAIO_E_DUDA, null);
    const partida = { registro, versao: 1, jogo, computador: null, jogadores: CAIO_E_DUDA };
    estragar(resumo, partida);
    igual(await biblioteca.guardar(resumo, JSON.stringify(partida)), true, "pôr no banco");
}

await testeLimpo("P3 resumo com data impossível não derruba a lista inteira", async () => {
    await naPagina(async pagina => {
        pagina.comecar(9, ANA_E_BIA);
        pagina.jogarEm(4, 4);
        await porEstragada(pagina, resumo => { resumo.mudada = 1e300; });
        pagina.modulos.tela.mostrarTelaNovoJogo();
        pagina.clicar("botaoMinhasPartidas");
        await esperarAte(() => pagina.pegar("listaPartidas").children.length > 0 || pagina.pegar("mensagemBiblioteca").textContent !== "", "a lista");
        igual([...pagina.pegar("listaPartidas").children].some(item => item.textContent.includes("Ana")), true, "a partida boa aparece");
    });
});

await testeLimpo("P3 partida com lance estragado: Rever avisa em vez de deixar a tela vazia", async () => {
    await naPagina(async pagina => {
        await porEstragada(pagina, (_, partida) => { partida.jogo.lances = [null]; });
        igual((await pagina.lista()).length, 1, "na lista");
        pagina.botaoDaLista(0, 0);
        await esperarAte(() => pagina.pegar("mensagemBiblioteca").textContent !== "", "o aviso");
        const telas = ["telaBiblioteca", "areaJogo", "telaNovoJogo"].filter(id => !pagina.pegar(id).hidden).join();
        igual(telas + "/" + pagina.pegar("mensagemBiblioteca").textContent, "telaBiblioteca/Não deu para abrir esta partida. Recarregue a página e tente de novo.", "tela à vista e aviso");
    });
});

await testeLimpo("Partida com o texto estragado: avisa, fica na lista e dá para apagar", async () => {
    await naPagina(async pagina => {
        await porEstragada(pagina, (_, partida) => { partida.jogo.tabuleiro = "?"; });
        igual((await pagina.lista()).length, 1, "na lista");
        pagina.botaoDaLista(0, 0);
        await esperarAte(() => pagina.pegar("mensagemBiblioteca").textContent !== "", "o aviso");
        igual(pagina.pegar("telaBiblioteca").hidden, false, "continua na lista");
        pagina.botaoDaLista(0, 1);
        pagina.clicar("botaoConfirmarSim");
        await esperarAte(() => pagina.pegar("listaPartidas").children.length === 0, "apagar");
    });
});

await testeLimpo("Salva da v1 (lances e historico null nas cópias) entra e desfaz", async () => {
    const jogo = partidaCom([4, 4], [2, 2]);
    jogo.historico = /** @type {any} */ (jogo.historico.map(copia => ({ ...copia, historico: null, lances: null })));
    localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify({ versao: 1, jogo }));
    await naPagina(async ({ app, botaoDaLista, clicar, lista }) => {
        igual((await lista()).length, 1, "entra");
        botaoDaLista(0, 0);
        await esperarAte(() => app.jogo !== null, "abrir");
        clicar("botaoDesfazer");
        igual(app.jogo.lances.length + "/" + app.jogo.historico.length, "1/1", "desfaz");
        const textos = await lista();
        igual(textos.join(";").split(" | ")[1], "Em andamento, vez do Branco", "a lista acompanha, sem repetir");
    });
});

// ---------------------------------------------------------------
// Desfazer, relógio, lições e Mestre
// ---------------------------------------------------------------

await testeLimpo("Desfazer até zero e jogar de novo: a mesma partida, com o resumo em dia", async () => {
    await naPagina(async pagina => {
        const { clicar, comecar, jogarEm, lista, modulos } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        clicar("botaoDesfazer");
        clicar("botaoDesfazer");
        await lista();
        igual((await modulos.biblioteca.biblioteca.listar()).map((/** @type {any} */ { lances }) => lances).join(), "0", "resumo sem lances");
        voltarAoTabuleiro(pagina);
        jogarEm(6, 6);
        igual((await lista()).join(";"), `${ANA_X_BIA} | Em andamento, vez do Branco`, "uma só");
        voltarAoTabuleiro(pagina);
        desistirNaTela(pagina);
        clicar("botaoDesfazer"); // terminada não se desfaz
        igual((await lista()).join(";"), `${ANA_X_BIA} | Preto venceu: Branco desistiu`, "terminada continua terminada");
    });
});

await testeLimpo("Relógio que volta no tempo: o lance novo e a partida nova são guardados", async () => {
    await naPagina(async pagina => {
        const { app, comecar, jogarEm, lista } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        const antes = app.registro.mudada;
        janelaDe(pagina).Date.now = () => 1000;
        jogarEm(2, 2);
        igual(app.registro.mudada > antes, true, "a data só cresce");
        igual((await lista()).join(";"), `${ANA_X_BIA} | Em andamento, vez do Preto`, "com o 2º lance");
        comecar(9, CAIO_E_DUDA);
        jogarEm(4, 4);
        igual((await lista()).length, 2, "as duas");
    });
});

await testeLimpo("Lição e partida contra o Mestre no meio de uma guardada não mexem nela", async () => {
    // Todas as lições feitas: é o que libera a partida contra o Mestre.
    localStorage.setItem("jogoDeGo.licoesFeitas", JSON.stringify(LICOES.map(({ id }) => id)));
    await naPagina(async pagina => {
        const { app, botaoDaLista, clicar, comecar, jogarEm, lista, pegar } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        jogarEm(2, 2);
        const uma = `${ANA_X_BIA} | Em andamento, vez do Preto`;
        clicar("botaoNovoJogo");
        clicar("botaoLicoes");
        pegar("listaLicoes").querySelector("button").click();
        igual(app.licao !== null, true, "lição aberta");
        jogarEm(0, 0);
        clicar("botaoLicaoSair");
        clicar("botaoVoltarLicoes");
        igual((await lista()).join(";"), uma, "depois da lição");
        igual(app.jogo.lances.length, 2, "a aberta volta inteira");
        // Na vez do jogador: o Mestre não chega a pensar.
        pegar("caixaPartidaMestre").querySelector("button[data-nivel]").click();
        igual(app.partidaDoMestre !== null, true, "contra o Mestre");
        igual((await lista()).join(";"), uma, "a do Mestre não entra");
        botaoDaLista(0, 0);
        await esperarAte(() => app.partidaDoMestre === null, "continuar a guardada");
        igual(app.jogo.lances.length + app.jogadores[PRETO].nome, "2Ana", "inteira, com os nomes");
        jogarEm(6, 6);
        igual((await lista()).length, 1, "sem repetir");
    });
});

await testeLimpo("Mudar modo e nomes na escolha e voltar não mexe na partida aberta", async () => {
    await naPagina(async pagina => {
        const { app, clicar, comecar, jogarEm, lista, pegar } = pagina;
        comecar(9, ANA_E_BIA);
        jogarEm(4, 4);
        clicar("botaoNovoJogo");
        pegar("telaNovoJogo").querySelector("button[data-tamanho]").click();
        for (const seletor of ['[data-modo="computador"]', '[data-modo]:not([data-modo="computador"])']) {
            pegar("telaJogadores").querySelector(seletor).click();
        }
        pegar("nomePreto").value = "Zeca";
        clicar("botaoVoltarJogadores");
        clicar("botaoCancelarNovoJogo");
        jogarEm(2, 2);
        igual(app.jogadores[PRETO].nome, "Ana", "nome da aberta");
        igual((await lista()).join(";"), `${ANA_X_BIA} | Em andamento, vez do Preto`, "e da lista");
    });
});

export const resultado = { passou, falhou };
