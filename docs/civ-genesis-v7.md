# CIV Genesis V7

A V7 gera programas que escolhem destinos de entrega. Uma população evolui em um laboratório logístico determinístico. O laboratório testa a vencedora em cenários reservados e permite que uma política aprovada seja avaliada em uma cópia de uma cidade Inkline.

## Executar

Use Node.js 24 e o pnpm fixado em `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm genesis discover --seed 42 --generations 12 --out descoberta.json
pnpm genesis validate --discovery descoberta.json
pnpm genesis discover --seed 19 --inherit descoberta.json --out descendentes.json
pnpm genesis trial --discovery descoberta.json --save cidade.json --seconds 20 --out ensaio.json
node --test test/genesis.test.ts
```

O comando `trial` recebe um save exportado pelo Inkline. Para gerar um save com o bot do jogo, use `pnpm balance --seeds 1 --from 3 --size large --land rich --term 45 --snapshot 20`. O script grava o save em `snapshots/`. Arquivos de saída dos comandos Genesis devem ter nomes ainda livres.

A página `/genesis.html` roda a pesquisa em um Web Worker, mostra a comparação por cenário e permite explorar e baixar o registro das invenções. No GitHub Pages, a rota é `/civ-inkline-town/genesis.html`. O JSON baixado pode ser usado no CLI.

## Linguagem e execução

Cada programa é uma árvore JSON. As folhas são variáveis ou constantes da lista `[-1, -0.5, 0, 0.5, 1, 2]`. Os nós internos têm dois operandos e aceitam soma, subtração, multiplicação, divisão protegida, mínimo e máximo. O interpretador valida até 31 nós e cinco níveis, limita as entradas a `[0, 1]` e os resultados intermediários a `[-16, 16]`. A divisão retorna zero se o módulo do denominador for menor que 0,01. A linguagem só opera sobre quatro números.

| Variável | Entrada do programa |
| --- | --- |
| Demanda | Volume pendente dividido pelo volume pendente mais 4 |
| Escassez | Fração livre da prateleira, descontando cargas a caminho |
| Urgência | Quadrado da escassez |
| Distância | `(d + 1) / (d + 17)` para uma distância de estrada `d` |

Uma pontuação maior tem preferência. Empates seguem a regra original. Obras mantêm prioridade e distância como critério entre obras. O motor continua determinando estoque, carga, alcance, rotas, capacidade dos destinos e o envio físico do carregador.

## Evolução e memória

A semente de 32 bits controla o gerador determinístico de programas e a escolha de ancestrais. A pesquisa começa com 24 árvores distintas. Em cada geração, os oito melhores indivíduos acumulados servem de pais para 24 tentativas de descendência. Uma em cada três tentativas cruza subárvores de dois pais. As demais substituem uma subárvore por material recém-gerado. A seleção descarta duplicatas estruturais e usa a ordem de registro para desempatar. O limite é de 100 gerações por execução.

O arquivo JSON registra a versão do protocolo, a semente, as gerações, cada árvore, o mecanismo de origem, os pais e a pontuação de treino. O CLI permite herdar até oito vencedoras de arquivos anteriores. Cada importação registra o SHA-256 do arquivo de origem e a árvore importada, inclusive quando várias origens contêm a mesma árvore. Preserve esses arquivos para percorrer a genealogia entre campanhas.

A unidade de orçamento é uma tentativa de descendência. Cada árvore distinta custa 12 simulações de treino. A vencedora custa mais 24 simulações pareadas na validação. Esse orçamento computacional é independente da economia simulada das cidades.

## Protocolo experimental

Cada rodada de laboratório modela entrada de alimento, demanda por mercado, estoque, deterioração, capacidade, carregadores, ida e volta. Uma campanha usa 12 cenários de treino e reserva 24 outros para a medição confirmatória. Os dois conjuntos têm fluxos de sementes distintos e três perfis que variam distância, demanda, disponibilidade de carregadores e vida útil do alimento.

Cada cenário roda por 120 rodadas. A pontuação é `8 × refeições servidas − unidades perdidas − distância de ida e volta comprometida`. O relatório também registra demanda não atendida, estoque remanescente e estoque em trânsito. A política original e a candidata recebem as mesmas condições iniciais e a mesma sequência de oferta e demanda.

A seleção vê somente as pontuações de treino. Depois de escolher a vencedora, o protocolo exige ganho de pontuação total, aumento total de refeições e ganho de pontuação igual ou superior a zero em cada perfil reservado. Uma política reprovada fica no registro para inspeção. O comando `validate` recalcula o resultado a partir da árvore e ignora alegações de aprovação gravadas no arquivo. O conjunto reservado é reproduzível e fica público. Experimentos sucessivos que escolham sementes ou campeãs com base nesses resultados exigem um novo conjunto para uma nova confirmação de generalização.

## Ensaio material

O comando `trial` repete a validação antes de montar duas instâncias do motor com o mesmo save, inclusive relógio e estado aleatório. Uma instância usa a política original e outra usa a política validada. Ambas avançam pelo mesmo intervalo, de 1 a 1.800 segundos inteiros. O relatório inclui o hash do save, o hash do registro, a árvore aplicada, as medidas iniciais e finais e os dois estados finais. Os despachos, o estoque, a carga em trânsito, a despensa, os habitantes e o tesouro são observáveis.

A aplicação da política é opt-in por execução do motor e a regra original continua sendo a padrão da cidade jogável. O identificador do protocolo permite reproduzir o ensaio com o arquivo de descoberta e o save de origem. O formato de save do jogo é compartilhado pela V6 e V7.

Os resultados do laboratório medem o modelo de distribuição descrito acima. O ensaio material mede uma cidade em um intervalo concreto. Uma vantagem no laboratório é uma hipótese para o motor completo. O resultado de uma única cidade também tem alcance local. Economia de pesquisa entre empresas, licenciamento, evolução de processos produtivos e avaliação em benchmarks externos fazem parte do roadmap posterior.
