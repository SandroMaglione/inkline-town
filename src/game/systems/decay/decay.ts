import { Command } from "@typeonce/ritmo"
import { spoilExpectation } from "../../rules/decay.ts"
import * as Random from "@typeonce/ritmo/Random"
import { ruinDraft } from "../../world/archetypes.ts"
import { foods, goodIds, stepsOf } from "../../content/index.ts"
import { placeName } from "../../world/places.ts"
import { Ruin } from "../../schema.ts"
import { Building, Burning, Charter, Chronicle, Condition, Game, Rules, House, Inventory, Pantry, Recipe, Rising, Rng, Site, Staff, Tile, Time } from "../../schema.ts"
import { byId, elapsed, write } from "../shared.ts"

/** The pantry warns of rotting food at most this often. */
const ROT_WARNING = stepsOf(5 * 60)

export const Decay = Game.System(
  "Town/Decay",
  {
    queries: {
      worn: Game.Query({
        selection: { tile: Game.Query.read(Tile), condition: Game.Query.write(Condition), house: Game.Query.optional(House), building: Game.Query.optional(Building) },
        without: [Site, Rising, Burning]
      }),
      landmarks: Game.Query({ selection: { tile: Game.Query.read(Tile), building: Game.Query.read(Building) }, without: [Site, Rising] }),
      shelves: Game.Query({ selection: { inventory: Game.Query.write(Inventory), building: Game.Query.optional(Building) }, without: [Site, Rising] }),
      /** Who makes food, and whether anyone is at work there: for the rot warning's reckoning of what the town makes. */
      makers: Game.Query({ selection: { recipe: Game.Query.read(Recipe), staff: Game.Query.read(Staff) }, with: [Building], without: [Site, Rising, Burning] })
    },
    resources: {
      time: Game.System.readResource(Time),
      charter: Game.System.readResource(Charter),
      rng: Game.System.writeResource(Rng),
      pantry: Game.System.writeResource(Pantry),
      chronicle: Game.System.writeResource(Chronicle)
    },
    services: { rules: Game.System.service(Rules) },
    commands: Command.allow(Command.spawns(Ruin), Command.despawns(Condition))
  },
  ({ queries, resources, commands, services }) => {
    const rules = services.rules
    const { kinds, condition: wear, spoils, spoilTicks: SPOIL_TICKS } = rules

    const tick = resources.time.get().step
    const t = elapsed(resources.time.get(), resources.charter.get())

    // Wear: a point every `wear.every` steps; at nothing it falls down.
    if (tick % wear.every === 0) {
      const landmarks = byId(queries.landmarks.each()).map(({ batch, i }) => ({ kind: batch.building[i]!.kind, ...batch.tile[i]! }))
      // In the order they were built: the ruins are spawned, and the chronicle told, in that order.
      for (const { batch, i } of byId(queries.worn.each())) {
        const value = batch.condition[i]!.value - 1
        if (value > 0) {
          batch.condition[i] = { value }
          continue
        }
        const tile = batch.tile[i]!
        const b = batch.building?.[i]
        commands.despawn(batch.entities[i]!)
        commands.spawn(ruinDraft(tile, "collapsed"))
        write(
          resources.chronicle,
          t,
          { _tag: "collapsed", kind: b?.kind ?? null, place: placeName(landmarks, tile) },
          true,
          tile
        )
      }
    }

    // Spoiling: each shelf loses its share of what spoils, a granary's a fifth as much.
    if (tick % SPOIL_TICKS === 0) {
      const random = Random.draw(resources.rng)
      let rotted = 0
      // In the order they were built: each shelf draws from the same random stream.
      for (const { batch, i } of byId(queries.shelves.each())) {
        const inv = batch.inventory[i]!
        const keeps = kinds[batch.building?.[i]!.kind ?? "townhall"].keeps ?? 1
        let stock = inv.stock
        for (const g of goodIds) {
          const life = spoils[g]
          if (life === undefined || stock[g] <= 0) continue
          const expected = spoilExpectation(stock[g], g, keeps, rules)
          const lose = Math.min(stock[g], Math.floor(expected) + (random.next() < expected % 1 ? 1 : 0))
          if (lose <= 0) continue
          stock = { ...stock, [g]: stock[g] - lose }
          rotted += lose
        }
        if (stock !== inv.stock) batch.inventory[i] = { ...inv, stock }
      }
      if (rotted > 0) resources.pantry.update((p) => ({ ...p, rotted: p.rotted + rotted }))
    }

    // The pantry's minute.
    if (t > 0 && t % 3600 === 0) {
      const p = resources.pantry.get()
      const warn = p.rotted >= 6 && p.rotted * 4 >= p.eaten && t - p.warned >= ROT_WARNING
      if (warn) {
        // What the town could make of food a minute with the crews it has, against what it ate: rot is the difference, not a want of granaries.
        let made = 0
        for (const { batch, i } of byId(queries.makers.each())) {
          const r = batch.recipe[i]!
          if (batch.staff[i]!.assigned > 0 && (foods as ReadonlyArray<string>).includes(r.output)) made += (r.batch * 3600) / r.period
        }
        write(resources.chronicle, t, { _tag: "rotted", rotted: p.rotted, made: made > p.eaten * 1.5 ? Math.round(made) : null, eaten: p.eaten }, true)
      }
      resources.pantry.set({ eaten: 0, rotted: 0, eatenLast: p.eaten, rottedLast: p.rotted, warned: warn ? t : p.warned })
    }
  }
)
