# Automações do Claude Code (`.claude/` e `ferramentas/`)

Do projeto:
- Script `ferramentas/trocar-versao.ps1` (roda à mão, não é hook): troca o `?v=` dos 4 HTML e refaz o import map com todos os módulos de `js/`. Roda uma vez por etapa no `/fechar-etapa` (passo 2, antes da prova visual), ou quando o usuário quiser testar no meio da etapa. Até a etapa 17 era hook a cada edição (~35 versões numa sessão). Os testes automáticos não dependem dele: o Chrome headless usa perfil novo a cada rodada.
- Subagentes: `revisor-do-mestre` (textos, mandarim do Mestre, linguagem para iniciantes) e `auditor-de-regras` (lógica contra as regras chinesas e casos sem teste). Só leem; não editam.

Da configuração global (`~/.claude/`), que o Go usa pelas convenções:
- Hook `Stop` global: se há mudança não commitada em código (`js/`, `css/`, `testes/`, `ferramentas/`, ou `.js`, `.mjs`, `.cjs`, `.ts`, `.css`, `.html`, `.php`, `.json`, `.webmanifest` e `.ps1` em qualquer pasta, menos `docs/` e `.claude/`; fora dessas pastas, imagem e `.md` não contam), roda `ferramentas/checar-tipos.ps1` e `ferramentas/rodar-testes.ps1` (o `testes.html` no Chrome headless pelo WAMP); pula se o último teste verde já é do código de agora. Se algo falhar, devolve os erros antes de encerrar a resposta, no máximo 2 vezes seguidas por etapa; depois só avisa. Código 2 dos scripts (sem VS Code, sem Chrome ou WAMP desligado) só avisa.
- Skill `/fechar-etapa` (global; só o usuário chama): testes, testador se o plano mandou, juiz com o diff da etapa, correções, documentos, commit, `/security-review` e push da `versao-2` sem pedir ok (a `main` só com pedido). Os passos próprios do Go ficam em `docs/fechar-etapa.md`.
- Subagentes `juiz` e `testador`.
- Skill `verificar-site` (global): prova visual da etapa no navegador embutido do Code (Claude Browser; o Claude in Chrome só quando a etapa precisa do login no Chrome), em 375 e 1280 px, com prints em `prints/etapa-<n>/` (fora do Git); o roteiro do Go fica em `docs/verificar-site.md` e a trava "sem prints nem PULADA.txt, sem commit" em `docs/fechar-etapa.md` (a prova só roda em etapa que mexe na tela).
