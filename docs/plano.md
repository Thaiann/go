# Plano e regras do Go

O plano das etapas e a lista das regras do Go (o índice fica no `CLAUDE.md`). Etapa fechada fica em uma linha com `[x]`; o detalhe está em `docs/historico.md`.

## Plano

- [x] 0 a 15 (mais 7b, 8b, 12b, 14b e 14c): versão 1 completa, publicada em https://thaiann.github.io/go/.

## Plano da versão 2 (branch `versao-2`)

Roteiro aprovado em 2026-12-18; revisado em 2026-12-21 com as sugestões do juiz (cada etapa com "pronto quando", teto, tamanho e testador; 18, 19 e 26 divididas). "(ok)" = a parte que muda a cara ou o jeito de jogar espera o ok do usuário.

Em toda etapa: **Teto** = no máximo 3 tentativas para o mesmo erro; depois, parar e contar. **Pronto quando** inclui sempre, sem repetir em cada uma: testes e tipos passam e, se mexe na tela, conferido em 375 e 1280 px. **Tamanho** = trabalho / uso do plano (P/M/G). **Prova visual** (skill `verificar-site`, `docs/verificar-site.md`) só em etapa que mexe no que aparece na tela; etapa só de motor, regras, IA ou testes grava `prints/etapa-<n>/PULADA.txt` com o motivo (desde 2026-12-21). As etapas abaixo não trazem o campo: o plano curto de cada etapa diz "Prova visual: sim/não", e na dúvida a prova entra; em etapa que mexe na tela, ela só fica de fora se o usuário a dispensar ao aprovar o plano. Testes pesados (milhares de partidas, partidas entre níveis, medidas de velocidade) ficam numa página à parte (`testes.html?pesado`), rodada no fechamento da etapa; o `testes.html` normal leva só uma amostra pequena, para não estourar os 10 s do `rodar-testes.ps1` nem deixar o hook Stop lento.

- [x] 16. Base moderna: módulos ES, `@ts-check`, relógio único de animação.
- [x] 17. Motor rápido (`js/motor.js`) e superko posicional.
- [x] 18. Adversário computador (18a a 18d): busca, 5 níveis em Workers, tela, partida salva e pedras mortas.
- [ ] 19. Revisão e biblioteca, em três partes:
  - [x] 19a. Variações e SGF completo (19a1 a 19a3): árvore, variações e comentários na revisão, contorno e aviso de posição repetida.
  - [ ] 19b. Biblioteca de partidas e continuar um .sgf (dividida em partes em 2026-12-23, com o ok do usuário):
    - [ ] 19b1. Biblioteca de partidas no IndexedDB (`js/biblioteca.js`): botão "Minhas partidas" na tela inicial, com a lista (data, tamanho, quem jogou, lances, situação ou resultado). As partidas entram sozinhas a partir do 1º lance, entre dois jogadores ou contra o computador (contra o Mestre, não), cada uma com os seus nomes e personagens. A em andamento abre para continuar; a terminada, na revisão; apagar pede confirmação. O localStorage segue com a partida atual.
      - Pronto quando: salva, lista, abre e apaga; a partida salva no localStorage (`jogoDeGo.partidaSalva`) continua abrindo e aparece uma única vez na lista (migração testada); duas partidas em andamento não se misturam; sem IndexedDB, o jogo segue como antes. · Tamanho M / M · Testador: entra (dados salvos). · Prova visual: sim.
    - [ ] 19b2. Personagem e .sgf contra o computador. Em "Quem vai jogar?", ao trocar para "Contra o computador", levar também o personagem escolhido (hoje só vai o nome, e só se não houver outro guardado), com teste. E "Jogar a partir daqui" num arquivo .sgf abre a "Quem vai jogar?", com dois jogadores ou o computador (cor e nível), e a partida começa daquela posição; "Voltar" retorna à revisão, no mesmo lance (ok do usuário em 2026-12-22; hoje vira sempre partida entre dois jogadores).
      - Pronto quando: o personagem vai junto ao trocar de modo (testado); de um .sgf, dá para continuar com dois jogadores ou contra o computador nas duas cores, ele joga se for a vez dele, e desfazer e recarregar funcionam (testado). · Tamanho P / M · Testador: entra (só no .sgf contra o computador). · Prova visual: sim.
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
  - [ ] 26c. Estatísticas, calculadas das partidas da biblioteca (19b1), sem guardar outra cópia; quais mostrar espera o ok.
    - Pronto quando: os números batem com uma biblioteca de exemplo (testado); se algo for salvo à parte, migração testada; ok. · Tamanho P / P · Testador: entra (dados salvos).
  - [ ] 26d. Dica antes do atari: o Mestre avisa quando um grupo do jogador com duas liberdades corre perigo de verdade.
    - Pronto quando: o aviso só sai quando o jogo prova o perigo (uma sequência que captura), com testes de posição em que o grupo escapa e em que não; falas curtas no celular; ok. · Tamanho M / P · Testador: entra.
- [ ] 27. Fechamento: revisão pelos subagentes, README da versão 2 com prints novos (skill para refazer os prints), `/security-review` antes do push, juntar na `main` e publicar só quando o usuário pedir.
  - Pronto quando: subagentes sem P0/P1; README da v2 com prints novos; a fonte da 22d cobre os textos novos das etapas 23 a 26 (script de cobertura); `/security-review` sem nada grave; a junção na `main` e a publicação só depois do pedido do usuário. · Teto: 2 tentativas · Tamanho M / M · Testador: não.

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
