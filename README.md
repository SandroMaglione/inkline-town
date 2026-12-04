# Inkline Town

## CIVILIZAÇÃO V6 no GitHub Pages

A versão web deste fork usa o Inkline Town original e acrescenta o painel da V6.
O prefeito autônomo é opcional, e relatórios e checkpoints são baixados pelo navegador.
A edição do Pages não usa o servidor Node de relatórios nem cria links de cidades compartilhadas.
A página usa o renderizador 3D original do jogo. Se ele não estiver disponível em
uma aba incorporada, abra o endereço diretamente em um navegador com WebGL2 ou WebGPU.

- Para publicar: em **Settings → Pages → Build and deployment → Source**, selecione **GitHub Actions** uma vez.
- O fluxo **Publicar CIVILIZAÇÃO V6** testa, compila e publica a cada push na `main`.
- Prévia local: `pnpm install --frozen-lockfile`,
  `pnpm exec vite build --mode pages --base=/civ-inkline-town/` e
  `pnpm exec vite preview --base=/civ-inkline-town/`. Abra `/civ-inkline-town/`.


## CIV Genesis V7

O laboratório experimental gera e valida políticas de entrega por evolução estrutural.
Use `pnpm genesis discover` ou abra `/genesis.html` com o Vite ativo.
Veja a [especificação da V7](docs/civ-genesis-v7.md) para reproduzir os experimentos e comparar uma política validada no motor do jogo.

**A town-builder drawn in ink, played a term at a time.** You are the mayor
for a term of 45, 60, or 90 minutes, and then another, for as long as the town
stands. Lay the roads, house the settlers, build the chains that feed and
clothe them, and raise a hamlet to a village, a town, and a city of
burghers. Or watch it go bankrupt, revolt, or empty out.

<p align="center"><a href="https://inkline.typeonce.games"><b>▶ Play Inkline Town in your browser</b></a> · free, nothing to install, saves stay on your device<br>
<sub><a href="https://typeonce.games/inkline-town">About the game</a> · <a href="https://typeonce.games">More games by Typeonce Games</a></sub></p>

<a href="docs/media/inkline-town.mp4">
  <picture>
    <source srcset="docs/media/inkline-town.avif" type="image/avif">
    <img src="docs/screenshots/town-complete.webp" alt="Thirty seconds over a town in its sixth year: the camera turns over the whole island, dives to the clock-towered town hall, and follows carts and walkers down streets of townhouses">
  </picture>
</a>

<p align="center"><sub>Thirty seconds in a town 80 minutes old, as it plays at double speed. <a href="docs/media/inkline-town.mp4">Watch it in full quality</a>.</sub></p>

Inkline Town plays like a small Anno in a small box. Every building, cart, and
person is drawn live in thin 3D line art. Pan, zoom and rotate the island;
every map is new, and every
term ends with a verdict and the story of how you got there.

## A new charter, a new land

Each town starts with a charter. You choose the size of the land, how rich it
is in forest, stone, ore, and lakes, and how long your term runs. Every seed
makes a different island, with a wandering coast and capes reaching out.

![The charter: choosing a large, rich land and a 60-minute term, with a preview of the island](docs/screenshots/charter.webp)

<table>
  <tr>
    <td><img src="docs/screenshots/map-small-rich.webp" alt="A small, rich town 25 minutes in: rows of townhouses and a fountain around the town hall, raised in scaffolding as it becomes a guildhall"></td>
    <td><img src="docs/screenshots/map-large-rich.webp" alt="A large, rich island 80 minutes into a 90-minute term: workshops, farms and mills spread around the clock-towered town hall"></td>
  </tr>
  <tr>
    <td align="center"><sub>small land, 25 minutes in: townhouses round a fountain, the town hall in scaffolding</sub></td>
    <td align="center"><sub>large land, 80 minutes in: a village of 350 spread across the island</sub></td>
  </tr>
</table>

## Build the chains, watch them work

Lumberjacks fell trees and sawmills cut planks. Quarries and mines dig stone
and ore for the smithy's tools. Farms grow wheat for the mill and the
bakery, sheep give wool for the weaver, a carpenter turns planks into
furniture for the townhouses, and fisheries feed the first
settlers. You never move a crate yourself: carriers push their carts along
the roads, each loaded with what it carries, and markets send walkers
through the streets with baskets of fish, bread, and cloth.

![A close look at the town hall: its clock tower and banners, carts of goods on the paved streets, residents out walking, a fire watch and a market behind](docs/screenshots/street.webp)

Settlers need food. Give them bread, cloth, and a chapel's faith, and their
cottages grow into two-story citizens' homes that hold and pay twice as
much. Then they come out in long coats and top hats, each household dressed
in the colour of its roof.

## A town that looks and works like a real one

Every street has a desirability. A smithy or a quarry drags it down for
several cells around; parks you lay out yourself (lawns, flower beds,
walks in from the street, lamps, a fountain, a statue), a chapel, and paved streets
lift it. Citizens will only live on a decent street, and the
finest streets, with every service calling and furniture in the parlour,
grow three-storey townhouses.
Settlers do the rough work and citizens the skilled, and nobody walks more
than fifteen road cells to a job, so the far-off mine needs its own
workers' cottages. Zone the town well and it sorts itself into a fine
centre, an industrial edge, and cottages by the mill.

