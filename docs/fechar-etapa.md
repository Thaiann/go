# Passos do Go no `/fechar-etapa`

A skill `/fechar-etapa` é global (`~/.claude/skills/fechar-etapa/`) e lê este arquivo no passo 0. Aqui ficam só os passos que o Go acrescenta.

- **Passo 1 (testes):** a convenção já roda `ferramentas/checar-tipos.ps1` ("Tipos OK") e `ferramentas/rodar-testes.ps1` ("N passaram, 0 falharam"). Para ver a página, abra http://localhost/go/testes.html, nunca como `file:///`. Etapa que mexe nas regras, no motor ou na IA roda também os testes pesados: `powershell -File ferramentas/rodar-testes.ps1 -Pesado` (uns 3 minutos; mostra a velocidade do motor). O script tem teto de tempo (`-Teto`, padrão 300 s no pesado e 90 s no normal): mostra o progresso a cada 15 s ("N testes começados; agora: ...", tirado do `console.info("[teste] ...")` de cada teste) e, se passar do teto, encerra o Chrome dele e diz em qual teste a página parou (o log, `%TEMP%\go-testes-progresso-<PID>.log`, fica guardado e o caminho sai na tela). No Chrome sem janela (`--virtual-time-budget`) o relógio da página pode parar: medida de velocidade em teste é por quantidade fixa de trabalho, nunca "até passar N ms" (foi o que travou o pesado na 18a).
- **Passo 2 (tela), antes da prova visual:** se a etapa mexeu em `js/` ou `css/`, troque a versão do cache uma vez: `powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/trocar-versao.ps1` (troca o `?v=` dos 4 HTML e refaz o import map). Depois disso, o jogo fica em http://localhost/go/ (e as páginas regras.html e mestre.html). A prova visual é a skill global `verificar-site` (roteiro em `docs/verificar-site.md`, larguras 375 e 1280), em TODA etapa: etapa sem mudança na tela faz só o roteiro básico.
- **Passo 5 (juiz):** juiz sempre (e testador se o plano mandou). Os revisores extras custam caro (na etapa 17, o fechamento foi de 13% a 49% do limite de 5 h), então entram só no assunto deles:
  - `revisor-do-mestre`: só se a etapa mexeu em fala ou texto do Mestre;
  - `auditor-de-regras`: só se a etapa mexeu em regra do jogo (captura, suicídio, ko/superko, pontuação, fim de jogo). Motor, velocidade, IA e tela sem mudança de regra não chamam;
  - `/code-review`: só em etapa de lógica grande, e só se o plano aprovado da etapa disse que entra.
  O olhar de desempenho do juiz entra em mudanças no motor e na IA.
- **Passo 7 (documentos), antes do commit:**
  1. **Cache:** todos os `?v=` do index.html, regras.html, testes.html e mestre.html com o mesmo valor (o `trocar-versao.ps1` do passo 2 faz isso; se a etapa mudou `js/` ou `css/` depois do passo 2, rode-o de novo).
  2. **Plano:** em `docs/plano.md`, marque a etapa com `[x]` e resuma em uma linha o que ela entregou; marque as regras do Go que ficaram prontas, só se tiverem teste verde.
  3. **Regras do jogo:** se alguma regra mudou, atualize a página `regras.html` e o resumo rápido (`#painelResumo` no index.html).
  4. **README:** se a tela mudou bastante, refaça também os prints.
- **Passo 8 (trava da prova visual), antes do commit:** `powershell -NoProfile -ExecutionPolicy Bypass -File "C:/Users/Thai/.claude/skills/verificar-site/scripts/conferir-prints.ps1" -Etapa <n> -Larguras 375,1280`. Código 1 = sem os prints da etapa, **sem commit**: rode a skill `verificar-site` (se o Chrome não conectar, a etapa fica "a conferir" e o commit espera o ok do usuário).
- **Passo 9 (commit):** mensagem do tipo "Etapa 17: ..." dizendo o que o jogador ganhou.
- **Passo 10 (push):** a branch de trabalho é a `versao-2`. Com o ok do usuário, `git push -u origin versao-2` é uma cópia no GitHub (o repositório é público) e não muda o site. A `main` e o GitHub Pages só quando ele pedir.
