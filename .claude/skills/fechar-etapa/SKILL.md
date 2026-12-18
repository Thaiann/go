---
name: fechar-etapa
description: Fecha uma etapa do jogo de Go - confere os testes, marca o plano no CLAUDE.md, atualiza PROGRESSO.md e README.md, faz o commit em português e envia para o GitHub.
argument-hint: "[nome ou número da etapa]"
disable-model-invocation: true
---

# Fechar a etapa $ARGUMENTS

Siga os passos em ordem. Se algum falhar, pare e explique o que aconteceu, sem pular para o commit.

1. **Testes:** abra http://localhost/go/testes.html no navegador do app (nunca como `file:///`) e confira o resumo "N passaram, 0 falharam". Se houver regra nova sem teste, escreva o teste antes de seguir. (O hook `Stop` também roda os testes, mas aqui a conferência é explícita.)
2. **Cache:** confira que todos os `?v=` do index.html, regras.html, testes.html e mestre.html têm o mesmo valor. O hook `trocar-versao` faz isso sozinho; só corrija se estiverem diferentes.
3. **Plano:** no CLAUDE.md, marque a etapa com `[x]` e resuma em uma linha o que ela entregou. Marque também as regras do Go que ficaram prontas, só se tiverem teste verde.
4. **Regras do jogo:** se alguma regra mudou, atualize a página `regras.html` e o resumo rápido (`#painelResumo` no index.html).
5. **PROGRESSO.md:** registre o feito, as decisões (com o porquê), as pendências e os próximos passos. Resuma etapas antigas em vez de acumular detalhes. Ele nunca vai para o Git.
6. **README.md:** se a etapa tem algo visível, atualize as funcionalidades (e os prints, se a tela mudou bastante).
7. **Commit:** `git status` e `git diff` para conferir; depois um commit só, com mensagem em português que diga o que o jogador ganhou (ex.: "Etapa 16: ..."). Nunca inclua o PROGRESSO.md.
8. **Envio:** `git push`. O GitHub Pages republica o site em cerca de 1 minuto.
9. **Resumo:** conte o que mudou e como conferir, termine com "✅ Etapa concluída e progresso salvo. Pode digitar /clear para começar a próxima com a sessão limpa." e espere o teste do usuário antes da próxima etapa.
