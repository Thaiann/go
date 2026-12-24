# Jogo de Go

Jogo de Go (围棋, *wéiqí*) para duas pessoas no mesmo computador ou celular, ou contra o computador, direto no navegador. Segue as regras oficiais chinesas, sem simplificações, e foi pensado para quem nunca jogou: tem lições, dicas e um Mestre em pixel art que explica tudo.

**Jogue agora:** https://thaiann.github.io/go/ (funciona no computador, no tablet e no celular; o site ainda está na versão 1, sem o adversário computador)

![Tela de abertura: pergaminho com 围棋 e o título "Jogo de Go" sobre uma paisagem chinesa em pixel art ao anoitecer](imagens/abertura.png)

## Telas

| | |
|---|---|
| ![Tela inicial com o Mestre dando as boas-vindas e os tamanhos de tabuleiro](imagens/inicio.png) | ![Partida 9x9 com os personagens dos dois jogadores ao lado do tabuleiro](imagens/partida.png) |
| **Tela inicial:** o Mestre dá as boas-vindas e o jogador escolhe o tabuleiro. | **Partida:** os personagens dos jogadores reagem às jogadas. |
| ![Partida 13x13 contra o computador no nível 3, na vez da jogadora](imagens/computador.png) | ![Tela Minhas partidas, com duas partidas em andamento e uma terminada](imagens/biblioteca.png) |
| **Contra o computador:** cinco níveis, nos três tamanhos de tabuleiro. | **Minhas partidas:** continuar, rever ou apagar as partidas guardadas. |
| ![O Mestre mostra a dica no tabuleiro: a pedra em atari contornada e o ponto que a salva](imagens/dica.png) | ![Revisão de lances com a barra de quem está ganhando ao lado do tabuleiro e o comentário do Mestre sobre uma captura](imagens/revisao.png) |
| **Dica:** primeiro as pedras em questão, depois o ponto, sempre com o porquê. | **Revisão:** lance por lance, com a barra de quem está ganhando e os comentários do Mestre. |
| ![Lição 2, Capturar: o Mestre explica e o exercício pede para capturar a pedra branca](imagens/licao.png) | ![Página de regras com diagramas das liberdades e o Mestre explicando](imagens/regras.png) |
| **Lições:** 6 lições com exercícios conferidos pelas regras. | **Regras:** tudo explicado com diagramas. |

<p align="center"><img src="imagens/celular.png" alt="Partida no celular: personagens lado a lado, tabuleiro na largura da tela e botões embaixo" width="300"> <img src="imagens/celular-revisao.png" alt="Revisão no celular: barra de quem está ganhando ao lado do tabuleiro e a chance escrita embaixo dos botões" width="300"><br><b>No celular:</b> a partida e a revisão</p>

## Funcionalidades

**As regras do Go, completas**
- Tabuleiros 9x9, 13x13 e 19x19.
- Capturas, suicídio proibido e ko aplicados automaticamente, com o superko posicional da regra chinesa (nenhuma posição pode se repetir na partida, o que resolve até o ko triplo). Se o jogador da vez não tem nenhuma jogada permitida, o jogo avisa que ele deve passar.
- Passar a vez, desistir (com a pergunta na própria página) e desfazer jogadas.
- Fim com dois passes seguidos e contagem por área (regra chinesa) com komi de 7,5. Os grupos mortos são marcados por acordo entre os jogadores; se eles discordarem, a partida continua. O jogo sugere as pedras mortas; contra o computador, ele marca as dele e discorda se as suas forem diferentes. Grupos com vida garantida (algoritmo de Benson) não podem ser marcados como mortos: o jogo só bloqueia o que consegue provar.

**Contra o computador**
- Cinco níveis, do iniciante ao mais forte, nos três tamanhos de tabuleiro, jogando de Preto ou de Branco.
- O computador usa busca em árvore Monte Carlo (MCTS com RAVE), escrita do zero, em Web Workers: a tela não trava enquanto ele pensa, e desfazer ou sair cancela na hora.

