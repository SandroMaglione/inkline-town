import { every } from "../../content/index.ts"
import { appealGrid, buildingSource, homeSource, landSource, parkSources, type AppealSource } from "../../world/appeal.ts"
import { Appeal, Building, Condition, Game, Rules, House, Park, Paused, Paved, Rising, Road, Ruin, Site, Tile, Time, Tree, Upgraded, Water } from "../../schema.ts"
import { byId } from "../shared.ts"

/** Reckons every cell's desirability, every `appeal.every` steps (and at once when there is none yet). */
export const Appraise = Game.System(
  "Town/Appraise",
  {
    queries: {
      buildings: Game.Query({ selection: { tile: Game.Query.read(Tile), building: Game.Query.read(Building), upgraded: Game.Query.optional(Upgraded) }, without: [Site, Rising] }),
      trees: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Tree] }),
      water: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Water] }),
      paved: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Road, Paved] }),
      parks: Game.Query({ selection: { tile: Game.Query.read(Tile), park: Game.Query.read(Park) } }),
      roads: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Road] }),
      ruins: Game.Query({ selection: { tile: Game.Query.read(Tile) }, with: [Ruin] }),
      homes: Game.Query({ selection: { tile: Game.Query.read(Tile), condition: Game.Query.read(Condition), house: Game.Query.read(House), closed: Game.Query.optional(Paused) }, without: [Site, Rising] })
    },
    resources: { time: Game.System.readResource(Time), appeal: Game.System.writeResource(Appeal) },
    services: { rules: Game.System.service(Rules) }
  },
  ({ queries, resources, services }) => {
    const rules = services.rules
    const { appeal, condition: wear } = rules

    if (!every(resources.time.get(), appeal.every) && resources.appeal.get().cells.length > 0) return
    const sources: Array<AppealSource> = []
    // Each kind of source in the order it was placed, as the desirability is summed in that order.
    for (const { batch, i } of byId(queries.buildings.each())) {
      const s = buildingSource(batch.building[i]!.kind, batch.tile[i]!, rules, batch.upgraded?.[i]!.level ?? 0)
      if (s) sources.push(s)
    }
    for (const { batch, i } of byId(queries.trees.each())) sources.push(landSource("forest", batch.tile[i]!, rules))
    for (const { batch, i } of byId(queries.water.each())) sources.push(landSource("water", batch.tile[i]!, rules))
    for (const { batch, i } of byId(queries.paved.each())) sources.push(landSource("paved", batch.tile[i]!, rules))
    const roads = new Set<string>()
    for (const { count, tile } of queries.roads.each()) for (let i = 0; i < count; i++) roads.add(`${tile[i]!.x},${tile[i]!.y}`)
    sources.push(...parkSources(byId(queries.parks.each()).map(({ batch, i }) => ({ ...batch.tile[i]!, ...batch.park[i]! })), (x, y) => roads.has(`${x},${y}`), rules))
    for (const { batch, i } of byId(queries.ruins.each())) sources.push(landSource("ruin", batch.tile[i]!, rules))
    for (const { batch, i } of byId(queries.homes.each())) {
      if (batch.condition[i]!.value < wear.worn) sources.push(landSource("worn", batch.tile[i]!, rules))
      const fine = batch.closed ? null : homeSource(batch.house[i]!.tier, batch.tile[i]!, rules)
      if (fine) sources.push(fine)
    }
    resources.appeal.set({ cells: appealGrid(sources, rules) })
  }
)
