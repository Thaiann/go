# Automações do Claude Code (`.claude/`)

- Hook `PostToolUse` (`hooks/trocar-versao.ps1`): ao editar um arquivo de `js/` ou `css/`, troca o `?v=` dos 4 HTML e refaz o import map com todos os módulos de `js/`.
- Hook `Stop` (`hooks/rodar-testes.ps1`): se há mudança não commitada em `js/`, `testes/`, `ferramentas/` ou no `testes.html`, roda `ferramentas/checar-tipos.ps1` e `ferramentas/rodar-testes.ps1` (o `testes.html` no Chrome headless pelo WAMP); se algo falhar, devolve os erros antes de encerrar a resposta. Com o WAMP desligado, só avisa.
- Skill `/fechar-etapa`: o ritual de fim de etapa (testes, plano, PROGRESSO, README, commit; push só quando permitido). Só o usuário chama.
- Subagentes: `revisor-do-mestre` (textos, mandarim do Mestre, linguagem para iniciantes) e `auditor-de-regras` (lógica contra as regras chinesas e casos sem teste). Só leem; não editam.
