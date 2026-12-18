# Jogo de Go

Jogo de Go para jogar no navegador, duas pessoas no mesmo computador ou celular, ou contra o computador (versão 2).

**Público:** qualquer jogador que tiver acesso ao jogo. Escreva textos, regras e telas pensando em iniciantes em geral. As regras seguem o Go oficial (regra chinesa), sem simplificações.
O jogo roda por um servidor: local (WAMP) em http://localhost/go/, o site no GitHub Pages ou o app instalado (PWA). Desde a versão 2 não abre mais com duplo clique no index.html (módulos ES, Workers e Service Worker exigem servidor).
O andamento detalhado fica no PROGRESSO.md (só local, fora do Git).

## Regras de trabalho

- Só HTML, CSS e JavaScript puro, sem frameworks, sem npm e sem etapa de build. 100% gratuito e sem nada de terceiros: nada de engines, bibliotecas, CDNs, fontes ou imagens externas; só o que o navegador oferece e o que for escrito aqui.
- Módulos ES (`<script type="module">`, `import`/`export`). Cada página tem um import map com todos os módulos de `js/` e o `?v=` de cada um (o navegador do WAMP não recebe Cache-Control).
- JSDoc completo e `// @ts-check` em todo arquivo .js; a checagem de tipos (`powershell -File ferramentas/checar-tipos.ps1`, TypeScript que vem no VS Code) precisa passar sem erros.
- Use o JavaScript e as APIs mais atuais, robustos e de melhor desempenho (ternário `?:`, `const`/`let`, arrow functions, desestruturação, `?.`, `async/await`, classes com campos privados, Workers, OffscreenCanvas etc.). Não simplifique pensando em quem está aprendendo a linguagem: o objetivo é aprender a usar o Claude Code. (Os textos e telas do jogo continuam pensados para iniciantes no Go.)
- Prioridades: 60 fps sem travar a tela, acessibilidade (teclado, leitor de tela, contraste), respeitar "reduzir movimento", código robusto e testado.
- Comentários em português explicando cada parte.
- Lógica das regras (`js/regras.js`) separada do desenho na tela (`js/tela.js`). Não altere as regras já testadas sem necessidade.
- Toda regra nova ganha teste no `testes.html`.
- Ao fim de cada etapa: rodar os testes e a checagem de tipos, me resumir o que mudou e como testar, marcar a etapa como feita no plano e fazer commit com mensagem em português.
- Uma etapa por vez. Ao terminar uma etapa, pare e espere eu testar antes de seguir.
- Seja proativo: melhoria segura, gratuita e reversível, aplique; melhoria que muda a cara ou o jeito de jogar, explique em linguagem simples, recomende e espere meu ok; técnica mais avançada que eu não pedi, sugira e explique o ganho.
- No navegador do app, abra o jogo e os testes sempre pelo WAMP (http://localhost/go/ e http://localhost/go/testes.html), nunca como arquivo (file:///).
- Versão 2: trabalhar só na branch `versao-2`, sem `git push` e sem mexer na `main` até eu pedir (a v1 está na etiqueta `v1.0`). Não mude a visibilidade do repositório nem as configurações do GitHub Pages sem eu pedir.
- A cada etapa com algo visível, atualize o README.md (vitrine pública do projeto).
- Falas do Mestre (em todas as etapas, inclusive dicas, comentários e lições): ele é chinês, então de vez em quando solta palavras em mandarim, em pinyin com os acentos de tom, como parte natural da frase e SEM parênteses: primeiro o mandarim, depois o mesmo em português, como quem fala duas vezes. "Nǐ hǎo!" vai sozinho, sem tradução. Exemplos: "Eu sou o Mestre, o Shīfu", "Xiǎoxīn, cuidado", "Gōngxǐ huòshèng, Preto! Parabéns pela vitória!". Só um toque por fala, sem exagerar.
- Ao mudar qualquer .js ou .css, o `?v=` de todos os `<script>`, `<link>` e do import map do index.html, regras.html, testes.html e mestre.html precisa de um valor novo (data + letras, ex.: `20261217c`; depois do `z` vem `za`). O hook `trocar-versao` faz isso sozinho; troque à mão só se o hook não rodou.

## Automações do Claude Code (`.claude/`)

- Hook `PostToolUse` (`hooks/trocar-versao.ps1`): ao editar um arquivo de `js/` ou `css/`, troca o `?v=` dos 4 HTML e refaz o import map com todos os módulos de `js/`.
- Hook `Stop` (`hooks/rodar-testes.ps1`): se há mudança não commitada em `js/`, `testes/`, `ferramentas/` ou no `testes.html`, roda `ferramentas/checar-tipos.ps1` e `ferramentas/rodar-testes.ps1` (o `testes.html` no Chrome headless pelo WAMP); se algo falhar, devolve os erros antes de encerrar a resposta. Com o WAMP desligado, só avisa.
- Skill `/fechar-etapa`: o ritual de fim de etapa (testes, plano, PROGRESSO, README, commit; push só quando permitido). Só o usuário chama.
- Subagentes: `revisor-do-mestre` (textos, mandarim do Mestre, linguagem para iniciantes) e `auditor-de-regras` (lógica contra as regras chinesas e casos sem teste). Só leem; não editam.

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
- [x] 12b. Dica e comentários do Mestre (`js/analise.js`, só lógica, com testes): botão "Dica" na partida (o Mestre aparece num canto; 1º clique mostra a região, 2º o ponto) e comentários do Mestre na revisão de lances, com botão para ligar/desligar. Só afirma o que consegue provar (atari, captura perdida, auto-atari, ko); sem IA de rede neural, para seguir sem frameworks e abrindo com duplo clique.
- [x] 13. Lições: 6 lições (dados em `js/licoes.js`, para editar os textos; lógica testada em `js/tutorial.js`; tela em `js/telalicoes.js`) e, depois de todas, a partida contra o Mestre no 9x9 (jogador de Preto, Mestre de Branco, níveis aprendiz e de verdade), que pode ser jogada de novo sempre.
- [x] 14. Personagens: tela "Quem vai jogar?" depois do tamanho (nome + 1 de 4 personagens, sem repetir; guardado em `jogoDeGo.jogadores`). Desenhos e lógica testada em `js/personagens.js`, tela em `js/jogadores.js`. Na partida entre dois jogadores, os personagens ficam à direita do tabuleiro (o da vez em destaque, pensando: mão no queixo e balão de reticências) e reagem a captura, vitória e derrota; não aparecem nas lições, na revisão nem contra o Mestre.
- [x] 14b. Fundo das páginas (`js/fundo.js`): paisagem chinesa em pixel art ao anoitecer (lua, montanhas na névoa, lago com barquinho, pinheiro, ameixeira e chorão), animada (pétalas com vento, névoa, chorão balançando, garças). Lógica pura testada; parado com prefers-reduced-motion; `<body data-sem-fundo>` desliga.
- [x] 14c. Música de fundo e abertura (`js/musica.js`, `js/abertura.js`): flauta chinesa gerada por código (Web Audio, escala pentatônica yǔ, cítara e eco), em todas as páginas, com botão de alto-falante fixo no canto de cima à direita (escolha em `jogoDeGo.musica`; `<body data-sem-musica>` tira). Tela de abertura (pergaminho pintado em CSS com 围棋, "Wéiqí · o jogo do cerco", título e "Clique ou toque para começar") na tela inicial, uma vez por visita: o clique libera o áudio e só então o Mestre dá as boas-vindas. O botão de sons da partida virou "Efeitos".
- [x] 15. Compartilhar: celular e toque (regras em `@media (max-width: 560px)` no fim do estilo.css; no celular em pé o tabuleiro usa a largura da tela; o toque pede confirmação quando a casa fica com menos de 30 px na tela, `CASA_MINIMA_PARA_O_DEDO` em tela.js: 1º toque mostra a pedra fantasma, 2º no mesmo ponto joga). No celular (toque, tela pequena) somem "Revisar partida de um arquivo .sgf" e "Exportar .sgf" (classe `soNoComputador`); fica só a revisão da partida atual. Publicado no GitHub Pages (repositório público, branch `main`, raiz): https://thaiann.github.io/go/ ; cada `git push` atualiza o site em cerca de 1 minuto. Commits com o e-mail noreply do GitHub.

## Plano da versão 2 (branch `versao-2`)

Roteiro aprovado em 2026-12-18. "(ok)" = a parte que muda a cara ou o jeito de jogar espera o ok do usuário.

- [x] 16. Base moderna: módulos ES com import map, estado compartilhado sem variáveis globais soltas, JSDoc + `@ts-check` em tudo com checagem de tipos automática, um relógio único de animação (requestAnimationFrame) no lugar dos `setInterval`, correção do bug do "Continuar jogando" (revisão e .sgf) e testes dos casos de borda que faltavam. A tela não muda.
- [ ] 17. Motor rápido de Go (`js/motor.js`): tabuleiro em array tipado, grupos incrementais, desfazer por pilha, hash Zobrist, superko posicional (regra chinesa oficial), conferido contra `js/regras.js` em milhares de partidas sorteadas.
- [ ] 18. Adversário computador: Monte Carlo Tree Search com RAVE e heurísticas de Go em Web Workers paralelos, 5 níveis (ok: onde aparece, Mestre das lições usando o motor, sugestão de mortos na contagem).
- [ ] 19. Revisão com árvore de variações, SGF completo (variações e comentários), biblioteca de partidas no IndexedDB e gráfico de quem está ganhando (ok: layout).
- [ ] 20. App instalável e offline (PWA): manifest, ícones desenhados por script próprio, Service Worker com cache versionado, aviso de nova versão (ok: botão Instalar).
- [ ] 21. Animações: pedra caindo, capturas se desfazendo em pixels, View Transitions entre telas, brilho e partículas, tudo respeitando "reduzir movimento" (ok).
- [ ] 22. Gráficos (ok), no estilo 16 bits caprichado com luz e efeitos modernos (arte original, inspirada em jogos atuais de pixel art, sem copiar nenhum). Dividida em partes, cada uma testada e aprovada antes da próxima:
  - [ ] 22a. Luz e efeitos: fundo em WebGL2 com shaders num OffscreenCanvas em Worker, luz da lua e das lanternas no cenário e no tabuleiro, brilho, reflexo no lago, profundidade na paisagem; 60 fps.
  - [ ] 22b. Mestre redesenhado em 16 bits (cerca de 15 cores, 3 a 4 tons por parte, luz de um lado, contorno colorido, mais quadros de animação): primeiro uma amostra para aprovar, depois todas as poses e expressões.
  - [ ] 22c. Os 4 personagens redesenhados no mesmo estilo.
  - [ ] 22d. Pedras e madeira com mais tons e fonte pixel própria gerada por script no lugar das 3 fontes de terceiros.
- [ ] 23. Som: variações dos efeitos, som estéreo pela coluna, temas de música por tela, música que reage à partida, volumes separados (ok).
- [ ] 24. Celular: lupa ao tocar, modo paisagem, áreas seguras, vibração, tela acesa durante a partida (ok: lupa).
- [ ] 25. Acessibilidade: jogar pelo teclado, leitor de tela anunciando os lances, contraste conferido, coordenadas na borda (ok: coordenadas).
- [ ] 26. Extras: pedras de vantagem (handicap), relógio, estatísticas (ok em cada um).
- [ ] 27. Fechamento: revisão pelos subagentes, README da versão 2 com prints novos, juntar na `main` e publicar só quando o usuário pedir.

## Regras do Go

Marcar [x] só quando a regra estiver pronta e com teste verde no `testes.html`.

- [x] Pedras alternando (preto começa; pedra nunca se move)
- [x] Liberdades e grupos (vizinhos na horizontal e vertical; diagonal não conta)
- [x] Captura (grupo sem liberdades sai do tabuleiro)
- [x] Suicídio proibido (a menos que a jogada capture algo)
- [x] Ko simples (não pode repetir a posição de antes da última jogada do adversário)
- [ ] Superko posicional (nenhuma jogada pode recriar uma posição do tabuleiro que já existiu na partida; regra chinesa oficial, etapa 17)
- [x] Passar e fim com dois passes seguidos
- [x] Grupos mortos marcados no fim, por acordo dos dois jogadores; se discordarem, a partida continua. Grupos com vida garantida (algoritmo de Benson) não podem ser marcados. Sem palpites automáticos: o jogo só bloqueia o que consegue provar.
- [x] Contagem chinesa (área) com komi 7,5
