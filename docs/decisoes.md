# Decisões tomadas (e por quê)

Decisões do projeto que continuam valendo (o índice fica no `CLAUDE.md`). Leia antes de mudar algo que já foi decidido; decisão nova entra aqui com o motivo.

## Jogo e regras

- Em escolhas técnicas, seguir direto a opção mais usada profissionalmente (pedido do usuário), sem perguntar.
- Grupos mortos: marcação por acordo dos dois jogadores + "Continuar jogando" se discordarem (procedimento oficial). O jogo só bloqueia o que prova (Benson: vida garantida). Sem palpites automáticos, a pedido do usuário.
- 12b (Dica e comentários do Mestre): heurísticas que o jogo consegue PROVAR (atari, captura perdida, auto-atari, ko), com o porquê; na v1, sem Monte Carlo pesado nem rede neural (sem frameworks). Dica em dois níveis (região, depois ponto); comentários na revisão com botão liga/desliga. Durante a partida o Mestre só aparece ao clicar em Dica (e nos parabéns do fim). O adversário com Monte Carlo (MCTS) em Web Workers chega na etapa 18 da v2.
- Sem janelas do navegador (confirm/alert): o usuário não quer. "Desistir" pergunta na própria página, como a contagem: os botões da jogada viram "Sim, desistir" / "Não, continuar jogando" e o tabuleiro espera a resposta (`pedidoDeDesistencia` em tela.js, cai sozinho se a partida mudar). Outras confirmações usam a caixa `pedirConfirmacao` de revisao.js.
- Lista `lances` fica fora das cópias do histórico (evita crescer ao quadrado); `desfazer` tira o último lance.
- Importar .sgf só na tela inicial e sempre abrindo a revisão. Arquivo abre no tabuleiro vazio; a revisão da partida abre no lance atual. No celular (toque, tela pequena) não há importar nem exportar .sgf (classe `soNoComputador`: toque + `hover: none` + lado ≤ 560px, em pé ou deitado).
- Komi sempre 7,5; arquivo com outro komi gera aviso. Partida que acabou de vez apaga o salvamento.
- Código: sempre JS mais atual, robusto e de melhor desempenho, sem simplificar para iniciantes na linguagem.
- Nos textos, falar sempre de "jogadores", nunca de pessoas específicas.
- Toque: com casa menor que 30 px na tela (`CASA_MINIMA_PARA_O_DEDO` em tela.js) o 1º toque mostra a pedra fantasma e o 2º no mesmo ponto joga; a contagem joga direto. Pedra fantasma só com mouse; `touch-action: manipulation`.

## Visual e som

- Mestre do canto fica à ESQUERDA do tabuleiro, a 40vh do topo e a 24px do tabuleiro (variável CSS `--lado-tabuleiro`, posta por `ajustarTamanho`; abaixo de 1150px volta para a borda; no celular, embaixo da tela); balão com largura `clamp(250px, 50vw - 420px, 330px)` para não cobrir o objetivo da lição na janela de 1536 px.
- Fundo ao ANOITECER (uma versão clara exigiria escurecer os textos soltos). Abertura com pergaminho pintado em CSS e 围棋 (escolha do usuário).
- Ícone da aba: SVG pixel art embutido (data URI) no `<link rel="icon">` dos 4 HTML; sem arquivo de imagem.
- Sprite do Mestre (pedido do usuário na etapa 12): túnica vermelha com dourado; no "apontando", o indicador é o dedo de CIMA da mão fechada; no "explicando" (palma para a frente) o indicador fica do lado de dentro, perto do rosto, e comprido (curto parecia "joinha"). Boas-vindas só na 1ª visita + botão "Falar com o Mestre"; "blip" a cada 2 letras.
- Mandarim já usado nas falas (evitar repetir demais): Shīfu, wéiqí, zhù nǐ hǎoyùn, xiǎoxīn, nàixīn, tízi (captura), jīn jiǎo yín biān (canto de ouro, lado de prata), gōngxǐ huòshèng. A fonte VT323 mostra bem os acentos de tom (a regra de escrita está em `docs/textos-e-mestre.md`).
- Lições todas liberadas, partida contra o Mestre depois delas, sem botão de apagar progresso. Personagens com pose "pensando" (na contagem ninguém pensa); não aparecem nas lições, na revisão nem contra o Mestre.
- 1º som sem atraso: `aquecerAudio` (sons.js) prepara o AudioContext no 1º pointerdown/keydown/touchstart; `tocarSom` fica em silêncio antes de qualquer gesto e não acumula sons.
- Cache: o Apache do WAMP não manda Cache-Control (não mexer no httpd.conf, que é compartilhado com outros sistemas). Solução: `?v=AAAAMMDD+letra` em todos os script/link e no import map dos 4 HTML (o hook `trocar-versao` cuida disso).

