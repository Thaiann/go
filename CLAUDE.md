# Jogo de Go

Jogo de Go para jogar no navegador, duas pessoas no mesmo computador.
Pasta do projeto: `C:\wamp\www\go` (abre em http://localhost/go/ ou com duplo clique no index.html).

## Regras de trabalho

- Só HTML, CSS e JavaScript puro, sem frameworks, sem npm e sem etapa de build.
- Sem módulos ES: use tags `<script>` comuns, para o jogo abrir com duplo clique no index.html.
- Comentários em português explicando cada parte.
- Lógica das regras (`js/regras.js`) separada do desenho na tela (`js/tela.js`).
- Toda regra nova ganha teste no `testes.html`.
- Ao fim de cada etapa: rodar os testes, me resumir o que mudou, marcar a etapa como feita no plano e fazer commit com mensagem em português.
- Uma etapa por vez. Ao terminar uma etapa, pare e espere eu testar antes de seguir.
- No navegador do app, abra o jogo e os testes sempre pelo WAMP (http://localhost/go/ e http://localhost/go/testes.html), nunca como arquivo (file:///): assim os .js não carregam e os testes falham à toa.
- Depois do commit de cada etapa, envie para o GitHub com `git push` (repositório privado https://github.com/Thaiann/go). Não mude a visibilidade do repositório nem ligue o GitHub Pages sem eu pedir.

## Plano

- [x] 0. Preparar o projeto (pasta, git, CLAUDE.md)
- [x] 1. Tabuleiro 9x9
- [ ] 2. Capturas
- [ ] 3. Suicídio e ko
- [ ] 4. Passar e fim de jogo
- [ ] 5. Contagem
- [ ] 6. Desfazer
- [ ] 7. 13x13 e 19x19
- [ ] 8. Salvar
- [ ] 9. Revisão
- [ ] 10. Visual pixel art
- [ ] 11. Sons
- [ ] 12. Mestre e balão de fala
- [ ] 13. Lições
- [ ] 14. Personagens
- [ ] 15. Compartilhar

## Regras do Go

Marcar [x] só quando a regra estiver pronta e com teste verde no `testes.html`.

- [x] Pedras alternando (preto começa; pedra nunca se move)
- [ ] Liberdades e grupos (vizinhos na horizontal e vertical; diagonal não conta)
- [ ] Captura (grupo sem liberdades sai do tabuleiro)
- [ ] Suicídio proibido (a menos que a jogada capture algo)
- [ ] Ko simples (não pode repetir a posição de antes da última jogada do adversário)
- [ ] Passar e fim com dois passes seguidos
- [ ] Grupos mortos marcados no fim
- [ ] Contagem chinesa (área) com komi 7,5
