/**
 * Every view follows its entity once a frame: a building's stage of
 * building, work, wear, risks and the map view's tint; a home's tier and
 * troubles; walkers along their routes with what they carry; trees and
 * fields growing; rocks worked down; fish where the water would give a catch.
 */
import { Query } from "@typeonce/ritmo"
import { CONDITION_MAX, condition as wear, goodIds, home, kinds, RESTOCK_TICKS, risk, RISK_MAX, total } from "../../../game/content/index.ts"
import { CELL_STEPS } from "../../../game/schedule.ts"
import { Appeal, Errand, Field, Game, Grid, Rescue, Roam, Rock, Route, Tile, Time, Tree, Water, type GridValue } from "../../../game/schema.ts"
import { appealAt } from "../../../game/world/appeal.ts"
import { entrances, isRoad, type TileLike } from "../../../game/world/grid.ts"
import { U, type Point } from "../../../game/world/iso.ts"
import { buildOf, problemOf, siteShare, worksShare } from "../../../view/facts.ts"
import { BuildingRead, HouseRead, RuinRead } from "../../../view/frame.ts"
import { Clock, Shown } from "../../../view/services.ts"
import type { Alert, Emphasis, Load } from "../../art.ts"
import type { DoorSet } from "../models.ts"
import { rockBlocks, type RockPart } from "../rock-blocks.ts"
import { BuildingNodes, FieldNodes, HouseNodes, RockNodes, RuinNodes, StageService, TreeNodes, WalkerNodes } from "../services.ts"
import { hazardStrength } from "../surface-state.ts"

/** Doors follow road entrances on all four sides as the camera turns. */
const doorsOf = (grid: GridValue, tile: TileLike): DoorSet => {
  const open = entrances(tile).filter((c) => isRoad(grid, c.x, c.y))
  return {
    right: open.some((c) => c.side === 0),
    left: open.some((c) => c.side === 1),
    backRight: open.some((c) => c.side === 2),
    backLeft: open.some((c) => c.side === 3)
  }
}

/** The sign over a home or building: what is wrong now, or the risk nearest the top past `risk.warn`. */
const alertOf = (r: { readonly fire: number; readonly health: number; readonly order: number } | undefined, sick: boolean, worn: boolean): Alert | null => {
  if (sick) return "sick"
  if (r) {
    const worst = (["fire", "health", "order"] as const).reduce((a, b) => (r[b] > r[a] ? b : a))
    if (r[worst] >= risk.warn) return worst
  }
  return worn ? "worn" : null
}

/**
 * Where a walker stands, in cells: on the lattice, a little to one side of
 * the road's middle; which way it faces; and which foot is forward.
 */
const walkerAt = (route: { readonly cells: ReadonlyArray<Point>; readonly index: number; readonly step: number }) => {
  const here = route.cells[route.index]!
  const next = route.cells[route.index + 1]
  const before = route.cells[route.index - 1]
  const dir = next ? { x: next.x - here.x, y: next.y - here.y } : before ? { x: here.x - before.x, y: here.y - before.y } : { x: 0, y: 0 }
  const units = next ? Math.floor(route.step / (CELL_STEPS / 16)) : 0
  const along = units * U
  const side = 2 * U
  return {
    x: here.x + 0.5 + dir.x * along - dir.y * side,
    y: here.y + 0.5 + dir.y * along + dir.x * side,
    dir,
    phase: next ? Math.floor(units / 3) % 2 : 0
  }
}

/** Rows in the order things were placed (`rows()` hands them out by set of components), so the outcrops and the fish come out the same. */
const byPlacement = <R extends { readonly id: number }>(rows: ReadonlyArray<R>): ReadonlyArray<R> => [...rows].sort((l, r) => l.id - r.id)

/** Neighbouring rocks drawn as one outcrop, formed again only when a rock runs out (or the land changes). */
const rockShapes: { key: string; parts: Map<number, RockPart> } = { key: "", parts: new Map() }