**Para aprender**
- **Lições do Mestre:** 6 lições com exercícios no tabuleiro (pedras e liberdades, capturar, suicídio, ko, olhos e grupos vivos, passar e contar pontos). O Mestre explica, confere cada jogada com as regras de verdade e corrige os erros. Os textos ficam num arquivo de dados separado (`js/licoes.js`), fácil de editar.
- **Partida contra o Mestre**, liberada depois das lições: o jogador joga de Preto no 9x9, em dois níveis (aprendiz e de verdade), contra o mesmo motor do computador.
- **Dica:** o Mestre destaca as pedras em questão e, no segundo clique, o ponto exato, explicando o porquê (capturar, salvar um grupo em atari, dar atari ou ocupar um canto vazio).
- **Revisão de lances** com comentários do Mestre (capturas, ko, atari, auto-atari, capturas perdidas e grupos abandonados), que dá para ligar e desligar; as pedras de que ele fala ficam contornadas no tabuleiro. Dá para continuar jogando de qualquer ponto.
- **Variações na revisão:** ao abrir um .sgf com variações, dá para trocar entre os caminhos (A, B, C...) e ler os comentários do arquivo. O jogo avisa se o arquivo repete uma posição (superko). De qualquer lance, dá para continuar jogando, com dois jogadores ou contra o computador.
- **Quem está ganhando:** na revisão, uma barra ao lado do tabuleiro, como a do xadrez, mostra a chance de vitória no lance, estimada pelo motor do jogo em Web Workers, sem travar a tela.
- **Página de regras** com 16 diagramas e o Mestre comentando os exemplos, e um resumo rápido durante a partida.
- O Mestre é chinês e solta de vez em quando uma palavra em mandarim, sempre com a tradução logo depois ("Xiǎoxīn, cuidado!").
- O Mestre só afirma o que as regras provam. O que é estimativa (a barra e as pedras mortas sugeridas) vem do motor do jogo, sem rede neural, e a barra avisa que pode errar.

**Visual e som, tudo gerado por código** (sem nenhuma imagem nem arquivo de áudio)
- Pixel art estilo 8/16 bits: tabuleiro de madeira, pedras com brilho, botões que afundam ao clicar.
- O Mestre e 4 personagens para os jogadores (jovem espadachim, monge, princesa guerreira e raposa espírito), com expressões, poses e reações a capturas, vitória e derrota.
- Fundo animado: paisagem chinesa ao anoitecer, com lua, montanhas na névoa, lago com barquinho, pétalas ao vento e garças passando.
- Tela de abertura com 围棋 em caligrafia de pincel num pergaminho que se desenrola.
- Sons 8 bits para cada ação e música de fundo: uma flauta chinesa na escala pentatônica, com cítara e eco, que inventa frases novas o tempo todo. Os dois podem ser desligados, e a escolha fica salva.

**No dia a dia**
- A partida é salva sozinha no navegador e pode ser continuada depois, também contra o computador (com o mesmo nível e a mesma cor).
- **Minhas partidas:** as partidas entre duas pessoas e contra o computador ficam guardadas no navegador (IndexedDB), com data, jogadores e resultado. Dá para continuar as que estão em andamento, rever as terminadas e apagar as que não quiser mais.
- Exportar e abrir partidas em .sgf, o formato padrão dos programas de Go (no computador).
- No celular e no tablet, o tabuleiro ocupa a largura da tela. Quando as casas ficam pequenas para o dedo, o primeiro toque mostra a pedra e o segundo confirma a jogada.

## Como rodar

O jeito mais fácil é abrir https://thaiann.github.io/go/. Para rodar no seu computador, não precisa instalar nada: é só HTML, CSS e JavaScript puro.

1. Baixe ou clone este repositório.
2. Sirva a pasta por qualquer servidor local (por exemplo o WAMP, em `http://localhost/go/`) e abra no navegador. O jogo usa módulos JavaScript (ES modules), que o navegador só carrega por um servidor, não com duplo clique no `index.html`.

Não tem nenhuma etapa de build: é o mesmo jeito que ele está publicado no GitHub Pages.

