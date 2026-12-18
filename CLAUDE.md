# Jogo de Go

Jogo de Go para jogar no navegador, duas pessoas no mesmo computador ou celular, ou contra o computador (versão 2).

O jogo roda por um servidor: local (WAMP) em http://localhost/go/, o site no GitHub Pages ou o app instalado (PWA). Desde a versão 2 não abre mais com duplo clique no index.html (módulos ES, Workers e Service Worker exigem servidor).
O andamento detalhado fica no PROGRESSO.md (só local, fora do Git).

## Índice: leia o arquivo do assunto antes de trabalhar nele

As regras desses arquivos valem tanto quanto as daqui; só ficam separadas para não carregar tudo sempre. Lembrete do mais crítico (o texto completo está nos arquivos): só JS puro, sem npm, build nem nada de terceiros; JSDoc + `@ts-check` com a checagem de tipos passando; toda regra nova com teste; não mexer nas regras já testadas sem necessidade.

- `docs/regras-de-codigo.md`: **antes de escrever ou mudar `.js`, `.css` ou `.html`** (só JS puro e sem terceiros, módulos ES e import map, JSDoc + `@ts-check`, JS mais atual, prioridades, comentários, regras.js separado de tela.js, teste para toda regra nova, `?v=`).
- `docs/textos-e-mestre.md`: **antes de mexer em texto, tela, dica, lição ou fala** (público iniciante, regra chinesa sem simplificar, mandarim do Mestre, atualizar regras.html e o resumo quando uma regra mudar).
- `docs/plano.md`: plano das etapas (v1 e v2) e a lista das regras do Go; é onde se marca a etapa feita.
- `docs/automacoes.md`: hooks, skill `/fechar-etapa` e subagentes do `.claude/`.

## Regras de trabalho (sempre valem)

- Ao fim de cada etapa: rodar os testes e a checagem de tipos, me resumir o que mudou e como testar, marcar a etapa como feita no plano (`docs/plano.md`) e fazer commit com mensagem em português.
- Uma etapa por vez. Ao terminar uma etapa, pare e espere eu testar antes de seguir.
- Seja proativo: melhoria segura, gratuita e reversível, aplique; melhoria que muda a cara ou o jeito de jogar, explique em linguagem simples, recomende e espere meu ok; técnica mais avançada que eu não pedi, sugira e explique o ganho.
- No navegador do app, abra o jogo e os testes sempre pelo WAMP (http://localhost/go/ e http://localhost/go/testes.html), nunca como arquivo (file:///).
- Versão 2: trabalhar só na branch `versao-2`, sem `git push` e sem mexer na `main` até eu pedir (a v1 está na etiqueta `v1.0`). Não mude a visibilidade do repositório nem as configurações do GitHub Pages sem eu pedir.
- A cada etapa com algo visível, atualize o README.md (vitrine pública do projeto).
