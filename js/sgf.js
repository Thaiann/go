// =====================================================================
// sgf.js - Exportar e importar partidas no formato SGF.
// SGF ("Smart Game Format") é o formato padrão de arquivos de Go: abre
// em qualquer programa de Go. Este arquivo só transforma texto em
// partida e partida em texto; não desenha nada e não mexe em arquivos.
// Precisa do regras.js carregado antes.
//
// Exemplo de SGF: (;GM[1]FF[4]SZ[9]KM[7.5];B[ee];W[cc];B[])
//   SZ = tamanho, KM = komi, B[..] = lance do preto, W[..] = do branco.
//   As coordenadas são duas letras: coluna e linha, "a" = primeira.
//   B[] (vazio) é um passe.
// =====================================================================

// Letras usadas nas coordenadas do SGF ("a" = 0, "b" = 1, ...).
var LETRAS_SGF = "abcdefghijklmnopqrstuvwxyz";

// Transforma (linha, coluna) em duas letras do SGF: primeiro a coluna.
function coordenadaSgf(linha, coluna) {
    return LETRAS_SGF.charAt(coluna) + LETRAS_SGF.charAt(linha);
}

// Data de hoje no formato AAAA-MM-DD (o SGF usa esse formato).
function dataDeHojeSgf() {
    var hoje = new Date();
    var mes = String(hoje.getMonth() + 1);
    var dia = String(hoje.getDate());
    if (mes.length < 2) {
        mes = "0" + mes;
    }
    if (dia.length < 2) {
        dia = "0" + dia;
    }
    return hoje.getFullYear() + "-" + mes + "-" + dia;
}

// Monta o resultado no formato do SGF, quando a partida já tem um:
// "B+R" = preto venceu por desistência, "W+3.5" = branco venceu por 3,5.
// Devolve "" se a partida ainda não tem resultado final.
function resultadoSgf(jogo) {
    var letra = "W";
    if (jogo.vencedor === PRETO) {
        letra = "B";
    }
    if (jogo.motivoFim === "desistencia") {
        return letra + "+R";
    }
    if (jogo.contagemConfirmada && jogo.resultado !== null) {
        return letra + "+" + jogo.resultado.diferenca;
    }
    return "";
}

// Gera o texto SGF da partida, com todos os lances na ordem.
function gerarSgf(jogo) {
    var texto = "(;GM[1]FF[4]CA[UTF-8]AP[Jogo de Go:1]";
    texto = texto + "SZ[" + jogo.tamanho + "]";
    texto = texto + "KM[" + KOMI + "]RU[Chinese]";
    texto = texto + "DT[" + dataDeHojeSgf() + "]";
    var resultado = resultadoSgf(jogo);
    if (resultado !== "") {
        texto = texto + "RE[" + resultado + "]";
    }

    for (var i = 0; i < jogo.lances.length; i++) {
        var lance = jogo.lances[i];
        var letraCor = "W";
        if (lance.cor === PRETO) {
            letraCor = "B";
        }
        if (lance.passe) {
            texto = texto + "\n;" + letraCor + "[]";
        } else {
            texto = texto + "\n;" + letraCor + "[" + coordenadaSgf(lance.linha, lance.coluna) + "]";
        }
    }
    return texto + ")\n";
}

// ---------------------------------------------------------------------
// Leitura do SGF
// ---------------------------------------------------------------------

// Lê o texto SGF e devolve a lista de "nós" da linha principal da
// partida. Cada nó é um objeto { PROPRIEDADE: [valores] }.
// Se o arquivo tiver variações (lances alternativos), segue sempre a
// primeira, que é a partida de verdade.
// Em caso de erro, lança uma mensagem em português.
function lerNosSgf(texto) {
    var posicao = 0;

    function pularEspacos() {
        while (posicao < texto.length && /\s/.test(texto.charAt(posicao))) {
            posicao = posicao + 1;
        }
    }

    // Lê um valor entre colchetes, tratando "\]" como um "]" de verdade.
    function lerValor() {
        posicao = posicao + 1; // pula o "["
        var valor = "";
        while (posicao < texto.length && texto.charAt(posicao) !== "]") {
            if (texto.charAt(posicao) === "\\") {
                posicao = posicao + 1;
            }
            valor = valor + texto.charAt(posicao);
            posicao = posicao + 1;
        }
        if (posicao >= texto.length) {
            throw "Arquivo incompleto: faltou fechar um colchete.";
        }
        posicao = posicao + 1; // pula o "]"
        return valor;
    }

    // Lê um nó: ";" seguido de propriedades como B[ee] ou SZ[9].
    function lerNo() {
        posicao = posicao + 1; // pula o ";"
        var no = {};
        pularEspacos();
        while (posicao < texto.length && /[A-Za-z]/.test(texto.charAt(posicao))) {
            var nome = "";
            while (posicao < texto.length && /[A-Za-z]/.test(texto.charAt(posicao))) {
                // Versões antigas do SGF permitem minúsculas no nome
                // (ex.: "AddBlack"): só as maiúsculas contam.
                if (/[A-Z]/.test(texto.charAt(posicao))) {
                    nome = nome + texto.charAt(posicao);
                }
                posicao = posicao + 1;
            }
            pularEspacos();
            var valores = [];
            while (posicao < texto.length && texto.charAt(posicao) === "[") {
                valores.push(lerValor());
                pularEspacos();
            }
            if (valores.length === 0) {
                throw "Arquivo com formato inválido perto da propriedade " + nome + ".";
            }
            no[nome] = valores;
        }
        return no;
    }

    // Pula uma variação inteira, com tudo o que estiver dentro dela.
    function pularVariacao() {
        var nivel = 0;
        while (posicao < texto.length) {
            var letra = texto.charAt(posicao);
            if (letra === "[") {
                lerValor();
                continue;
            }
            if (letra === "(") {
                nivel = nivel + 1;
            } else if (letra === ")") {
                nivel = nivel - 1;
                if (nivel === 0) {
                    posicao = posicao + 1;
                    return;
                }
            }
            posicao = posicao + 1;
        }
        throw "Arquivo incompleto: faltou fechar um parêntese.";
    }

    // Lê uma árvore "( nós... variações... )" seguindo a primeira variação.
    function lerArvore(nos) {
        posicao = posicao + 1; // pula o "("
        pularEspacos();
        while (posicao < texto.length && texto.charAt(posicao) === ";") {
            nos.push(lerNo());
            pularEspacos();
        }
        var primeira = true;
        while (posicao < texto.length && texto.charAt(posicao) === "(") {
            if (primeira) {
                lerArvore(nos);
                primeira = false;
            } else {
                pularVariacao();
            }
            pularEspacos();
        }
        if (texto.charAt(posicao) !== ")") {
            throw "Arquivo com formato inválido.";
        }
        posicao = posicao + 1; // pula o ")"
    }

    pularEspacos();
    // Alguns programas põem texto antes da partida: procura o começo "(;".
    var inicio = texto.indexOf("(", posicao);
    if (inicio < 0) {
        throw "Este arquivo não parece ser um SGF: não achei o começo da partida.";
    }
    posicao = inicio;
    var nos = [];
    lerArvore(nos);
    if (nos.length === 0) {
        throw "O arquivo não tem nenhuma partida.";
    }
    return nos;
}

