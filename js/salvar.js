// =====================================================================
// salvar.js - Guardar a partida para não perdê-la.
// 1. Salvar automático: a cada mudança, a partida vai para o
//    localStorage (uma memória do navegador que sobrevive a F5, a fechar
//    o navegador e a desligar o computador). Ao abrir o jogo, a tela
//    "Novo jogo" pergunta se quer continuar a partida salva.
// 2. Exportar a partida para um arquivo .sgf e abrir um .sgf para
//    revisão (veja js/sgf.js e js/revisao.js).
// Precisa de regras.js, sgf.js e tela.js carregados antes.
// =====================================================================

// Nome da gaveta do localStorage onde a partida fica guardada.
var CHAVE_PARTIDA_SALVA = "jogoDeGo.partidaSalva";

// Versão do formato salvo. Se um dia o formato mudar, partidas salvas
// com uma versão antiga são ignoradas em vez de abrir errado.
var VERSAO_SALVAMENTO = 1;

// Guarda a partida atual no localStorage.
// Uma partida que acabou de vez (desistência ou contagem aceita pelos
// dois) não tem mais o que continuar: nesse caso o salvamento é apagado.
function salvarPartida() {
    if (jogo === null) {
        return;
    }
    try {
        if (jogo.motivoFim === "desistencia" || jogo.contagemConfirmada) {
            localStorage.removeItem(CHAVE_PARTIDA_SALVA);
            return;
        }
        var dados = { versao: VERSAO_SALVAMENTO, jogo: jogo };
        localStorage.setItem(CHAVE_PARTIDA_SALVA, JSON.stringify(dados));
    } catch (erro) {
        // Alguns navegadores bloqueiam o localStorage (por exemplo, em
        // janela anônima ou com o arquivo aberto direto do disco).
        // O jogo continua funcionando, só não salva.
    }
}

// Lê a partida salva. Devolve o jogo, ou null se não houver uma
// partida salva válida.
function lerPartidaSalva() {
    var texto = null;
    try {
        texto = localStorage.getItem(CHAVE_PARTIDA_SALVA);
    } catch (erro) {
        return null;
    }
    if (texto === null) {
        return null;
    }
    try {
        var dados = JSON.parse(texto);
        var salvo = dados.jogo;
        if (dados.versao !== VERSAO_SALVAMENTO || !salvo || !salvo.tabuleiro || !salvo.lances || !salvo.historico) {
            return null;
        }
        return salvo;
    } catch (erro) {
        return null;
    }
}

// Na tela "Novo jogo": se existe uma partida salva e nenhuma partida
// aberta agora, mostra o aviso com o botão "Continuar a partida salva".
function mostrarAvisoPartidaSalva() {
    var aviso = document.getElementById("avisoPartidaSalva");
    var salvo = null;
    if (jogo === null) {
        salvo = lerPartidaSalva();
    }
    if (salvo === null) {
        aviso.hidden = true;
        return;
    }
    var texto = "Você tem uma partida salva: tabuleiro " + salvo.tamanho + "x" + salvo.tamanho + ", " + salvo.lances.length + " lances";
    if (salvo.fim) {
        texto = texto + ", na contagem de pontos.";
    } else {
        texto = texto + ", vez do " + nomeDaCor(salvo.vez) + ".";
    }
    document.getElementById("textoPartidaSalva").textContent = texto;
    aviso.hidden = false;
}

// Botão "Continuar a partida salva".
function aoContinuarPartidaSalva() {
    var salvo = lerPartidaSalva();
    if (salvo === null) {
        mostrarAvisoPartidaSalva();
        return;
    }
    jogo = salvo;
    textoMensagem.textContent = "Partida salva carregada.";
    textoMensagem.className = "info";
    mostrarPartida();
}

// ---------------------------------------------------------------------
// Exportar e importar .sgf
// ---------------------------------------------------------------------

// Botão "Exportar .sgf": baixa a partida atual como arquivo.
function aoExportar() {
    var texto = gerarSgf(jogo);
    var arquivo = new Blob([texto], { type: "application/x-go-sgf" });
    var endereco = URL.createObjectURL(arquivo);
    var link = document.createElement("a");
    link.href = endereco;
    link.download = "partida-go-" + jogo.tamanho + "x" + jogo.tamanho + "-" + dataDeHojeSgf() + ".sgf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(endereco);
    textoMensagem.textContent = "Partida exportada para o arquivo " + link.download + " (na pasta de downloads).";
    textoMensagem.className = "info";
}

// Botão "Revisar partida de um arquivo .sgf" (tela inicial): abre a
// janela para escolher o arquivo.
function aoClicarRevisarArquivo() {
    var entrada = document.getElementById("arquivoSgf");
    entrada.value = ""; // permite escolher o mesmo arquivo de novo
    entrada.click();
}

// Mostra uma mensagem onde o jogador está olhando: na partida ou na
// tela "Novo jogo".
function mostrarMensagemSalvar(texto, classe) {
    if (areaJogo.hidden) {
        var mensagem = document.getElementById("mensagemNovoJogo");
        mensagem.textContent = texto;
        mensagem.className = classe;
    } else {
        textoMensagem.textContent = texto;
        textoMensagem.className = classe;
    }
}

// Depois de escolher o arquivo: lê o texto e abre a revisão dos lances
// (abrirRevisaoDeTexto fica em js/revisao.js).
function aoEscolherArquivoSgf(evento) {
    var arquivo = evento.target.files[0];
    if (!arquivo) {
        return;
    }
    var leitor = new FileReader();
    leitor.onload = function () {
        var motivo = abrirRevisaoDeTexto(String(leitor.result));
        if (motivo !== "") {
            mostrarMensagemSalvar("Não deu para abrir o arquivo: " + motivo, "");
        }
    };
    leitor.onerror = function () {
        mostrarMensagemSalvar("Não deu para ler o arquivo.", "");
    };
    leitor.readAsText(arquivo);
}

// Liga os botões quando a página termina de carregar.
// (Roda depois do iniciar() de tela.js, que foi registrado antes.)
window.addEventListener("load", function () {
    document.getElementById("botaoContinuarSalva").addEventListener("click", aoContinuarPartidaSalva);
    document.getElementById("botaoExportar").addEventListener("click", aoExportar);
    document.getElementById("botaoRevisarArquivo").addEventListener("click", aoClicarRevisarArquivo);
    document.getElementById("arquivoSgf").addEventListener("change", aoEscolherArquivoSgf);
});