## Versão 2

- Aprovadas em 2026-12-18 (as recomendações do Claude): (1) sem abrir com duplo clique, só por servidor ou PWA; (2) fonte pixel própria no lugar das 3 de terceiros (Press Start 2P, VT323, Ma Shan Zheng, que conflitam com a regra "nada de terceiros"; etapa 22d); (3) superko posicional (etapa 17); (4) a `versao-2` não vai para a `main` nem para o site sem pedido do usuário. Mesmo repositório (sem cópia "jogo 2"); a v1 está na etiqueta `v1.0`.
- Checagem de tipos sem instalar nada: o TypeScript 6.0.3 vem dentro do VS Code (`extensions/node_modules/typescript/lib/typescript.js`) e o próprio `Code.exe` roda como Node com `ELECTRON_RUN_AS_NODE=1`.
- Edição por script: sem Python; Node via `Code.exe` com `ELECTRON_RUN_AS_NODE=1` (scripts só no scratchpad). Edição por script não dispara o hook `trocar-versao`: rode o hook à mão depois.
- Subagentes e hooks criados no meio de uma sessão só carregam na próxima.
- Motor (etapa 17): `js/regras.js` fica como referência, mas é lenta para MCTS (JSON do estado a cada lance, chaves texto, ko por string do tabuleiro). Motor próprio com Uint8Array + borda, grupos incrementais, ponto de ko, pilha de desfazer, Zobrist, teste diferencial contra regras.js e medida de partidas por segundo.
- Como ficou o motor (etapa 17): pseudoliberdades (zero exatamente quando as liberdades reais são zero; as reais saem de `liberdadesDe`); desfazer por rastro (toda escrita nos arrays anota o valor antigo) + pilha em Int32Array, sem objeto por lance; hash Zobrist de 64 bits guardado como chave de 53 bits num `Map` (contagem por posição, porque o passe repete a posição); o superko joga e desfaz se a chave já existe. Superko posicional (só as pedras, não a vez), como na regra chinesa. Em `regras.js`, `avaliarJogada` (pura) faz toda a checagem e `jogar` só aplica; o superko compara com as posições do histórico (texto guardado por cópia num WeakMap, filtro pelo número de pedras), então partidas salvas antes continuam abrindo. O ko simples mantém a mensagem antiga; o resto do superko tem mensagem própria ("Superko: ..."). Na prática o passe quase nunca muda nada no ko simples (quem retoma precisa que o outro jogue antes); ele conta nos ciclos com dois ou mais kos.
- Registros sem superko (etapa 17): revisão e .sgf refazem os lances como foram jogados (`fazerLance` com `{ superko: false }`; `Motor.doJogo` idem), conferindo só suicídio e ko simples. Por quê: é o que os programas de Go fazem, e partidas salvas antes da etapa 17 (ou .sgf de outras regras) que repetiram posição continuam abrindo. Lance novo, a partir de qualquer ponto, sempre usa o superko.
- Detalhes do roteiro que o `docs/plano.md` não lista: 22 com referência de clima em jogos atuais de pixel art como Sea of Stars e Octopath Traveler (só o clima, sem copiar nada); 25 com aria-live nos lances.
- Prints do README (v1): Chrome headless (`--headless=new --screenshot --window-size --virtual-time-budget`) carregando uma página auxiliar temporária (`_prints/driver.html?cena=X`) que abria o jogo num iframe e chamava as funções dele (variáveis `let` de nível de módulo só por `w.eval`; disparar `resize` e `getAnimations().finish()` antes do print); a janela headless tem largura mínima ~500, então o celular foi um iframe de 390 recortado com System.Drawing. A página auxiliar foi apagada; recriar na etapa 27.
- Roteiro revisado em 2026-12-21 (sugestões do juiz aprovadas pelo usuário): cada etapa com "pronto quando", teto, tamanho e testador em `docs/plano.md`; 18, 19 e 26 divididas em partes. Superko posicional também em `regras.js` (não só no motor), para a tela e o computador concordarem sobre o que é lance permitido. Animações da 21 independentes do desenho da pedra (assim a 22d não as obriga a ser refeitas). Testes pesados numa página à parte (`testes.html?pesado`), rodada no fechamento, para o `testes.html` normal continuar rápido.
