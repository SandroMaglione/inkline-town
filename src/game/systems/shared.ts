/** Queries and small helpers the simulation's systems share. */
import { doors, type TileLike, type Use } from "../world/grid.ts"
import * as Entity from "@typeonce/ritmo/Entity"

import { Field, Game, House, Park, Paved, Road, Rock, Ruin, Root, Tile, Tree, Water, type GridValue } from "../schema.ts"
import type { Point } from "../world/iso.ts"
import type { Event } from "../said.ts"

/** Every tile, with enough to tell what it is. */
export const TileRead = Game.Query({
  selection: {
    tile: Game.Query.read(Tile),
    road: Game.Query.optional(Road),
    paved: Game.Query.optional(Paved),
    park: Game.Query.optional(Park),
    house: Game.Query.optional(House),
    tree: Game.Query.optional(Tree),
    rock: Game.Query.optional(Rock),
    water: Game.Query.optional(Water),
    field: Game.Query.optional(Field),
    ruin: Game.Query.optional(Ruin)
  }
})

/** What a batch of `TileRead` (or any query with the same optional slots) is: its entities all have the same components. */
export const useOf = (batch: { readonly [K in "road" | "park" | "house" | "tree" | "rock" | "water" | "field" | "ruin"]: object | undefined }): Use =>
  batch.road ? "road"
  : batch.park ? "park"
  : batch.house ? "house"
  : batch.tree ? "tree"
  : batch.rock ? "rock"
  : batch.water ? "water"
  : batch.field ? "field"
  : batch.ruin ? "ruin"
  : "building"

/** One row of a query batch: the batch, and the entity's index in it. */
export interface Row<B> {
  readonly batch: B
  readonly i: number
}

/**
 * Every row of a query's batches (`queries.x.each()`) in ascending entity id,
 * which is the order things were placed in. Ritmo hands out one batch per
 * set of components, so a loop that walks the batches one after another sees
 * a building with `Paused` after every building without it. A loop whose
 * outcome depends on the order (a shared budget, a random draw, a spawn, the
 * first match) walks these rows instead, so the town plays the same.
 */
export const byId = <B extends { readonly count: number; readonly entities: { readonly [i: number]: number } }>(batches: ReadonlyArray<B>): Array<Row<B>> => {
  const rows: Array<Row<B> & { readonly id: number }> = []
  for (const batch of batches) {
    const { count, entities } = batch
    for (let i = 0; i < count; i++) rows.push({ batch, i, id: entities[i]! })
  }
  if (batches.length > 1) rows.sort(ascending)
  return rows
}
const ascending = (l: { readonly id: number }, r: { readonly id: number }) => l.id - r.id

/**
 * Whether an id the grid holds (`ownerAt`) names an entity: the grid keeps
 * plain numbers, and a query resolves only an entity id or a handle
 * (`queries.x.get(id)`). An empty cell's owner, 0, names none.
 */
export const isEntity = Entity.isHandle(Root)

export const connected = (grid: GridValue, tile: TileLike): boolean => doors(grid, tile).length > 0

import { transport } from "../rules/config.ts"
export const CELL_STEPS = transport.cellSteps
export { elapsed, termTicks, yearTicks, winterOf, rollWinters, seasonAt, type Almanac } from "../rules/seasons.ts"

// ── The chronicle ─────────────────────────────────────────────────────────

type Lines = ReadonlyArray<{ readonly tick: number; readonly event: Event; readonly alarm: boolean; readonly at: Point | null }>
/** A line in the chronicle: what happened, as data (see `said.ts`); an `alarm` is also news the page announces; `at` is where it happened, when it was somewhere. */
export const write = (
  chronicle: { update: (f: (c: { readonly lines: Lines }) => { lines: Lines }) => void },
  tick: number,
  event: Event,
  alarm = false,
  at: Point | null = null
) => chronicle.update((c) => ({ lines: [...c.lines, { tick, event, alarm, at: at ? { x: at.x, y: at.y } : null }].slice(-200) }))