Then keep it standing. A fire watch, a healer, and a watch house send
walkers to keep down the risk of fire, sickness, and theft; a sign goes up
over a home long before disaster, and a fire watch's firefighters race to
any blaze. Fish and bread rot unless a granary keeps them, tools wear out,
and a builder's yard has to mend what runs down. Each year's winter is
mild, normal, or hard, and the almanac tells you which a year ahead. Map
views show desirability, workers, fire, health, order, and condition across
the town.

## Govern under pressure

The bigger the town, the harder it pulls. Winters stop the fields and thin
the catch. Running the town costs more for every home. Traders pay less the
more you sell. The crown asks for goods on a deadline, and it remembers when
you don't deliver. Approval decides how many people each home holds.

You hold the levers: taxes for settlers and citizens, what to sell or buy and
how much to keep, which buildings to pause, and when to answer the crown.

<table>
  <tr>
    <td><img src="docs/screenshots/ui-town-panel.webp" alt="The town panel: the goals of the next rank, approval and what drives it, the treasury and what is left on the table, and tax rates"></td>
    <td><img src="docs/screenshots/ui-build-menu.webp" alt="The build menu: each building pictured by its own model, with its cost, workers, desirability, and upkeep"></td>
  </tr>
  <tr>
    <td align="center"><sub>the town panel: goals, approval, treasury, taxes, trade</sub></td>
    <td align="center"><sub>the build menu, unlocking as the town grows</sub></td>
  </tr>
</table>

![A mill selected: working with two of two workers, grinding wheat into flour, run down to 5% so it works at half pace until a builder mends it](docs/screenshots/ui-building.webp)

## Every term ends, the town goes on

A town is founded as a hamlet. Hold every goal of the next rank for two
minutes (enough people and coins, a share of them citizens, a town that
approves of you) and it rises to a **village**, then a **town**, then a
**city**, whose finest streets must hold burghers in townhouses. Each rank
brings a reward from the crown and opens upgrades made where buildings
stand: the town hall becomes a guildhall and then a city hall, the market
a market hall, the bakery an ovenworks, the quarry a masonry, and more,
with scaffolding rising while carriers bring their materials. Nothing ends
when a rank is reached.

Three minutes in debt, two minutes of uproar, a town that empties out, or
three of the crown's requests ignored, and the term is **lost**. Otherwise
time runs out and the term is judged: flourishing, holding on, or declining.
Stand for the **next term** to carry on the same town, or retire and found a
new one. The open stone and ore run out, but the worked faces they leave keep
giving a little, so a long reign never runs dry (or clear them to build).

The reckoning shows how the term went: residents, coins, and approval
across it, with the winters shaded, and the chronicle of everything that
happened.

<p align="center"><img src="docs/screenshots/reckoning.webp" width="640" alt="The reckoning of a 90-minute term: a village of 227 residents and 19096 coins, declining at the end, with a chart of the term and its chronicle"></p>

## Drawn in ink

There are no sprites or image files: every picture in the game is drawn in
code with two weights of line on a pale ground. Each building wears the
colour of what it makes and keeps its work in its yard: a log pile, a silo,
a pen of sheep, a striped market stall. Trees, rocks, water, and roads are
different on every cell.

![All 24 building kinds, including the carpenter, plus the market hall and church](docs/screenshots/sheet-buildings.webp)

As the town rises, its buildings rise with it. The town hall becomes a
guildhall with a clock tower and banners, then a city hall with a dome and
columns. Scaffolding goes up around every upgrade, with its bays and ladders
filling as the carts bring the materials.

![Town hall, guildhall and city hall at one camera scale](docs/screenshots/sheet-civic.webp)

![Reusable scaffolding on civic buildings, a carpenter, warehouse, quarry and farm](docs/screenshots/sheet-works.webp)

![Carpenter, civic and workplace upgrades, scaffolding progress and furniture cargo](docs/screenshots/sheet-upgrades.webp)

## Play

**[Play Inkline Town at inkline.typeonce.games](https://inkline.typeonce.games).**
It runs in the browser, on a computer or a phone. Saves stay in your browser,
and the town autosaves every two minutes of play. Share a picture of your
town, or a link that opens it running for anyone, who can then play on from
where you left it.

New to the game? [How to play](docs/how-to-play.md) covers the controls, the
rules of a term, and how the town works underneath. To run it yourself:

```sh
pnpm install
pnpm dev
```

## License

Apache 2.0 ([LICENSE](LICENSE)). Keep the [NOTICE](NOTICE) crediting Sandro Maglione at [typeonce.games](https://typeonce.games); the Typeonce name and logo are not covered.

---

[How to play](docs/how-to-play.md) · [Developing](DEVELOPMENT.md) · [The design behind the term](docs/mayor-plan.md)
