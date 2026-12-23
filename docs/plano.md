# Plano e regras do Go

O plano das etapas e a lista das regras do Go (o índice fica no `CLAUDE.md`). Ao fechar uma etapa, marque aqui com `[x]`.

## Plano

- [x] 0. Preparar o projeto (pasta, git, CLAUDE.md)
- [x] 1. Tabuleiro 9x9
- [x] 2. Capturas
- [x] 3. Suicídio e ko
- [x] 4. Passar e fim de jogo
- [x] 5. Contagem
- [x] 6. Desfazer
- [x] 7. 13x13 e 19x19
- [x] 7b. Página de regras (`regras.html`), com botão na tela inicial e na partida. Na partida, o botão "Regras" abre só o resumo rápido num painel (`#painelResumo` no index.html). Sempre que uma regra do jogo mudar, atualize a página e esse resumo.
- [x] 8. Salvar
- [x] 8b. Revisão de lances (`js/revisao.js`): botão "Revisar lances" na partida (começa no lance atual) e "Revisar partida de um arquivo .sgf" na tela inicial (começa do tabuleiro vazio, como nos programas de Go). Importar .sgf fica só na tela inicial, para não atrapalhar a partida em andamento; exportar fica na partida.
- [x] 9. Revisão
- [x] 10. Visual pixel art
- [x] 11. Sons
- [x] 12. Mestre e balão de fala (`js/mestre.js`, página de teste `mestre.html`): sprite com poses e expressões, balão com texto letra por letra, boas-vindas na tela inicial e o Mestre explicando os diagramas da página de regras.
- [x] 12b. Dica e comentários do Mestre (`js/analise.js`, só lógica, com testes): botão "Dica" na partida (o Mestre aparece num canto; 1º clique mostra a região, 2º o ponto) e comentários do Mestre na revisão de lances, com botão para ligar/desligar. Só afirma o que consegue provar (atari, captura perdida, auto-atari, ko); sem IA de rede neural, para seguir sem frameworks (o adversário com Monte Carlo vem na etapa 18 da v2).
- [x] 13. Lições: 6 lições (dados em `js/licoes.js`, para editar os textos; lógica testada em `js/tutorial.js`; tela em `js/telalicoes.js`) e, depois de todas, a partida contra o Mestre no 9x9 (jogador de Preto, Mestre de Branco, níveis aprendiz e de verdade), que pode ser jogada de novo sempre.
- [x] 14. Personagens: tela "Quem vai jogar?" depois do tamanho (nome + 1 de 4 personagens, sem repetir; guardado em `jogoDeGo.jogadores`). Desenhos e lógica testada em `js/personagens.js`, tela em `js/jogadores.js`. Na partida entre dois jogadores, os personagens ficam à direita do tabuleiro (o da vez em destaque, pensando: mão no queixo e balão de reticências) e reagem a captura, vitória e derrota; não aparecem nas lições, na revisão nem contra o Mestre.
- [x] 14b. Fundo das páginas (`js/fundo.js`): paisagem chinesa em pixel art ao anoitecer (lua, montanhas na névoa, lago com barquinho, pinheiro, ameixeira e chorão), animada (pétalas com vento, névoa, chorão balançando, garças). Lógica pura testada; parado com prefers-reduced-motion; `<body data-sem-fundo>` desliga.
- [x] 14c. Música de fundo e abertura (`js/musica.js`, `js/abertura.js`): flauta chinesa gerada por código (Web Audio, escala pentatônica yǔ, cítara e eco), em todas as páginas, com botão de alto-falante fixo no canto de cima à direita (escolha em `jogoDeGo.musica`; `<body data-sem-musica>` tira). Tela de abertura (pergaminho pintado em CSS com 围棋, "Wéiqí · o jogo do cerco", título e "Clique ou toque para começar") na tela inicial, uma vez por visita: o clique libera o áudio e só então o Mestre dá as boas-vindas. O botão de sons da partida virou "Efeitos".
- [x] 15. Compartilhar: celular e toque (regras em `@media (max-width: 560px)` no fim do estilo.css; no celular em pé o tabuleiro usa a largura da tela; o toque pede confirmação quando a casa fica com menos de 30 px na tela, `CASA_MINIMA_PARA_O_DEDO` em tela.js: 1º toque mostra a pedra fantasma, 2º no mesmo ponto joga). No celular (toque, tela pequena) somem "Revisar partida de um arquivo .sgf" e "Exportar .sgf" (classe `soNoComputador`); fica só a revisão da partida atual. Publicado no GitHub Pages (repositório público, branch `main`, raiz): https://thaiann.github.io/go/ ; cada push na `main` atualiza o site em cerca de 1 minuto. Commits com o e-mail noreply do GitHub.

