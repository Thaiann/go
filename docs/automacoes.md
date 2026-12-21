# Automações do Claude Code (`.claude/`)

Do projeto:
- Hook `PostToolUse` (`hooks/trocar-versao.ps1`): ao editar um arquivo de `js/` ou `css/`, troca o `?v=` dos 4 HTML e refaz o import map com todos os módulos de `js/`.
- Subagentes: `revisor-do-mestre` (textos, mandarim do Mestre, linguagem para iniciantes) e `auditor-de-regras` (lógica contra as regras chinesas e casos sem teste). Só leem; não editam.

Da configuração global (`~/.claude/`), que o Go usa pelas convenções:
- Hook `Stop` global: se há mudança não commitada em `js/`, `css/`, `testes/`, `ferramentas/` ou `*.html`, roda `ferramentas/checar-tipos.ps1` e `ferramentas/rodar-testes.ps1` (o `testes.html` no Chrome headless pelo WAMP). Se algo falhar, devolve os erros antes de encerrar a resposta, no máximo 2 vezes seguidas por etapa; depois só avisa. Código 2 dos scripts (sem VS Code, sem Chrome ou WAMP desligado) só avisa.
- Skill `/fechar-etapa` (global; só o usuário chama): testes, testador se o plano mandou, juiz com o diff da etapa, correções, documentos, commit e push só com ok. Os passos próprios do Go ficam em `docs/fechar-etapa.md`.
- Subagentes `juiz` e `testador`.
- Skill `verificar-site` (global): prova visual da etapa no Chrome (Claude in Chrome), em 375 e 1280 px, com prints em `prints/etapa-<n>/` (fora do Git); o roteiro do Go fica em `docs/verificar-site.md` e a trava "sem prints, sem commit" em `docs/fechar-etapa.md`.
