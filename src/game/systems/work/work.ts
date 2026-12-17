import { Command } from "@typeonce/ritmo"
import { upgradeAt } from "../../content/index.ts"
import { around, ownerAt, useAt } from "../../world/grid.ts"
import { Building, Charter, Chronicle, Flow, Condition, Field, Game, Rules, Gatherer, Grid, Inventory, Paused, Recipe, Rising, Rock, Site, Staff, Status, Tile, Time, Tree, Upgraded, type Status as StatusValue, Water } from "../../schema.ts"
import { byId, connected, isEntity, elapsed, seasonAt, write } from "../shared.ts"
import { equipmentPace, effort, paced } from "../../rules/production.ts"
import { each } from "./per-good.ts"

/**
 * One step of every recipe. A job starts when there is room for what it
 * makes, its input is in, and (for a gatherer) the land has what it needs
 * within reach: a grown tree is felled, a rock chipped, a ripe field
 * reaped, a rested cell of water fished. Then the crew puts its
 * worker-steps in; a full crew finishes in `period` steps. It goes at half
 * pace without the tools it wears out, and
 * at half pace again once it is run down; in winter, fishing goes at the
 * winter's pace (a hard winter's is a quarter).
 */
export const Work = Game.System(
  "Town/Work",
  {
    queries: {
      workshops: Game.Query({
        selection: {
          tile: Game.Query.read(Tile),
          building: Game.Query.read(Building),
          staff: Game.Query.read(Staff),
          recipe: Game.Query.write(Recipe),
          inventory: Game.Query.write(Inventory),
          status: Game.Query.write(Status),
          gatherer: Game.Query.optional(Gatherer),
          paused: Game.Query.optional(Paused),
          condition: Game.Query.optional(Condition),
          upgraded: Game.Query.optional(Upgraded)
        },
        without: [Site, Rising]
      }),
      trees: Game.Query({ selection: { tree: Game.Query.read(Tree) } }),
      rocks: Game.Query({ selection: { rock: Game.Query.write(Rock) } }),
      fields: Game.Query({ selection: { field: Game.Query.write(Field) } }),
      waters: Game.Query({ selection: { water: Game.Query.write(Water) } })
    },
    resources: {
      grid: Game.System.readResource(Grid),
      time: Game.System.readResource(Time),
      charter: Game.System.readResource(Charter),
      flow: Game.System.writeResource(Flow),
      chronicle: Game.System.writeResource(Chronicle)
    },
    services: { rules: Game.System.service(Rules) },
    commands: Command.allow(Command.despawns(Tree))
  },
  ({ queries, resources, commands, services }) => {
    const rules = services.rules
    const { kinds, winters, grown: GROWN } = rules
    const made: Record<string, number> = {}

    const grid = resources.grid.get()
    const tick = resources.time.get().step
    const t = elapsed(resources.time.get(), resources.charter.get())
    const season = seasonAt(t, resources.charter.get(), rules)
    const fishing = season.severity ? winters[season.severity].fishing : 1
    // The land by entity, looked up only once some gatherer starts a job this step.
    const lazy = <T>(make: () => T) => {
      let value: T | undefined
      return () => (value ??= make())
    }
    const rocks = lazy(() => byId(queries.rocks.each()))
    const used = new Set<number>()
    // A worked face gives one more now and then.
    if (tick % rules.faceTicks === 0)
      for (const { count, rock } of queries.rocks.each())
        for (let i = 0; i < count; i++) {
          const r = rock[i]!
          if (r.amount <= 0) rock[i] = { ...r, amount: 1 }
        }

    /** Takes what a gatherer needs from the land within reach, or says there is none. */
    const gather = (source: "tree" | "stone" | "ore" | "field" | "water", tile: { x: number; y: number; size: number }, radius: number, deep = false): boolean => {
      for (const c of around(tile, radius)) {
        const use = useAt(grid, c.x, c.y)
        const id = ownerAt(grid, c.x, c.y)
        if (used.has(id) || !isEntity(id)) continue
        if (source === "water" && use === "water") {
          // A cell fished rests a while before it gives another catch.
          const water = queries.waters.get(id)
          if (!water.ok || tick - queries.waters.read(water.value, "water").fished < rules.restockTicks) continue
          queries.waters.write(water.value, "water", { fished: tick })
          used.add(id)
          return true
        }
        if (source === "tree" && use === "tree") {
          const tree = queries.trees.get(id)
          if (!tree.ok || queries.trees.read(tree.value, "tree").growth < GROWN.tree) continue
          commands.despawn(tree.value)
          used.add(id)
          return true
        }
        if ((source === "stone" || source === "ore") && use === "rock") {
          const rock = queries.rocks.get(id)
          if (!rock.ok) continue
          const r = queries.rocks.read(rock.value, "rock")
          if (r.ore !== (source === "ore")) continue
          // A masonry cuts a worked face at full pace (see `Upgrade.deep`); anyone else waits for it.
          if (r.amount <= 0) {
            if (!deep) continue
            used.add(id)
            return true
          }
          // Quarried down, a rock stays as a worked face (see `FACE_TICKS`).
          queries.rocks.write(rock.value, "rock", { ...r, amount: r.amount - 1 })
          if (r.amount === 2 && !rocks().some(({ batch, i }) => batch.entities[i] !== rock.value && batch.rock[i]!.ore === r.ore && batch.rock[i]!.amount >= 2))
            write(
              resources.chronicle,
              t,
              { _tag: "lastRock", ore: r.ore },
              true,
              c
            )
          return true
        }
        if (source === "field" && use === "field") {
          const field = queries.fields.get(id)
          if (!field.ok || queries.fields.read(field.value, "field").growth < GROWN.field) continue
          queries.fields.write(field.value, "field", { growth: 0 })
          used.add(id)
          return true
        }
      }
      return false
    }

    // In the order they were placed: gatherers share the land, and the chronicle tells it in that order.
    for (const { batch, i } of byId(queries.workshops.each())) {
      const tile = batch.tile[i]!
      const kind = kinds[batch.building[i]!.kind]
      const staff = batch.staff[i]!
      const gatherer = batch.gatherer?.[i]
      let recipe = batch.recipe[i]!
      const inventory = batch.inventory[i]!
      let stock = inventory.stock
      const open = connected(grid, tile)
      const room = stock[recipe.output] + recipe.batch <= inventory.cap
      const fed = recipe.input === null || stock[recipe.input] >= recipe.inputs
      let short = !fed

      if (open && staff.assigned > 0 && recipe.progress === 0 && room && fed) {
        const deep = upgradeAt(kind, batch.upgraded?.[i]!.level ?? 0)?.deep ?? false
        if (gatherer && !gather(gatherer.source, tile, gatherer.radius, deep)) short = true
        else {
          if (recipe.input !== null) stock = { ...stock, [recipe.input]: stock[recipe.input] - recipe.inputs }
          recipe = { ...recipe, progress: 1 }
        }
      }

      const pace = equipmentPace(kind, stock.tools, batch.condition?.[i]!.value ?? Infinity, fishing, rules)
      const put = effort(staff, tick, rules)
      if (open && recipe.progress > 0 && put > 0 && paced(pace, tick)) {
        const progress = recipe.progress + put
        if (progress > recipe.period * staff.needed) {
          recipe = { ...recipe, progress: 0, made: recipe.made + 1 }
          stock = { ...stock, [recipe.output]: stock[recipe.output] + recipe.batch }
          made[recipe.output] = (made[recipe.output] ?? 0) + recipe.batch
          // Every so many jobs wear out a tool.
          if (kind.wear && recipe.made % kind.wear === 0 && stock.tools > 0) stock = { ...stock, tools: stock.tools - 1 }
        } else recipe = { ...recipe, progress }
      }
      const status: StatusValue = batch.paused
        ? "paused"
        : !open
        ? "unconnected"
        : staff.assigned === 0
        ? "unstaffed"
        : recipe.progress > 0
        ? "working"
        : !room
        ? "blocked"
        : short
        ? "starved"
        : "idle"
      batch.recipe[i] = recipe
      if (stock !== inventory.stock) batch.inventory[i] = { ...inventory, stock }
      if (batch.status[i] !== status) batch.status[i] = status
    }
    if (Object.keys(made).length > 0) resources.flow.update((f) => ({ ...f, made: each((g) => f.made[g] + (made[g] ?? 0)) }))
  }
)