## Plano da versão 2 (branch `versao-2`)

Roteiro aprovado em 2026-12-18; revisado em 2026-12-21 com as sugestões do juiz (cada etapa com "pronto quando", teto, tamanho e testador; 18, 19 e 26 divididas). "(ok)" = a parte que muda a cara ou o jeito de jogar espera o ok do usuário.

Em toda etapa: **Teto** = no máximo 3 tentativas para o mesmo erro; depois, parar e contar. **Tamanho** = trabalho / uso do plano (P/M/G). **Prova visual** (skill `verificar-site`, `docs/verificar-site.md`) só em etapa que mexe no que aparece na tela; etapa só de motor, regras, IA ou testes grava `prints/etapa-<n>/PULADA.txt` com o motivo (desde 2026-12-21). As etapas abaixo não trazem o campo: o plano curto de cada etapa diz "Prova visual: sim/não", e na dúvida a prova entra; em etapa que mexe na tela, ela só fica de fora se o usuário a dispensar ao aprovar o plano. Testes pesados (milhares de partidas, partidas entre níveis, medidas de velocidade) ficam numa página à parte (`testes.html?pesado`), rodada no fechamento da etapa; o `testes.html` normal leva só uma amostra pequena, para não estourar os 10 s do `rodar-testes.ps1` nem deixar o hook Stop lento.

- [x] 16. Base moderna: módulos ES com import map, estado compartilhado sem variáveis globais soltas, JSDoc + `@ts-check` em tudo com checagem de tipos automática, um relógio único de animação (requestAnimationFrame) no lugar dos `setInterval`, correção do bug do "Continuar jogando" (revisão e .sgf) e testes dos casos de borda que faltavam. A tela não muda.
- [x] 17. Motor rápido de Go (`js/motor.js`): tabuleiro em array tipado, grupos incrementais, desfazer por pilha, hash Zobrist, superko posicional (regra chinesa oficial), conferido contra `js/regras.js` em milhares de partidas sorteadas. O superko entra também em `js/regras.js` (com teste), para a tela e o motor concordarem sobre o que é lance permitido; `regras.html` e o resumo rápido explicam a regra.
  - Pronto quando: tipos OK; teste diferencial com 2.000 partidas sorteadas no 9x9 e 500 no 19x19, lance a lance contra `regras.js` (permitido, capturas, contagem), com 0 divergências; pelo menos 5 testes de superko (inclusive ko triplo); desfazer pela pilha volta ao hash Zobrist inicial em 100% das partidas; partidas aleatórias por segundo medidas no 9x9 (meta: pelo menos 20 vezes mais rápido que `regras.js`); `regras.html`, resumo e a regra do superko marcada aqui. · Tamanho M / M · Testador: entra.
  - Entregue (2026-12-21): `js/motor.js` (classe Motor) e superko em `regras.js` (`avaliarJogada`); 0 divergências em 2.000 + 500 partidas, desfazer 100%, motor ~38 vezes mais rápido (≈4.300 partidas/s no 9x9); registros (revisão, .sgf) refeitos sem superko; `testes.html?pesado`.
