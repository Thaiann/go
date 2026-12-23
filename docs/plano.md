# Plano e regras do Go

O plano das etapas e a lista das regras do Go (o índice fica no `CLAUDE.md`). Etapa fechada fica em uma linha com `[x]`; o detalhe está em `docs/historico.md`.

## Plano

- [x] 0 a 15 (mais 7b, 8b, 12b, 14b e 14c): versão 1 completa, publicada em https://thaiann.github.io/go/.

## Plano da versão 2 (branch `versao-2`)

Roteiro aprovado em 2026-12-18; revisado em 2026-12-21 com as sugestões do juiz (cada etapa com "pronto quando", teto, tamanho e testador; 18, 19 e 26 divididas); encurtado em 2026-12-23, a pedido do usuário: a versão 2 termina na 19, mais o fechamento (20). As antigas 20 a 26 foram descartadas (texto em `docs/historico.md`): não propor de novo. "(ok)" = a parte que muda a cara ou o jeito de jogar espera o ok do usuário.

Em toda etapa: **Teto** = no máximo 3 tentativas para o mesmo erro; depois, parar e contar. **Pronto quando** inclui sempre, sem repetir em cada uma: testes e tipos passam e, se mexe na tela, conferido em 375 e 1280 px. **Tamanho** = trabalho / uso do plano (P/M/G). **Prova visual** (skill `verificar-site`, `docs/verificar-site.md`) só em etapa que mexe no que aparece na tela; etapa só de motor, regras, IA ou testes grava `prints/etapa-<n>/PULADA.txt` com o motivo (desde 2026-12-21). As etapas abaixo não trazem o campo: o plano curto de cada etapa diz "Prova visual: sim/não", e na dúvida a prova entra; em etapa que mexe na tela, ela só fica de fora se o usuário a dispensar ao aprovar o plano. Testes pesados (milhares de partidas, partidas entre níveis, medidas de velocidade) ficam numa página à parte (`testes.html?pesado`), rodada no fechamento da etapa; o `testes.html` normal leva só uma amostra pequena, para não estourar o tempo do `rodar-testes.ps1` nem deixar o hook Stop lento.

- [x] 16. Base moderna: módulos ES, `@ts-check`, relógio único de animação.
- [x] 17. Motor rápido (`js/motor.js`) e superko posicional.
- [x] 18. Adversário computador (18a a 18d): busca, 5 níveis em Workers, tela, partida salva e pedras mortas.
- [ ] 19. Revisão e biblioteca, em três partes:
  - [x] 19a. Variações e SGF completo (19a1 a 19a3): árvore, variações e comentários na revisão, contorno e aviso de posição repetida.
  - [ ] 19b. Biblioteca de partidas e continuar um .sgf (dividida em partes em 2026-12-23, com o ok do usuário):
    - [x] 19b1. Biblioteca de partidas no IndexedDB: tela "Minhas partidas" para continuar, rever e apagar.
    - [ ] 19b2. Personagem e .sgf contra o computador. Em "Quem vai jogar?", ao trocar para "Contra o computador", levar também o personagem escolhido (hoje só vai o nome, e só se não houver outro guardado), com teste. E "Jogar a partir daqui" num arquivo .sgf abre a "Quem vai jogar?", com dois jogadores ou o computador (cor e nível), e a partida começa daquela posição; "Voltar" retorna à revisão, no mesmo lance (ok do usuário em 2026-12-22; hoje vira sempre partida entre dois jogadores).
      - Pronto quando: o personagem vai junto ao trocar de modo (testado); de um .sgf, dá para continuar com dois jogadores ou contra o computador nas duas cores, ele joga se for a vez dele, e desfazer e recarregar funcionam (testado). · Tamanho P / M · Testador: entra (só no .sgf contra o computador). · Prova visual: sim.
  - [ ] 19c. Gráfico de quem está ganhando, pela avaliação do motor (ok: layout e gráfico).
    - Pronto quando: ok do layout; o gráfico se calcula sem travar a tela (Worker). · Tamanho M / M · Testador: não.
- [ ] 20. Fechamento da versão 2 e commit final: README da versão 2 com prints novos (inclusive o da dica, que está antigo) e documentos sem citar o que foi descartado.
  - Pronto quando: o README mostra o jogo como ele está, com prints novos em 375 e 1280 px; `/security-review` sem nada grave; commit final na `versao-2`. Juntar na `main` e publicar, só quando o usuário pedir. · Teto: 2 tentativas · Tamanho P / M · Testador: não. · Prova visual: não (só os prints do README).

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
