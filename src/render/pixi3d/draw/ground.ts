import { Query, System } from "@typeonce/ritmo"
import { Game, Park, Paved, Road, Tile, Water } from "../../../game/schema.ts"
import { key, type TileLike } from "../../../game/world/grid.ts"
import { ParkRead } from "../../../view/frame.ts"
import { StageService } from "../services.ts"

/** Roads, water, and parks, each redrawn as one layer whenever one is laid or anything is removed. */
export const DrawGround = Game.System(
  "Town/DrawGround",
  {
    queries: {
      roads: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Road] }),
      paved: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Road, Paved] }),
      water: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Water] }),
      parks: ParkRead,
      /** A tile laid, a road paved, or a park relaid. */
      laid: Game.Query({ selection: {}, filters: [Query.anyOf(Query.added(Tile), Query.added(Paved), Query.changed(Park))] })
    },
    despawned: { entities: System.readDespawned() },
    services: { stage: Game.System.service(StageService) }
  },
  ({ queries, despawned, services }) => {
    const dirty = services.stage.groundDirty
    if (!dirty && queries.laid.count() === 0 && despawned.entities.all().length === 0) return
    const cellsOf = (batches: ReadonlyArray<{ readonly count: number; readonly tile: { readonly [i: number]: TileLike } }>) => {
      const cells = new Set<number>()
      for (const { count, tile } of batches) for (let i = 0; i < count; i++) cells.add(key(tile[i]!.x, tile[i]!.y))
      return cells
    }
    const roads = cellsOf(queries.roads.each())
    services.stage.setGround(roads, cellsOf(queries.water.each()), cellsOf(queries.paved.each()))
    // In the order they were laid (`rows()` hands them out by set of components).
    const parks = [...Query.rows(queries.parks)].sort((l, r) => l.id - r.id)
    services.stage.setParks(new Map(parks.map(({ values }) => [key(values.tile.x, values.tile.y), { ...values.tile, ...values.park }])), roads)
  }
)