- [x] 18. Adversário computador: Monte Carlo Tree Search com RAVE e heurísticas de Go, em três partes:
  - [x] 18a. Busca e heurísticas puras, sem tela (padrões 3x3, atari, não tapar o próprio olho).
    - Pronto quando: cada heurística com testes de posição; a busca acha o lance certo em pelo menos 10 posições de teste (captura, salvar grupo, não tapar olho). · Tamanho M / M · Testador: entra.
    - Entregue (2026-12-21): `js/heuristicas.js` (padrões 3x3 do MoGo, olho verdadeiro, atari, política do playout) e `js/busca.js` (MCTS com RAVE e notas de partida; passe sempre na árvore); 11 posições de teste certas com 3 sementes no pesado; ≈4.200-5.100 playouts/s no 9x9 (Node); `rodar-testes.ps1` com teto de tempo e progresso.
  - [x] 18b. Web Workers paralelos (`navigator.hardwareConcurrency`) e 5 níveis.
    - Pronto quando: no 9x9, o nível 5 ganha pelo menos 90% de 100 partidas contra o nível 1 e cada nível ganha pelo menos 60% de 50 partidas contra o anterior; tempo por lance até 1 s no nível 1 e até 5 s no nível 5 no 19x19; nenhuma tarefa acima de 50 ms na thread principal durante a busca; cancelar ou desfazer no meio da busca não deixa lance fantasma. · Tamanho G / M · Testador: entra.
    - Entregue (2026-12-21): `js/adversario.js`, `js/trabalhador.js`, `js/niveis.js` e `js/mortas.js`; no 9x9, nível 5 x 1: 100 de 100; 5 x 4: 80%, 4 x 3: 88%, 3 x 2: 98%, 2 x 1: 92% (50 partidas cada); no 19x19, até 0,2 s por lance no nível 1 e 2,6 s no nível 5; nenhuma tarefa acima de 50 ms na tela; cancelar em 0,2 ms, sem lance fantasma. Ainda sem tela (18c).
  - [x] 18c. O computador na tela (ok em 2026-12-21; a antiga 18c foi dividida em 18c e 18d): escolha "Dois jogadores / Contra o computador" em "Quem vai jogar?", com a cor e o nível; ele joga sozinho na vez dele.
    - Pronto quando: partida no 9x9 do começo à contagem em 375 e 1280 px; o computador abre quando o jogador é o Branco; desfazer ou sair enquanto ele pensa não deixa lance fantasma; a partida entre dois jogadores continua igual; testes e tipos passam. · Tamanho M / P · Testador: não. · Prova visual: sim.
    - Entregue (2026-12-21): `js/computador.js` e a escolha do adversário em `js/jogadores.js`; partida contra o computador nos 3 tamanhos, com 5 níveis, de Preto ou de Branco, conferida em 375 e 1280 px. Até a 18d, recarregar perde essa partida e o computador aceita a marcação das pedras mortas.
  - [x] 18d. Dados e contagem: a partida salva lembra o adversário (e a tela lembra o modo, a cor e o nível); pedras mortas calculadas no Worker (o computador e o Mestre marcam e podem discordar; botão "Sugerir pedras mortas" entre dois jogadores, nada automático); o Mestre das lições com o motor (aprendiz = nível 1, de verdade = nível 3, com a lógica antiga de reserva); fala do Mestre quando o computador vence.
    - Pronto quando: recarregar retoma a partida com o mesmo adversário e as partidas salvas antigas abrem; pedras mortas sugeridas sem travar a tela; marcas diferentes das do computador levam a "Continuar jogando"; testes antigos das lições verdes. · Tamanho M / M · Testador: entra (contagem e dados salvos). · Prova visual: sim.
    - Entregue (2026-12-21): `js/contagem.js` e `js/escolha.js`; a partida contra o computador é salva e retomada, o computador e o Mestre marcam as pedras mortas e discordam, o Mestre das lições joga com o motor e consola quem perde do computador. A pedido do usuário, a dica contorna só as pedras de que fala e avisa das que não dá para salvar. Sugestão das mortas no 19x19 em 0,2 s, sem tarefa acima de 50 ms.
