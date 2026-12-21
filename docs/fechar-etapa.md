# Passos do Go no `/fechar-etapa`

A skill `/fechar-etapa` é global (`~/.claude/skills/fechar-etapa/`) e lê este arquivo no passo 0. Aqui ficam só os passos que o Go acrescenta.

- **Passo 1 (testes):** a convenção já roda `ferramentas/checar-tipos.ps1` ("Tipos OK") e `ferramentas/rodar-testes.ps1` ("N passaram, 0 falharam"). Para ver a página, abra http://localhost/go/testes.html, nunca como `file:///`. Etapa que mexe nas regras, no motor ou na IA roda também os testes pesados: `powershell -File ferramentas/rodar-testes.ps1 -Pesado` (alguns minutos; mostra a velocidade do motor).
- **Passo 2 (tela):** o jogo fica em http://localhost/go/ (e as páginas regras.html e mestre.html). A prova visual é a skill global `verificar-site` (roteiro em `docs/verificar-site.md`, larguras 375 e 1280), em TODA etapa: etapa sem mudança na tela faz só o roteiro básico.
- **Passo 5 (juiz):** se a etapa mexeu com textos, dicas ou falas do Mestre, chame também o `revisor-do-mestre`; se mexeu com a lógica das regras, o `auditor-de-regras` (`.claude/agents/`). O olhar de desempenho do juiz entra em mudanças no motor e na IA.
- **Passo 7 (documentos), antes do commit:**
  1. **Cache:** todos os `?v=` do index.html, regras.html, testes.html e mestre.html com o mesmo valor (o hook `trocar-versao` faz isso; só corrija se estiverem diferentes).
  2. **Plano:** em `docs/plano.md`, marque a etapa com `[x]` e resuma em uma linha o que ela entregou; marque as regras do Go que ficaram prontas, só se tiverem teste verde.
  3. **Regras do jogo:** se alguma regra mudou, atualize a página `regras.html` e o resumo rápido (`#painelResumo` no index.html).
  4. **README:** se a tela mudou bastante, refaça também os prints.
- **Passo 8 (trava da prova visual), antes do commit:** `powershell -NoProfile -ExecutionPolicy Bypass -File "C:/Users/Thai/.claude/skills/verificar-site/scripts/conferir-prints.ps1" -Etapa <n> -Larguras 375,1280`. Código 1 = sem os prints da etapa, **sem commit**: rode a skill `verificar-site` (se o Chrome não conectar, a etapa fica "a conferir" e o commit espera o ok do usuário).
- **Passo 9 (commit):** mensagem do tipo "Etapa 17: ..." dizendo o que o jogador ganhou.
- **Passo 10 (push):** a branch de trabalho é a `versao-2`. Com o ok do usuário, `git push -u origin versao-2` é uma cópia no GitHub (o repositório é público) e não muda o site. A `main` e o GitHub Pages só quando ele pedir.
