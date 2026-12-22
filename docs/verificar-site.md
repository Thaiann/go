# Roteiro da prova visual do Go

O que a skill global `verificar-site` faz no Go em cada etapa que mexe no que aparece na tela, no navegador embutido do Code (o índice fica no `CLAUDE.md`; etapa só de motor, regras, IA ou testes grava `prints/etapa-<n>/PULADA.txt` com o motivo, e também a etapa em que o usuário dispensou a prova ao aprovar o plano). Larguras: 375 px (celular) e 1280 px (computador). Prints em `prints/etapa-<n>/` (fora do Git).

Roteiro básico, nas duas larguras (prova que nada quebrou em volta do que a etapa mudou):

1. Abrir http://localhost/go/. Se aparecer a abertura (pergaminho "Clique ou toque para começar"), clicar nela. Se houver partida salva, pode usar "Continuar a partida salva" no lugar dos passos 2 e 3 (anote no LEIAME). Print `<largura>-01-inicio`.
2. Clicar em "9x9". Na tela "Quem vai jogar?", digitar um nome para cada jogador se estiver vazio e clicar em "Começar".
3. Jogar 3 pedras com o mouse em pontos vazios (ex.: 3-3, 7-7 e 3-7 a partir do canto de cima à esquerda). O centro de uma casa: o canvas `#tabuleiro` tem margem de ~14% de cada lado e as 9 linhas dividem o resto em 8 partes. No celular (375 px) a casa tem mais de 30 px, então um toque joga direto. Conferir que a vez troca a cada pedra. Print `<largura>-02-partida`.
4. Clicar em "Dica" e conferir que o Mestre aparece. Print `<largura>-03-dica`.
5. Console sem erros.

Depois do roteiro, clicar no que a etapa mudou (do pedido da etapa) e tirar os prints disso (`<largura>-04-...`, `<largura>-05-...`).

Não clicar em "Exportar .sgf" nem em escolher arquivo (baixam ou abrem arquivo). Nunca abrir como `file:///`.