- [ ] 19. Revisão e biblioteca, em três partes:
  - [x] 19a. Árvore de variações e SGF completo (dividida em partes em 2026-12-22, com o ok do usuário):
    - [x] 19a1. A árvore (`js/arvore.js`) e o SGF completo, sem mudar a tela: ler e gravar variações, comentários e o que o jogo não usa (marcas, nomes); arquivos em codificação antiga.
      - Pronto quando: ler e gravar um SGF com variações e comentários e ler de novo dá a mesma árvore (pelo menos 5 arquivos de teste, um deles gerado por outro programa de Go); partidas e .sgf antigos continuam abrindo; testes e tipos passam. · Tamanho M / P · Testador: entra. · Prova visual: não.
      - Entregue em 2026-12-22: `js/arvore.js`; `js/sgf.js` lê e grava variações, comentários, marcas e nomes, e lê codificações antigas; variação com problema é cortada, com aviso (por causa dele, a prova visual foi feita). Corrigido o .sgf que não abria na tela inicial sem partida aberta (defeito da etapa 16) e o tabuleiro do arquivo ou da lição que podia ser salvo por cima da partida salva. 310 testes.
    - [x] 19a2. Variações na revisão (a antiga 19a2 foi dividida em 19a2 e 19a3 em 2026-12-22, com o ok do usuário): trocar entre as variações de um .sgf, comentário do arquivo abaixo do tabuleiro e "Jogar a partir daqui" dentro de uma variação. Criar variação clicando no tabuleiro e exportar a revisão foram feitos e removidos a pedido do usuário (2026-12-22).
      - Pronto quando: dá para navegar pelas variações; "Jogar a partir daqui" funciona dentro de uma variação, sem estragar a partida salva; testes e tipos passam; conferido em 375 e 1280 px. · Tamanho M / M · Testador: não. · Prova visual: sim.
      - Entregue em 2026-12-22: ao abrir um .sgf com variações, botões e letras (A, B, C...) e setas para cima e para baixo trocam o lance na hora; o comentário do arquivo aparece numa caixa própria; "Voltar à partida". 321 testes.
    - [x] 19a3. Avisos e contorno: contornar o grupo de que o Mestre fala na revisão (como na dica), avisar quando o .sgf aberto repete uma posição, e fundo escuro com largura limitada na mensagem abaixo do tabuleiro (em 1280 px ela passa sobre a lua).
      - Pronto quando: o contorno, o aviso e a mensagem aparecem legíveis em 375 e 1280 px; testes e tipos passam. · Tamanho P / P · Testador: não. · Prova visual: sim.
      - Entregue em 2026-12-22: contorno das pedras que acompanha cada fala do Mestre; aviso com o número do lance que repete a posição, na partida ou numa variação; mensagem com fundo escuro e até 640 px. 331 testes.
  - [ ] 19b. Biblioteca de partidas e continuar um .sgf (dividida em partes em 2026-12-23, com o ok do usuário):
    - [ ] 19b1. Biblioteca de partidas no IndexedDB (`js/biblioteca.js`): botão "Minhas partidas" na tela inicial, com a lista (data, tamanho, quem jogou, lances, situação ou resultado). As partidas entram sozinhas a partir do 1º lance, entre dois jogadores ou contra o computador (contra o Mestre, não), cada uma com os seus nomes e personagens. A em andamento abre para continuar; a terminada, na revisão; apagar pede confirmação. O localStorage segue com a partida atual.
      - Pronto quando: salva, lista, abre e apaga; a partida salva no localStorage (`jogoDeGo.partidaSalva`) continua abrindo e aparece uma única vez na lista (migração testada); duas partidas em andamento não se misturam; sem IndexedDB, o jogo segue como antes; testes e tipos passam; conferido em 375 e 1280 px. · Tamanho M / M · Testador: entra (dados salvos). · Prova visual: sim.
    - [ ] 19b2. Personagem e .sgf contra o computador. Em "Quem vai jogar?", ao trocar para "Contra o computador", levar também o personagem escolhido (hoje só vai o nome, e só se não houver outro guardado), com teste. E "Jogar a partir daqui" num arquivo .sgf abre a "Quem vai jogar?", com dois jogadores ou o computador (cor e nível), e a partida começa daquela posição; "Voltar" retorna à revisão, no mesmo lance (ok do usuário em 2026-12-22; hoje vira sempre partida entre dois jogadores).
      - Pronto quando: o personagem vai junto ao trocar de modo (testado); de um .sgf, dá para continuar com dois jogadores ou contra o computador nas duas cores, ele joga se for a vez dele, e desfazer e recarregar funcionam (testado); testes e tipos passam; conferido em 375 e 1280 px. · Tamanho P / M · Testador: entra (só no .sgf contra o computador). · Prova visual: sim.
  - [ ] 19c. Gráfico de quem está ganhando, pela avaliação do motor (ok: layout e gráfico).
    - Pronto quando: ok do layout; o gráfico se calcula sem travar a tela (Worker). · Tamanho M / M · Testador: não.
