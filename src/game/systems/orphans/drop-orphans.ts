import { Command } from "@typeonce/ritmo"
import { Field, Game, Route, FieldOf, WalkerOf } from "../../schema.ts"

export const DropOrphans = Game.System(
  "Town/DropOrphans",
  {
    queries: {
      walkers: Game.Query({ selection: { route: Game.Query.read(Route) } }),
      fields: Game.Query({ selection: { field: Game.Query.read(Field) } })
    },
    relationFailures: {
      walkers: Game.System.readRelationFailures(WalkerOf),
      fields: Game.System.readRelationFailures(FieldOf)
    },
    commands: Command.allow(Command.despawns(Route, Field))
  },
  ({ queries, relationFailures, commands }) => {
    for (const failure of relationFailures.walkers.all()) {
      if (failure.operation !== "relate") continue
      const walker = queries.walkers.get(failure.source)
      if (walker.ok) commands.despawn(walker.value)
    }
    for (const failure of relationFailures.fields.all()) {
      if (failure.operation !== "relate") continue
      const field = queries.fields.get(failure.source)
      if (field.ok) commands.despawn(field.value)
    }
  }
)
