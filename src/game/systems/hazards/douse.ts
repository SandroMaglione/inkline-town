import { Command } from "@typeonce/ritmo"
import { ruinDraft } from "../../world/archetypes.ts"
import { Burning, Fires, Game, House, Rescue, Route, Ruin, Tile } from "../../schema.ts"
import { byId } from "../shared.ts"

const BurningRead = Game.Query({ selection: { tile: Game.Query.read(Tile), burning: Game.Query.read(Burning), house: Game.Query.optional(House) } })

/**
 * A firefighter at the blaze puts it out: the house is lost, but the fire
 * goes no further. Then the firefighter walks back to the watch.
 */
export const Douse = Game.System(
  "Town/Douse",
  {
    queries: { crews: Game.Query({ selection: { route: Game.Query.write(Route), rescue: Game.Query.write(Rescue) } }), burning: BurningRead },
    resources: { fires: Game.System.writeResource(Fires) },
    commands: Command.allow(Command.spawns(Ruin), Command.despawns(Rescue, Burning))
  },
  ({ queries, resources, commands }) => {
    // In the order they were sent: a fire's tally is told in that order.
    for (const { batch, i } of byId(queries.crews.each())) {
      const entity = batch.entities[i]!
      const route = batch.route[i]!
      const rescue = batch.rescue[i]!
      const arrived = route.index >= route.cells.length - 1
      if (!arrived) continue
      if (rescue.back) {
        commands.despawn(entity)
        continue
      }
      const target = queries.burning.get(rescue.target)
      if (target.ok) {
        const b = queries.burning.read(target.value, "burning")
        commands.despawn(target.value)
        commands.spawn(ruinDraft(queries.burning.read(target.value, "tile"), "burnt"))
        const house = queries.burning.read(target.value, "house") !== undefined
        resources.fires.update((f) => ({
          ...f,
          fires: f.fires.map((x) => (x.id === b.fire ? { ...x, homes: x.homes + (house ? 1 : 0), buildings: x.buildings + (house ? 0 : 1) } : x))
        }))
      }
      batch.route[i] = { cells: [...route.cells].reverse(), index: 0, step: 0 }
      batch.rescue[i] = { ...rescue, back: true }
    }
  }
)