- [ ] 20. App instalável e offline (PWA): manifest, ícones desenhados por script próprio, Service Worker com cache versionado, aviso de nova versão (ok: botão Instalar e ícones). O número do cache sai do mesmo `?v=` do script `trocar-versao.ps1`, e no localhost o Service Worker não prende arquivo velho (estratégia escrita em `docs/decisoes.md`).
  - Pronto quando: o DevTools (Application/Lighthouse) mostra o app instalável com manifest válido; com a rede desligada, depois da 1ª visita, abrem a partida, as regras e as lições; versão nova apaga o cache antigo e mostra o aviso; ok no botão e nos ícones. · Tamanho M / M · Testador: só se mexer na lógica do cache.
- [ ] 21. Animações: pedra caindo, capturas se desfazendo em pixels, View Transitions entre telas, brilho e partículas, tudo respeitando "reduzir movimento" (ok). As animações não dependem do desenho da pedra, para continuarem valendo quando as pedras mudarem na 22d.
  - Pronto quando: cada animação aparece; com "reduzir movimento" nenhuma roda; o estado do jogo não muda (testes verdes); 60 fps no 19x19 com captura grande, no notebook e em 375 px; ok. · Tamanho M / M · Testador: não.
- [ ] 22. Gráficos (ok), no estilo 16 bits caprichado com luz e efeitos modernos (arte original, inspirada em jogos atuais de pixel art, sem copiar nenhum). Dividida em partes, cada uma testada e aprovada antes da próxima:
  - [ ] 22a. Luz e efeitos: fundo em WebGL2 com shaders num OffscreenCanvas em Worker, luz da lua e das lanternas no cenário e no tabuleiro, brilho, reflexo no lago, profundidade na paisagem; meta de 60 fps (pronto com pelo menos 55 de média).
    - Pronto quando: pelo menos 55 fps médios em 1280 e 375 px (no notebook do usuário e no celular dele); sem WebGL2 ou OffscreenCanvas volta sozinho para o fundo atual (testado forçando a falha); para com "reduzir movimento" e com `data-sem-fundo`; thread principal livre; ok. · Tamanho G / M · Testador: não.
  - [ ] 22b. Mestre redesenhado em 16 bits (cerca de 15 cores, 3 a 4 tons por parte, luz de um lado, contorno colorido, mais quadros de animação): primeiro uma amostra para aprovar, depois todas as poses e expressões.
    - Pronto quando: amostra aprovada antes do resto; todas as poses e expressões de hoje refeitas, sem perder nenhuma; `mestre.html` mostra todas; paleta conferida por script (cerca de 15 cores); ok final. · Tamanho M / M · Testador: não.
  - [ ] 22c. Os 4 personagens redesenhados no mesmo estilo.
    - Pronto quando: os 4 com todas as reações (da vez, pensando, captura, vitória, derrota) no estilo novo; amostra e ok final. · Tamanho M / P · Testador: não.
  - [ ] 22d. Pedras e madeira com mais tons e fonte pixel própria gerada por script no lugar das 3 fontes de terceiros (só os caracteres usados no jogo, inclusive 围棋 e o pinyin, com script que confere a cobertura contra os textos).
    - Pronto quando: nenhuma fonte de terceiros na aba Network; a fonte cobre todos os caracteres dos textos (conferido por script); pedras e madeira com ok. · Tamanho M / M · Testador: não (só o script de cobertura ganha teste).
