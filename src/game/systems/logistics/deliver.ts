import { Command } from "@typeonce/ritmo"
import type { Point } from "../../world/iso.ts"
import { Errand, Game, Rules, Inventory, Route, Site, Tile, WalkerOf, Works } from "../../schema.ts"
import { byId, CELL_STEPS } from "../shared.ts"

const arrived = (route: { readonly cells: ReadonlyArray<Point>; readonly index: number }) => route.index >= route.cells.length - 1

/** The way back from where a walker is now, mid-step or not. */
export const turnAround = (route: { readonly cells: ReadonlyArray<Point>; readonly index: number; readonly step: number }) => {
  const behind = route.cells.slice(0, route.index + 1).reverse()
  const ahead = route.cells[route.index + 1]
  return route.step > 0 && ahead
    ? { cells: [ahead, ...behind], index: 0, step: CELL_STEPS - route.step }
    : { cells: behind, index: 0, step: 0 }
}

const TargetRead = Game.Query({ selection: { tile: Game.Query.read(Tile) } })

/**
 * A carrier hands its crate over: to a site or an upgrade under way, towards what it is owed; to
 * anyone else, as much as they have room for. Then it walks back, and puts
 * whatever it still carries back where it came from.
 */
export const Deliver = Game.System(
  "Town/Deliver",
  {
    queries: {
      carriers: Game.Query({ selection: { route: Game.Query.write(Route), errand: Game.Query.write(Errand), home: Game.Query.readRelation(WalkerOf) } }),
      targets: TargetRead,
      inventories: Game.Query({ selection: { inventory: Game.Query.write(Inventory) }, without: [Site] }),
      sites: Game.Query({ selection: { site: Game.Query.write(Site) } }),
      works: Game.Query({ selection: { works: Game.Query.write(Works) } })
    },
    services: { rules: Game.System.service(Rules) },
    commands: Command.allow(Command.despawns(Errand))
  },
  ({ queries, commands, services }) => {
    const rules = services.rules
    const {  } = rules

    const shelves = queries.inventories
    // In the order they were sent: carriers at the same door hand over in turn.
    for (const { batch, i } of byId(queries.carriers.each())) {
      const route = batch.route[i]!
      const errand = batch.errand[i]!
      if (errand.back) {
        if (!arrived(route)) continue
        const home = shelves.get(batch.home[i]!)
        if (home.ok && errand.count > 0) {
          const inv = shelves.read(home.value, "inventory")
          const room = inv.cap - inv.stock[errand.good]
          shelves.write(home.value, "inventory", { ...inv, stock: { ...inv.stock, [errand.good]: inv.stock[errand.good] + Math.min(room, errand.count) } })
        }
        commands.despawn(batch.entities[i]!)
        continue
      }
      const target = queries.targets.get(errand.target)
      if (!target.ok) {
        // Nowhere to take it: carry it home.
        batch.route[i] = turnAround(route)
        batch.errand[i] = { ...errand, back: true }
        continue
      }
      if (!arrived(route)) continue
      let handed = 0
      const site = queries.sites.get(target.value)
      const works = queries.works.get(target.value)
      const inventory = shelves.get(target.value)
      if (works.ok && queries.works.read(works.value, "works").owed[errand.good] > 0) {
        const w = queries.works.read(works.value, "works")
        handed = Math.min(errand.count, w.owed[errand.good])
        queries.works.write(works.value, "works", { ...w, owed: { ...w.owed, [errand.good]: w.owed[errand.good] - handed } })
      } else if (site.ok) {
        const s = queries.sites.read(site.value, "site")
        handed = Math.min(errand.count, s.owed[errand.good])
        queries.sites.write(site.value, "site", { ...s, owed: { ...s.owed, [errand.good]: s.owed[errand.good] - handed } })
      } else if (inventory.ok) {
        const inv = shelves.read(inventory.value, "inventory")
        if (inv.accepts.includes(errand.good)) {
          handed = Math.min(errand.count, inv.cap - inv.stock[errand.good])
          shelves.write(inventory.value, "inventory", { ...inv, stock: { ...inv.stock, [errand.good]: inv.stock[errand.good] + handed } })
        }
      }
      batch.route[i] = { cells: [...route.cells].reverse(), index: 0, step: 0 }
      batch.errand[i] = { ...errand, count: errand.count - handed, back: true }
    }
  }
)
