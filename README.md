# Jogo de Go

Jogo de Go para duas pessoas no mesmo computador, direto no navegador. Segue as regras oficiais chinesas, sem simplificações, e foi pensado para iniciantes.

## O que já dá para fazer

- Jogar em tabuleiros 9x9, 13x13 e 19x19.
- Capturas, proibição de suicídio e regra do ko aplicadas automaticamente.
- Passar a vez, desistir e desfazer jogadas.
- Contagem de pontos por área (regra chinesa) com komi de 7,5, marcando os grupos mortos por acordo entre os dois jogadores.
- Página com todas as regras explicadas, com diagramas, e um resumo rápido durante a partida.
- A partida é salva sozinha no navegador e pode ser continuada depois.
- Exportar a partida em .sgf (formato padrão de Go) e revisar partidas lance por lance.

## Como rodar

Não precisa instalar nada: é só HTML, CSS e JavaScript puro.

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (duplo clique).

Também funciona servido por qualquer servidor local, por exemplo em `http://localhost/go/`.

Os testes automáticos das regras ficam em `testes.html`: abra no navegador e veja todos em verde.

## Em desenvolvimento

Ainda vêm por aí: visual em pixel art, sons, um mestre que ensina as regras com lições guiadas e personagens para cada jogador.
