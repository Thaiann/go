# Jogo de Go

Jogo de Go para jogar no navegador, duas pessoas no mesmo computador ou celular, ou contra o computador (versão 2).

O jogo roda por um servidor: local (WAMP) em http://localhost/go/, o site no GitHub Pages ou o app instalado (PWA). Desde a versão 2 não abre mais com duplo clique no index.html (módulos ES, Workers e Service Worker exigem servidor).
O andamento detalhado fica no PROGRESSO.md (só local, fora do Git).

- Prova visual (skill verificar-site): URL http://localhost/go/ · larguras 375 e 1280 · roteiro em docs/verificar-site.md

## Índice: leia o arquivo do assunto antes de trabalhar nele

As regras desses arquivos valem tanto quanto as daqui; só ficam separadas para não carregar tudo sempre. Lembrete do mais crítico (o texto completo está nos arquivos): só JS puro, sem npm, build nem nada de terceiros; JSDoc + `@ts-check` com a checagem de tipos passando; toda regra nova com teste; não mexer nas regras já testadas sem necessidade.

- `docs/regras-de-codigo.md`: **antes de escrever ou mudar `.js`, `.css` ou `.html`** (só JS puro e sem terceiros, módulos ES e import map, JSDoc + `@ts-check`, JS mais atual, prioridades, comentários, regras.js separado de tela.js, teste para toda regra nova, `?v=`).
- `docs/textos-e-mestre.md`: **antes de mexer em texto, tela, dica, lição ou fala** (público iniciante, regra chinesa sem simplificar, mandarim do Mestre, atualizar regras.html e o resumo quando uma regra mudar).
- `docs/arquitetura.md`: **antes de procurar onde algo mora no código ou de criar/mover um arquivo** (o que cada arquivo faz).
- `docs/decisoes.md`: **antes de mudar algo já decidido** (decisões do jogo, do visual e da v2, com o porquê; decisão nova entra lá).
- `docs/plano.md`: plano das etapas (v1 e v2) e a lista das regras do Go; é onde se marca a etapa feita.
- `docs/historico.md`: **só para tirar uma dúvida sobre etapa fechada**; não ler no começo da etapa (o detalhe de cada etapa feita).
- `docs/automacoes.md`: subagentes do `.claude/`, script da versão do cache, e o que vem da configuração global.
- `docs/verificar-site.md`: roteiro da prova visual (o que a skill global `verificar-site` faz no Go em etapa que mexe na tela).
- `docs/fechar-etapa.md`: passos do Go que a skill global `/fechar-etapa` acrescenta (cache `?v=`, plano, regras.html, push da `versao-2`).

## Regras de trabalho (sempre valem)

- Ao fim de cada etapa: sugira que eu digite `/fechar-etapa` (skill global; os passos do Go estão em `docs/fechar-etapa.md`): testes e checagem de tipos, juiz, plano marcado em `docs/plano.md`, resumo do que mudou e como testar, e commit com mensagem em português.
- Uma etapa por vez. Ao terminar uma etapa, pare e espere eu testar antes de seguir.
- Seja proativo: melhoria pequena, segura, gratuita e reversível, aplique (tarefa longa segue o plano curto global, com o meu ok); melhoria que muda a cara ou o jeito de jogar, explique em linguagem simples, recomende e espere meu ok; técnica mais avançada que eu não pedi, sugira e explique o ganho.
- No navegador do app, abra o jogo e os testes sempre pelo WAMP (http://localhost/go/ e http://localhost/go/testes.html), nunca como arquivo (file:///).
- Versão 2: trabalhar só na branch `versao-2` (a v1 está na etiqueta `v1.0`). No fechamento de etapa, o `/fechar-etapa` envia a `versao-2` ao GitHub como cópia (`git push -u origin versao-2`) sem pedir meu ok, depois do `/security-review`; o repositório é público. A `main` e o GitHub Pages só quando eu pedir. Não mude a visibilidade do repositório nem as configurações do GitHub Pages sem eu pedir.
- A cada etapa com algo visível, atualize o README.md (vitrine pública do projeto).
