import { Command } from "@typeonce/ritmo"
import { asUpgraded, goodIds, stepsOf, total, worksNeeded } from "../../content/index.ts"
import { Building, Carriers, Charter, Chronicle, Game, Rules, Inventory, Recipe, Rising, Service, Site, Staff, Status, Storage, Time, Upgraded, Works } from "../../schema.ts"
import { byId, elapsed, write } from "../shared.ts"

/** How often a storage under works takes a crate for it from its own shelves. */
const SELF_SUPPLY_TICKS = stepsOf(1)

/** Where a site's walls are once its materials are in: it goes on rising from here. */
export const SITE_SHARE = 0.35

export const Raise = Game.System(
  "Town/Raise",
  {
    queries: {
      sites: Game.Query({ selection: { site: Game.Query.read(Site) } }),
      rising: Game.Query({ selection: { rising: Game.Query.write(Rising), status: Game.Query.optional(Status) } }),
      works: Game.Query({
        selection: {
          works: Game.Query.write(Works),
          building: Game.Query.read(Building),
          staff: Game.Query.write(Staff),
          recipe: Game.Query.optional(Recipe),
          carriers: Game.Query.optional(Carriers),
          service: Game.Query.optional(Service)
        }
      }),
      /** A storage under works (the town hall, a warehouse): its own shelves. */
      stocked: Game.Query({ selection: { inventory: Game.Query.write(Inventory) }, with: [Storage, Works] })
    },
    resources: {
      time: Game.System.readResource(Time),
      charter: Game.System.readResource(Charter),
      chronicle: Game.System.writeResource(Chronicle)
    },
    services: { rules: Game.System.service(Rules) },
    commands: Command.allow(Command.removes(Works, Site, Rising), Command.inserts(Upgraded, Recipe, Carriers, Service, Rising, Status))
  },
  ({ queries, resources, commands, services }) => {
    const rules = services.rules
    const { buildTicks: BUILD_TICKS } = rules

    // An upgrade whose materials are all in stands upgraded: it works from here on as `asUpgraded` says,
    // keeping what it holds and what it was in the middle of.
    const tick = resources.time.get().step
    // In the order they were placed: the chronicle tells the upgrades in that order.
    for (const { batch, i } of byId(queries.works.each())) {
      const entity = batch.entities[i]!
      let works = batch.works[i]!
      // A storage under works (the town hall) builds with what it holds itself, a crate at a time.
      const shelves = queries.stocked.get(entity)
      if (shelves.ok && tick % SELF_SUPPLY_TICKS === 0) {
        const own = queries.stocked.read(shelves.value, "inventory")
        const g = goodIds.find((g) => works.owed[g] > 0 && own.stock[g] > 0)
        if (g) {
          const n = Math.min(rules.transport.load, works.owed[g], own.stock[g])
          queries.stocked.write(shelves.value, "inventory", { ...own, stock: { ...own.stock, [g]: own.stock[g] - n } })
          works = { ...works, owed: { ...works.owed, [g]: works.owed[g] - n } }
          batch.works[i] = works
        }
      }
      // Builders work on as the materials come in, never ahead of them.
      const needed = worksNeeded(works.total, rules), allowed = needed * (1 - total(works.owed) / Math.max(1, works.total))
      if (works.done < allowed) {
        works = { ...works, done: works.done + 1 }
        batch.works[i] = works
      }
      if (total(works.owed) > 0 || works.done < needed) continue
      const base = rules.kinds[batch.building[i]!.kind], kind = asUpgraded(base, works.level)
      commands.remove(entity, Works)
      commands.insert(entity, [Upgraded, { level: works.level }])
      batch.staff[i] = { ...batch.staff[i]!, needed: kind.workers }
      const recipe = batch.recipe?.[i], carriers = batch.carriers?.[i], service = batch.service?.[i]
      if (recipe && kind.recipe) commands.insert(entity, [Recipe, { ...recipe, period: stepsOf(kind.recipe.seconds) }])
      if (shelves.ok && kind.holds) queries.stocked.write(shelves.value, "inventory", { ...queries.stocked.read(shelves.value, "inventory"), cap: kind.holds.cap })
      if (carriers && kind.carriers) commands.insert(entity, [Carriers, { count: kind.carriers }])
      if (service && kind.service) commands.insert(entity, [Service, { ...service, interval: stepsOf(kind.service.seconds), range: kind.service.range }])
      write(resources.chronicle, elapsed(resources.time.get(), resources.charter.get()), { _tag: "upgraded", kind: base.id, level: works.level }, true)
    }

    for (const { count, entities, site } of queries.sites.each())
      for (let i = 0; i < count; i++) {
        if (total(site[i]!.owed) > 0) continue
        commands.remove(entities[i]!, Site)
        commands.insert(entities[i]!, [Rising, { ticks: Math.round(BUILD_TICKS * SITE_SHARE) }])
      }
    for (const { count, entities, rising, status } of queries.rising.each())
      for (let i = 0; i < count; i++) {
        const ticks = rising[i]!.ticks + 1
        if (ticks >= BUILD_TICKS) {
          commands.remove(entities[i]!, Rising)
          // Up and standing; its work (if it has any) says otherwise from here on.
          if (status) commands.insert(entities[i]!, [Status, "idle"])
        } else rising[i] = { ticks }
      }
  }
)
