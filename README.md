# Jogo de Go

Jogo de Go para duas pessoas no mesmo computador, direto no navegador. Segue as regras oficiais chinesas, sem simplificações, e foi pensado para iniciantes.

**Jogue agora:** https://thaiann.github.io/go/ (funciona no computador, no tablet e no celular)

## O que já dá para fazer

- Jogar em tabuleiros 9x9, 13x13 e 19x19.
- Visual pixel art estilo 8/16 bits, todo desenhado por código (sem imagens): tabuleiro de madeira, pedras com brilho, botões que afundam ao clicar.
- Destaque do ponto sob o mouse (uma pedra "fantasma" da cor de quem joga) e marca na última jogada.
- Capturas, proibição de suicídio e regra do ko aplicadas automaticamente. Quando o jogador não tem nenhuma jogada permitida, o jogo avisa que ele deve passar a vez.
- Passar a vez, desistir e desfazer jogadas.
- Contagem de pontos por área (regra chinesa) com komi de 7,5, marcando os grupos mortos por acordo entre os dois jogadores.
- Página com todas as regras explicadas, com diagramas, e um resumo rápido durante a partida.
- A partida é salva sozinha no navegador e pode ser continuada depois.
- Exportar a partida em .sgf (formato padrão de Go) e revisar partidas lance por lance.
- O Mestre, um velhinho sábio em pixel art (desenhado e animado por código), dá as boas-vindas na tela inicial num balão de fala com o texto aparecendo letra por letra, e comenta os exemplos da página de regras com poses e expressões diferentes. A página `mestre.html` mostra todas as poses.
- Botão "Dica": o Mestre aparece num canto e mostra primeiro a região do tabuleiro e, no segundo clique, o ponto exato, explicando o porquê (capturar, salvar um grupo em atari, dar atari ou ocupar um canto vazio). Ele só afirma o que as regras provam, sem palpites de IA.
- Comentários do Mestre na revisão de lances (capturas, ko, atari, auto-atari, capturas perdidas e grupos abandonados), com o ponto marcado no tabuleiro e um botão para ligar e desligar. No fim da partida, ele dá os parabéns a quem venceu.
- Lições do Mestre: 6 lições com exercícios no tabuleiro (pedras e liberdades, capturar, suicídio proibido, ko, olhos e grupos vivos, passar e contar pontos). O Mestre explica, confere cada jogada com as regras de verdade e corrige os erros. O progresso fica salvo, e os textos das lições ficam num arquivo de dados separado (`js/licoes.js`), fácil de editar.
- Partida contra o Mestre, liberada depois das lições: o jogador joga de Preto no 9x9 e o Mestre joga de Branco, em dois níveis (aprendiz e de verdade), avisando quando vê perigo nos lances. Ele joga por prioridades que as regras provam (capturar, salvar, dar atari, ocupar cantos), sem IA de rede neural.
- Personagens dos jogadores: antes da partida, cada jogador digita o nome e escolhe um entre 4 personagens em pixel art no mesmo estilo do Mestre (jovem espadachim, monge, princesa guerreira e raposa espírito). Eles ficam ao lado do tabuleiro: o da vez fica em destaque, pensando com a mão no queixo e um balão de reticências; eles comemoram as capturas, levam susto quando perdem pedras e reagem à vitória e à derrota. A escolha fica guardada para as próximas partidas.
- Fundo animado: uma paisagem chinesa em pixel art ao anoitecer, no estilo das pinturas a tinta (lua, montanhas na névoa, lago com barquinho, pinheiro, ameixeira em flor e chorão), com pétalas caindo ao vento, névoa andando, galhos balançando e garças passando de vez em quando. Tudo desenhado por código.
- Sons curtos estilo 8 bits, gerados por código (sem arquivos de áudio): início da partida, pedra colocada, captura, jogada proibida, passe, fim de jogo e resultado. Botão "Efeitos" para desligar esses sons, e a escolha fica salva. Na revisão de lances, cada lance toca o seu som.
- Música de fundo em todas as telas: uma flauta chinesa tocando frases calmas na escala pentatônica, com notas de cítara (guzheng) e eco, inventadas na hora por código (sem arquivos de áudio, as frases nunca se repetem). Um botão com o alto-falante no canto de cima à direita liga e desliga, e a escolha fica salva.
- Tela de abertura com 围棋 (Go em chinês) em caligrafia de pincel num pergaminho que se desenrola, o título sobre a paisagem e "Clique ou toque para começar", como nos jogos antigos: esse clique libera o som no navegador, e a música começa junto.
- Funciona no celular e no tablet: com o celular em pé, o tabuleiro ocupa a largura da tela, o Mestre fica em cima do balão de fala e os personagens aparecem dois por linha. Quando as casas ficam pequenas para o dedo (como no 13x13 e no 19x19 num celular), o primeiro toque mostra a pedra fantasma e o segundo toque no mesmo ponto confirma a jogada, para o dedo não errar a casa.

## Como rodar

O jeito mais fácil é abrir https://thaiann.github.io/go/. Para rodar no seu computador, não precisa instalar nada: é só HTML, CSS e JavaScript puro.

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (duplo clique).

Também funciona servido por qualquer servidor local, por exemplo em `http://localhost/go/`, ou publicado como site estático (é assim que ele está no GitHub Pages), já que não tem nenhuma etapa de build.

Os testes automáticos das regras ficam em `testes.html` (também online: https://thaiann.github.io/go/testes.html): abra no navegador e veja todos em verde.

## Fontes

As fontes pixel [Press Start 2P](https://github.com/google/fonts/tree/main/ofl/pressstart2p) e [VT323](https://github.com/google/fonts/tree/main/ofl/vt323) e a fonte de pincel [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) (reduzida aos caracteres 围棋 do pergaminho da abertura) têm licença livre (SIL Open Font License). Os arquivos e as licenças estão na pasta `fontes/`.

## Em desenvolvimento

Ainda vem por aí: a revisão final do projeto, com imagens das telas.