export const Animate = Game.System(
  "Town/Animate",
  {
    queries: {
      buildings: BuildingRead,
      houses: HouseRead,
      ruins: RuinRead,
      walkers: Game.Query({
        selection: {
          route: Game.Query.read(Route),
          errand: Game.Query.optional(Errand),
          roam: Game.Query.optional(Roam),
          rescue: Game.Query.optional(Rescue)
        }
      }),
      trees: Game.Query({ selection: { tree: Game.Query.read(Tree) } }),
      rocks: Game.Query({ selection: { rock: Game.Query.read(Rock), tile: Game.Query.read(Tile) } }),
      fields: Game.Query({ selection: { field: Game.Query.read(Field) } }),
      water: Game.Query({ selection: { tile: Game.Query.read(Tile), water: Game.Query.read(Water) } })
    },
    resources: { grid: Game.System.readResource(Grid), appeal: Game.System.readResource(Appeal), time: Game.System.readResource(Time) },
    services: {
      stage: Game.System.service(StageService),
      shown: Game.System.service(Shown),
      clock: Game.System.service(Clock),
      ruinNodes: Game.System.service(RuinNodes),
      buildingNodes: Game.System.service(BuildingNodes),
      houseNodes: Game.System.service(HouseNodes),
      walkerNodes: Game.System.service(WalkerNodes),
      treeNodes: Game.System.service(TreeNodes),
      rockNodes: Game.System.service(RockNodes),
      fieldNodes: Game.System.service(FieldNodes)
    }
  },
  ({ queries, resources, services }) => {
    const grid = resources.grid.get()
    const cells = resources.appeal.get().cells
    const { hover, danger } = services.shown.scene.preview
    const emphasis = (id: number): Emphasis => (danger && hover === id ? "danger" : "normal")
    const dt = services.clock.deltaSeconds
    // Fish where the water would give a catch now; none where it rests after one.
    const tick = resources.time.get().step
    const fish: Array<TileLike> = []
    for (const { values } of byPlacement(Query.rows(queries.water))) if (tick - values.water.fished >= RESTOCK_TICKS) fish.push(values.tile)
    services.stage.setFish(fish)

    for (const { count, entities, building, status: statuses, recipe: recipes, walkers: walking, condition, risk: risks, burning, site, rising, service, tile, upgraded, works } of queries.buildings.each())
      for (let i = 0; i < count; i++) {
        const id = entities[i]!
        const kind = kinds[building[i]!.kind]
        const status = statuses[i]!
        // An upgrade the town needs now, and can make (see `upgradesWanted`).
        const upgradable = services.shown.scene.wanted.has(id)
        const recipe = recipes?.[i]
        const walkers = walking?.[i]?.length ?? 0
        const value = condition?.[i]!.value ?? CONDITION_MAX
        const worn = value < wear.worn
        const r = risks?.[i]
        services.buildingNodes.get(id)?.update(
          {
            alert: alertOf(r ? { fire: r.fire, health: 0, order: 0 } : undefined, false, worn),
            burning: burning !== undefined,
            worn,
            effects: {
              wear: 1-value/CONDITION_MAX,
              fireRisk: hazardStrength(r?.fire??0,risk.warn,RISK_MAX)
            },
            working: status === "working",
            tint: services.shown.scene.tints.get(id),
            problem: problemOf(kind, status) !== null,
            build: buildOf(site?.[i], rising?.[i]),
            beat: recipe ? recipe.made : service ? walkers : 0,
            doors: doorsOf(grid, tile[i]!),
            site: siteShare(site?.[i]),
            level: upgraded?.[i]!.level ?? 0,
            works: worksShare(works?.[i]),
            upgradable
          },
          dt,
          emphasis(id)
        )
      }
    for (const { count, entities, tile: tiles, house, condition, site, rising, risk: risks, sick, burning, closed } of queries.houses.each())
      for (let i = 0; i < count; i++) {
        const id = entities[i]!
        const tile = tiles[i]!
        const value = condition?.[i]!.value ?? CONDITION_MAX
        const worn = value < wear.worn
        const desirability = appealAt(cells, tile.x, tile.y)
        const r = risks?.[i]
        services.houseNodes
          .get(id)
          ?.update(
            {
              tier: house[i]!.tier,
              build: buildOf(site?.[i], rising?.[i]),
              doors: doorsOf(grid, tile),
              site: siteShare(site?.[i]),
              alert: site ? null : alertOf(r, sick !== undefined, worn),
              burning: burning !== undefined,
              worn,
              effects: {
                wear: Math.max(desirability<0?0.55:0,1-value/CONDITION_MAX),
                fireRisk: hazardStrength(r?.fire??0,risk.warn,RISK_MAX),
                health: hazardStrength(r?.health??0,risk.warn,RISK_MAX),
                order: hazardStrength(r?.order??0,risk.warn,RISK_MAX),
                sick: Number(sick !== undefined)
              },
              band: desirability < 0 ? "poor" : desirability >= home.tiers[2].appeal ? "fine" : "plain",
              closed: closed !== undefined,
              tint: services.shown.scene.tints.get(id)
            },
            emphasis(id)
          )
      }
    for (const { count, entities } of queries.ruins.each()) for (let i = 0; i < count; i++) services.ruinNodes.get(entities[i]!)?.update(emphasis(entities[i]!))
    for (const { count, entities, route, errand: errands, roam: roams, rescue } of queries.walkers.each())
      for (let i = 0; i < count; i++) {
        const p = walkerAt(route[i]!)
        const errand = errands?.[i]
        const roam = roams?.[i]
        const load: Load = errand
          ? { kind: "cart", good: errand.good, count: !errand.back || errand.count > 0 ? errand.count : 0 }
          : rescue
            ? { kind: "service", role: "firefighter" }
          : roam?.service === "fire"
            ? { kind: "service", role: "watchman" }
          : roam?.service === "health"
            ? { kind: "service", role: "physician" }
          : roam?.service === "order"
            ? { kind: "service", role: "constable" }
          : roam?.service === "repair"
            ? { kind: "service", role: "builder" }
          : roam?.service === "faith"
            ? { kind: "bell" }
            : roam && total(roam.basket) > 0
              ? { kind: "basket", goods: goodIds.filter((g) => roam.basket[g] > 0) }
              : { kind: "none" }
        services.walkerNodes.get(entities[i]!)?.update(p.x, p.y, p.dir, p.phase, load)
      }
    for (const { count, entities, tree } of queries.trees.each())
      for (let i = 0; i < count; i++) services.treeNodes.get(entities[i]!)?.update(tree[i]!.growth, emphasis(entities[i]!))
    // Neighbouring rocks are drawn as one big outcrop; the blocks are formed again only when a rock runs out (or the land changes).
    const rocks = byPlacement(Query.rows(queries.rocks))
    const rockKey = `${rocks.length}:${rocks.reduce((n, { id }) => n + id, 0)}`
    if (rockKey !== rockShapes.key) {
      rockShapes.key = rockKey
      rockShapes.parts = rockBlocks(rocks.map(({ id, values }) => ({ id, ...values.tile, ore: values.rock.ore })))
    }
    const amounts = new Map<number, number>(rocks.map(({ id, values }) => [id, values.rock.amount]))
    for (const { id, values: { rock: r } } of rocks) {
      const part = rockShapes.parts.get(id)
      if (!part || !part.draws) services.rockNodes.get(id)?.update(r.ore, r.amount, part ? 0 : 1, part ? 0 : 1)
      else services.rockNodes.get(id)?.update(r.ore, part.members.reduce((n, member) => n + (amounts.get(member) ?? 0), 0) / part.members.length, part.w, part.h)
    }
    for (const { count, entities, field } of queries.fields.each()) for (let i = 0; i < count; i++) services.fieldNodes.get(entities[i]!)?.update(field[i]!.growth)
  }
)
