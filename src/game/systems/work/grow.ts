import { every } from "../../content/index.ts"
import { Charter, Field, Game, Rules, Time, Tree } from "../../schema.ts"
import { elapsed, seasonAt } from "../shared.ts"

/** Trees and fields grow until they are ready; fields not in winter. */
export const Grow = Game.System(
  "Town/Grow",
  {
    queries: {
      trees: Game.Query({ selection: { tree: Game.Query.write(Tree) } }),
      fields: Game.Query({ selection: { field: Game.Query.write(Field) } })
    },
    resources: { time: Game.System.readResource(Time), charter: Game.System.readResource(Charter) },
    services: { rules: Game.System.service(Rules) }
  },
  ({ queries, resources, services }) => {
    const rules = services.rules
    const { grown: GROWN, growTicks: GROW_TICKS } = rules

    if (!every(resources.time.get(), GROW_TICKS)) return
    for (const { count, tree } of queries.trees.each())
      for (let i = 0; i < count; i++) {
        const growth = tree[i]!.growth
        if (growth < GROWN.tree) tree[i] = { growth: Math.min(GROWN.tree, growth + GROW_TICKS) }
      }
    if (seasonAt(elapsed(resources.time.get(), resources.charter.get()), resources.charter.get(), rules).winter) return
    for (const { count, field } of queries.fields.each())
      for (let i = 0; i < count; i++) {
        const growth = field[i]!.growth
        if (growth < GROWN.field) field[i] = { growth: Math.min(GROWN.field, growth + GROW_TICKS) }
      }
  }
)