Os 404 testes automáticos ficam em `testes.html` (a versão publicada tem os dela: https://thaiann.github.io/go/testes.html): abra no navegador e veja todos em verde. Também dá para rodar sem abrir janela, com `powershell -File ferramentas/rodar-testes.ps1` (Chrome headless), e conferir os tipos com `powershell -File ferramentas/checar-tipos.ps1` (JSDoc + `@ts-check`, usando o TypeScript que já vem no VS Code, sem instalar nada).

## Como foi feito

O projeto inteiro foi desenvolvido com o [Claude Code](https://claude.com/claude-code), o assistente de programação da Anthropic, como exercício para aprender a criar um projeto do zero com ele. Eu descrevia cada etapa, o Claude Code escrevia o código e os testes, e eu testava no navegador antes de seguir para a próxima.

- **Uma etapa por vez:** a versão 1 foi do tabuleiro vazio às regras completas, e depois visual, sons, o Mestre, as lições, os personagens e o celular. A versão 2 trouxe os módulos ES, o motor rápido, o adversário computador, as variações na revisão, a biblioteca de partidas e a barra de quem está ganhando. Cada etapa terminava com os testes verdes, um commit em português e a minha aprovação.
- **Regras no `CLAUDE.md`:** o arquivo [`CLAUDE.md`](CLAUDE.md) é um índice curto com as regras que valem sempre e aponta para os arquivos por assunto em [`docs/`](docs/) (plano, regras de código, textos do Mestre, automações), que o Claude Code lê quando a tarefa toca o assunto. Juntos eles guardam o plano e as regras de trabalho: só HTML, CSS e JavaScript puro, sem frameworks e sem build; lógica das regras separada do desenho na tela; toda regra nova com teste; comentários em português; e o jeito de falar do Mestre.
- **Lógica testada, tela separada:** as regras do Go (`js/regras.js`), a análise da dica (`js/analise.js`), as lições (`js/tutorial.js`) e até partes do fundo, da música e dos personagens são funções puras com testes. O que desenha na tela fica em outros arquivos.
- **Arte e som em código:** sprites em grades de letras, pinturas em canvas e sons montados com a Web Audio API, sem nenhum arquivo de imagem ou áudio.
- **Automações do Claude Code:** a pasta [`.claude/`](.claude) tem dois subagentes revisores: um para os textos e o jeito de falar do Mestre, outro para a lógica das regras. Um script de [`ferramentas/`](ferramentas) troca a versão dos arquivos a cada etapa, para o navegador não usar o cache antigo. Os testes no Chrome headless antes de cada resposta terminar e o ritual de fim de etapa (`/fechar-etapa`, com os passos do Go em [`docs/fechar-etapa.md`](docs/fechar-etapa.md)) vêm da configuração global do Claude Code, que acha os scripts de `ferramentas/` por convenção.
- **Conferido no navegador:** o Claude Code abria o jogo num navegador embutido para conferir cada tela, inclusive no tamanho de celular. Os prints deste README foram tirados por ele, clicando no jogo de verdade num Chrome sem janela (headless), em 1280 e 375 px de largura.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | O jogo: abertura, tela inicial, partida, lições e revisão |
| `regras.html` | Página com as regras explicadas |
| `testes.html`, `testes/testes.js` | Testes automáticos |
| `mestre.html` | Vitrine do sprite do Mestre (poses, expressões e balão de fala) |
| `js/regras.js` | Regras do Go (só lógica) |
| `js/tela.js` | Desenho do tabuleiro e cliques |
| `js/analise.js`, `js/dica.js` | Dica e comentários do Mestre |
| `js/licoes.js`, `js/tutorial.js`, `js/telalicoes.js` | Lições (dados, lógica e tela) |
| `js/mestre.js`, `js/boasvindas.js`, `js/personagens.js`, `js/jogadores.js` | Mestre, boas-vindas e personagens |
| `js/pixelart.js`, `js/diagramas.js` | Desenho em pixel art e os diagramas das regras |
| `js/fundo.js`, `js/musica.js`, `js/sons.js`, `js/abertura.js` | Paisagem, música, efeitos sonoros e abertura |
| `js/motor.js`, `js/busca.js`, `js/heuristicas.js`, `js/mortas.js`, `js/niveis.js` | O motor e a busca do computador |
| `js/adversario.js`, `js/trabalhador.js`, `js/computador.js` | Web Workers e a vez do computador na partida |
| `js/contagem.js`, `js/escolha.js` | Pedras mortas na contagem e a escolha de quem joga |
| `js/arvore.js`, `js/sgf.js`, `js/salvar.js`, `js/revisao.js` | Árvore de variações, arquivos .sgf, salvamento e revisão de lances |
| `js/chances.js`, `js/barrachance.js` | A barra de quem está ganhando: o cálculo e a tela |
| `js/biblioteca.js`, `js/telabiblioteca.js` | As partidas guardadas no IndexedDB e a tela "Minhas partidas" |
| `js/principal.js`, `js/paginaregras.js`, `js/paginamestre.js` | Entrada de cada página (módulos ES com import map) |
| `js/app.js`, `js/dom.js`, `js/relogio.js` | Estado compartilhado, busca de elementos com tipo e um relógio único de animação |
| `ferramentas/` | Scripts para rodar os testes, checar os tipos e trocar a versão do cache, sem instalar nada |
| `.claude/` | Automações do Claude Code: os subagentes revisores |

## Fontes

As fontes pixel [Press Start 2P](https://github.com/google/fonts/tree/main/ofl/pressstart2p) e [VT323](https://github.com/google/fonts/tree/main/ofl/vt323) e a fonte de pincel [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) (reduzida aos caracteres 围棋 do pergaminho da abertura) têm licença livre (SIL Open Font License). Os arquivos e as licenças estão na pasta `fontes/`.
