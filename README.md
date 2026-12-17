# Jogo de Go

Jogo de Go para duas pessoas no mesmo computador, direto no navegador. Segue as regras oficiais chinesas, sem simplificações, e foi pensado para iniciantes.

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
- Sons curtos estilo 8 bits, gerados por código (sem arquivos de áudio): início da partida, pedra colocada, captura, jogada proibida, passe, fim de jogo e resultado. Botão para desligar o som, e a escolha fica salva. Na revisão de lances, cada lance toca o seu som.

## Como rodar

Não precisa instalar nada: é só HTML, CSS e JavaScript puro.

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (duplo clique).

Também funciona servido por qualquer servidor local, por exemplo em `http://localhost/go/`.

Os testes automáticos das regras ficam em `testes.html`: abra no navegador e veja todos em verde.

## Fontes

As fontes pixel [Press Start 2P](https://github.com/google/fonts/tree/main/ofl/pressstart2p) e [VT323](https://github.com/google/fonts/tree/main/ofl/vt323) têm licença livre (SIL Open Font License). Os arquivos e as licenças estão na pasta `fontes/`.

## Em desenvolvimento

Ainda vêm por aí: um mestre que ensina as regras com lições guiadas e personagens para cada jogador.
