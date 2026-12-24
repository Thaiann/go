# Regras de código

Parte das regras de trabalho do projeto (o índice fica no `CLAUDE.md`). Leia antes de escrever ou mudar qualquer `.js`, `.css` ou `.html`.

- Só HTML, CSS e JavaScript puro, sem frameworks, sem npm e sem etapa de build. 100% gratuito e sem nada de terceiros: nada de engines, bibliotecas, CDNs, fontes ou imagens externas; só o que o navegador oferece e o que for escrito aqui. Única exceção: as 3 fontes OFL embutidas em `css/fontes.css`, que ficam (decisão de 2026-12-23).
- Módulos ES (`<script type="module">`, `import`/`export`). Cada página tem um import map com todos os módulos de `js/` e o `?v=` de cada um (o navegador do WAMP não recebe Cache-Control).
- JSDoc completo e `// @ts-check` em todo arquivo .js; a checagem de tipos (`powershell -File ferramentas/checar-tipos.ps1`, TypeScript que vem no VS Code) precisa passar sem erros.
- Use o JavaScript e as APIs mais atuais, robustos e de melhor desempenho (ternário `?:`, `const`/`let`, arrow functions, desestruturação, `?.`, `async/await`, classes com campos privados, Workers, OffscreenCanvas etc.). Não simplifique pensando em quem está aprendendo a linguagem: o objetivo é aprender a usar o Claude Code. (Os textos e telas do jogo continuam pensados para iniciantes no Go.)
- Prioridades: 60 fps sem travar a tela, acessibilidade (teclado, leitor de tela, contraste), respeitar "reduzir movimento", código robusto e testado.
- Comentários em português explicando cada parte.
- Lógica das regras (`js/regras.js`) separada do desenho na tela (`js/tela.js`). Não altere as regras já testadas sem necessidade.
- Toda regra nova ganha teste em `testes/*.js` (o `testes.html` só os carrega).
- Ao mudar qualquer .js ou .css, o `?v=` de todos os `<script>`, `<link>` e do import map do index.html, regras.html, testes.html e mestre.html precisa de um valor novo (data + letras, ex.: `20261217c`; depois do `z` vem `za`). Não troque a cada edição: o `ferramentas/trocar-versao.ps1` faz isso uma vez por etapa, no `/fechar-etapa` (passo 2 de `docs/fechar-etapa.md`), ou quando o usuário pedir para testar no meio da etapa.