// Transforma duas letras do SGF em { linha, coluna }.
// Devolve null para um passe ("" ou "tt" em tabuleiros até 19x19).
function lerCoordenadaSgf(valor, tamanho) {
    if (valor === "" || (valor === "tt" && tamanho <= 19)) {
        return null;
    }
    var coluna = LETRAS_SGF.indexOf(valor.charAt(0));
    var linha = LETRAS_SGF.indexOf(valor.charAt(1));
    if (valor.length !== 2 || coluna < 0 || linha < 0 || coluna >= tamanho || linha >= tamanho) {
        throw "Coordenada inválida no arquivo: \"" + valor + "\".";
    }
    return { linha: linha, coluna: coluna };
}

// Lê um texto SGF e devolve { jogo, aviso }: o jogo refeito lance por
// lance com as regras deste jogo (assim o "Desfazer" e o ko continuam
// funcionando), e um aviso opcional para mostrar ao jogador.
// Se o arquivo não puder ser aberto, lança uma mensagem explicando.
function importarSgf(texto) {
    var nos = lerNosSgf(texto);
    var raiz = nos[0];
    var avisos = [];

    if (raiz.GM && raiz.GM[0] !== "1") {
        throw "Este arquivo é de outro jogo, não de Go.";
    }

    // Tamanho do tabuleiro: o SGF usa 19 quando não informa.
    var tamanho = 19;
    if (raiz.SZ) {
        tamanho = parseInt(raiz.SZ[0], 10);
    }
    if (tamanho !== 9 && tamanho !== 13 && tamanho !== 19) {
        throw "Este jogo só tem tabuleiros 9x9, 13x13 e 19x19. O arquivo é de um tabuleiro " + raiz.SZ[0] + ".";
    }

    // Pedras colocadas antes da partida (handicap ou posição montada)
    // não existem neste jogo: em vez de abrir errado, recusa.
    for (var n = 0; n < nos.length; n++) {
        if (nos[n].AB || nos[n].AW || nos[n].AE) {
            throw "Este arquivo começa com pedras já colocadas no tabuleiro (handicap ou posição montada), e este jogo ainda não tem essa opção.";
        }
    }

    // Komi: este jogo usa sempre 7,5. Se o arquivo usar outro, avisa.
    if (raiz.KM && parseFloat(raiz.KM[0]) !== KOMI) {
        avisos.push("O arquivo usava komi " + raiz.KM[0] + "; aqui a contagem usa sempre 7,5.");
    }

    var jogo = criarJogo(tamanho);
    var numeroDoLance = 0;
    for (var i = 0; i < nos.length; i++) {
        var no = nos[i];
        var cor = VAZIO;
        var valor = "";
        if (no.B) {
            cor = PRETO;
            valor = no.B[0];
        } else if (no.W) {
            cor = BRANCO;
            valor = no.W[0];
        }
        if (cor === VAZIO) {
            continue; // nó sem lance (comentários, informações)
        }
        numeroDoLance = numeroDoLance + 1;

        if (jogo.fim) {
            throw "O arquivo tem lances depois do fim da partida (dois passes seguidos), no lance " + numeroDoLance + ".";
        }
        // Normalmente as cores alternam. Se o arquivo tiver duas jogadas
        // seguidas da mesma cor, o lance é feito pela cor do arquivo.
        jogo.vez = cor;

        var ponto = lerCoordenadaSgf(valor, tamanho);
        var motivo = "";
        if (ponto === null) {
            motivo = passar(jogo);
        } else {
            motivo = jogar(jogo, ponto.linha, ponto.coluna);
        }
        if (motivo !== "") {
            throw "O lance " + numeroDoLance + " do arquivo não é permitido pelas regras deste jogo: " + motivo;
        }
    }

    return { jogo: jogo, aviso: avisos.join(" ") };
}