- [ ] 23. Som: variações dos efeitos, som estéreo pela coluna, temas de música por tela, música que reage à partida, volumes separados (ok).
  - Pronto quando: pelo menos 3 variações por efeito; som à esquerda na 1ª coluna e à direita na última; cada tela com seu tema; volumes salvos voltam ao recarregar; nada toca antes do 1º clique; ok. · Tamanho M / P · Testador: não.
- [ ] 24. Celular: lupa ao tocar (arrastar ajusta, soltar joga), modo paisagem, áreas seguras, vibração, tela acesa durante a partida (ok: lupa).
  - Pronto quando: lupa conferida em 375 px; paisagem 667x375 sem cortar o tabuleiro; áreas seguras respeitadas; vibração e tela acesa só onde o navegador tem a função, sem erro onde não tem; ok da lupa. · Tamanho M / P · Testador: não.
- [ ] 25. Acessibilidade: jogar pelo teclado, leitor de tela anunciando os lances, contraste conferido, coordenadas na borda (ok: coordenadas).
  - Pronto quando: uma partida inteira só pelo teclado (inclusive passar, desfazer e contagem); o leitor de tela anuncia lance, captura e fim; contraste de pelo menos 4,5:1 nos textos (medido); Lighthouse de acessibilidade sem erros; ok das coordenadas. · Tamanho M / P · Testador: não.
- [ ] 26. Extras, em quatro partes (ok em cada uma):
  - [ ] 26a. Pedras de vantagem (handicap).
    - Pronto quando: pedras nos pontos certos no 9x9, 13x13 e 19x19; compensação de pontos certa na regra chinesa; SGF com handicap lido e gravado (hoje `sgf.js` recusa); motor e computador aceitam; `regras.html` e o resumo atualizados; ok. · Tamanho M / M · Testador: entra.
  - [ ] 26b. Relógio (byo-yomi, como no roteiro aprovado em 2026-12-18; o tipo de relógio e os tempos esperam o ok).
    - Pronto quando: usa o relógio único; pausa ao trocar de aba; perde por tempo do jeito certo (testado); ok. · Tamanho M / P · Testador: entra.
  - [ ] 26c. Estatísticas.
    - Pronto quando: salvas e com migração testada; ok. · Tamanho P / P · Testador: entra (dados salvos).
  - [ ] 26d. Dica antes do atari: o Mestre avisa quando um grupo do jogador com duas liberdades corre perigo de verdade.
    - Pronto quando: o aviso só sai quando o jogo prova o perigo (uma sequência que captura), com testes de posição em que o grupo escapa e em que não; falas curtas no celular; ok. · Tamanho M / P · Testador: entra.
- [ ] 27. Fechamento: revisão pelos subagentes, README da versão 2 com prints novos (skill para refazer os prints), `/security-review` antes do push, juntar na `main` e publicar só quando o usuário pedir.
  - Pronto quando: subagentes sem P0/P1; README da v2 com prints novos; `/security-review` sem nada grave; a junção na `main` e a publicação só depois do pedido do usuário. · Teto: 2 tentativas · Tamanho M / M · Testador: não.

## Regras do Go

Marcar [x] só quando a regra estiver pronta e com teste verde no `testes.html`.

- [x] Pedras alternando (preto começa; pedra nunca se move)
- [x] Liberdades e grupos (vizinhos na horizontal e vertical; diagonal não conta)
- [x] Captura (grupo sem liberdades sai do tabuleiro)
- [x] Suicídio proibido (a menos que a jogada capture algo)
- [x] Ko simples (não pode repetir a posição de antes da última jogada do adversário)
- [x] Superko posicional (nenhuma jogada pode recriar uma posição do tabuleiro que já existiu na partida; regra chinesa oficial, etapa 17)
- [x] Passar e fim com dois passes seguidos
- [x] Grupos mortos marcados no fim, por acordo dos dois jogadores; se discordarem, a partida continua. Grupos com vida garantida (algoritmo de Benson) não podem ser marcados. Sem palpites automáticos: o jogo só bloqueia o que consegue provar.
- [x] Contagem chinesa (área) com komi 7,5
