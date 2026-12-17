import { Command } from "@typeonce/ritmo"
import { near, riskIncrements } from "../../rules/risks.ts"
import * as Random from "@typeonce/ritmo/Random"
import { appealAt } from "../../world/appeal.ts"
import { ruinDraft } from "../../world/archetypes.ts"
import { goodIds, risk, upgradeAt, type GoodId } from "../../content/index.ts"
import { doors, nearest, pathTo, reach, useAt } from "../../world/grid.ts"
import { placeName, type Landmark } from "../../world/places.ts"
import type { Event } from "../../said.ts"
import type { Point } from "../../world/iso.ts"
import { Appeal, Building, Burning, Charter, Chronicle, Condition, Figure, Fires, Game, Rules, Grid, House, Inventory, Mood, Paused, Rescue, Rising, Risk, Rng, Route, Ruin, Service, Sick, Site, Staff, Storage, Tile, Time, Treasury, Upgraded, WalkerOf } from "../../schema.ts"
import { byId, elapsed, seasonAt, write } from "../shared.ts"

/** The risks are reckoned this often (once a second). */
export const RISK_TICKS = 60

export const Hazards = Game.System(
  "Town/Hazards",
  {
    queries: {
      cared: Game.Query({
        selection: {
          tile: Game.Query.read(Tile),
          risk: Game.Query.write(Risk),
          condition: Game.Query.read(Condition),
          house: Game.Query.optional(House),
          building: Game.Query.optional(Building),
          sick: Game.Query.optional(Sick),
          burning: Game.Query.optional(Burning),
          paused: Game.Query.optional(Paused)
        },
        without: [Site, Rising]
      }),
      sickness: Game.Query({ selection: { sick: Game.Query.write(Sick) } }),
      blazes: Game.Query({ selection: { burning: Game.Query.write(Burning) } }),
      landmarks: Game.Query({ selection: { tile: Game.Query.read(Tile), building: Game.Query.read(Building) }, without: [Site, Rising] }),
      watches: Game.Query({
        selection: { tile: Game.Query.read(Tile), service: Game.Query.read(Service), staff: Game.Query.read(Staff), upgraded: Game.Query.optional(Upgraded) },
        without: [Site, Rising, Burning]
      }),
      crews: Game.Query({ selection: { rescue: Game.Query.read(Rescue), home: Game.Query.readRelation(WalkerOf) } }),
      stores: Game.Query({ selection: { inventory: Game.Query.write(Inventory) }, with: [Storage], without: [Site, Rising] })
    },
    resources: {
      time: Game.System.readResource(Time),
      charter: Game.System.readResource(Charter),
      grid: Game.System.readResource(Grid),
      appeal: Game.System.readResource(Appeal),
      mood: Game.System.readResource(Mood),
      rng: Game.System.writeResource(Rng),
      treasury: Game.System.writeResource(Treasury),
      fires: Game.System.writeResource(Fires),
      chronicle: Game.System.writeResource(Chronicle)
    },
    services: { rules: Game.System.service(Rules) },
    commands: Command.allow(
      Command.spawns(Ruin, Rescue),
      Command.inserts(Burning, Sick),
      Command.removes(Sick),
      Command.despawns(Tile),
      Command.relates(WalkerOf)
    )
  },
  ({ queries, resources, commands, services }) => {
    const rules = services.rules
    const { kinds, goods, risk, winters, riskMax: RISK_MAX, riskTicks: RISK_TICKS } = rules

    const tick = resources.time.get().step
    if (tick % RISK_TICKS !== 0) return
    const charter = resources.charter.get()
    const t = elapsed(resources.time.get(), charter)
    const grid = resources.grid.get()
    const cells = resources.appeal.get().cells
    const approval = resources.mood.get().approval
    const season = seasonAt(t, charter, rules)
    const heating = season.severity !== null && winters[season.severity].heating
    const random = Random.draw(resources.rng)
    const news = (event: Event, at: Point | null = null) => write(resources.chronicle, t, event, true, at)
    const landmarks: Array<Landmark> = byId(queries.landmarks.each()).map(({ batch, i }) => ({ kind: batch.building[i]!.kind, ...batch.tile[i]! }))
    const where = (cell: Point) => placeName(landmarks, cell)
    const fires = { ...resources.fires.get(), fires: resources.fires.get().fires.map((f) => ({ ...f })) }

    // Every home and building looked after, in the order they were built: the random draws and the news go in that order.
    const rows = byId(queries.cared.each())
    type Row = (typeof rows)[number]
    const idOf = ({ batch, i }: Row) => batch.entities[i]!
    const tileOf = ({ batch, i }: Row) => batch.tile[i]!
    const burning = ({ batch }: Row) => batch.burning !== undefined
    const sick = ({ batch }: Row) => batch.sick !== undefined
    const hot = rows.filter((row) => {
      const b = row.batch.building?.[row.i]
      return b !== undefined && kinds[b.kind].hot === true && !burning(row)
    }).map(tileOf)
    const dusty = landmarks.filter((l) => kinds[l.kind].dusty)
    const waterNear = (tile: { readonly x: number; readonly y: number }) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (useAt(grid, tile.x + dx, tile.y + dy) === "water") return true
      return false
    }
    const sickNow = rows.filter(sick).length

    /** Turns a home or building into a ruin. */
    const ruin = (row: Row, cause: "burnt" | "collapsed" | "derelict") => {
      commands.despawn(idOf(row))
      commands.spawn(ruinDraft(tileOf(row), cause))
    }
    const lost = new Set<number>()
    const ignited = new Map<number, number>()

    // Rising risks, and what comes of them.
    for (const row of rows) {
      if (burning(row)) continue
      const { batch, i } = row
      const tile = tileOf(row)
      const h = batch.house?.[i]
      // A closed home has nobody in it to fall sick, steal, or knock over a lamp.
      if (h && batch.paused) continue
      const b = batch.building?.[i]
      const r = { ...batch.risk[i]! }
      const increments = riskIncrements({
        tile, condition: batch.condition[i]!.value, desirability: appealAt(cells, tile.x, tile.y), approval, heating,
        hotNearby: hot.filter((source) => near(source, tile, risk.fire.reach)).length,
        dusty: dusty.some((d) => near(d, tile, risk.health.reach)), water: waterNear(tile),
        ...(h ? { house: h } : {}), ...(b ? { kind: b.kind } : {})
      }, rules)
      if (h) {
        if (!sick(row)) r.health = Math.min(RISK_MAX, r.health + increments.health)
        r.order = Math.min(RISK_MAX, r.order + increments.order)
      }
      r.fire = Math.min(RISK_MAX, r.fire + increments.fire)

      if (r.fire >= RISK_MAX) {
        // Fire!
        const id = fires.next
        fires.next += 1
        fires.fires.push({ id, x: tile.x, y: tile.y, homes: 0, buildings: 0 })
        commands.insert(idOf(row), [Burning, { left: risk.fire.burns, fire: id }])
        ignited.set(idOf(row), id)
        r.fire = 0
        news({ _tag: "fire", place: where(tile) }, tile)
      }
      if (h && r.health >= RISK_MAX && !sick(row)) {
        commands.insert(idOf(row), [Sick, { left: risk.health.lasts }])
        r.health = 0
        if (sickNow === 0) news({ _tag: "sickness", place: where(tile) }, tile)
      }
      if (h && r.order >= RISK_MAX) {
        if (r.thefts === 0) {
          // A theft: coins from the treasury, or goods from storage when it is empty.
          const coins = resources.treasury.get().coins
          const take = Math.min(risk.order.most, Math.max(0, coins), risk.order.coins + Math.floor(Math.max(0, coins) * risk.order.share))
          if (take > 0) {
            resources.treasury.set({ coins: coins - take })
            news({ _tag: "theftCoins", place: where(tile), coins: take }, tile)
          } else {
            const stores = byId(queries.stores.each())
            const held = (g: GoodId) => stores.reduce((n, s) => n + s.batch.inventory[s.i]!.stock[g], 0)
            const good = [...goodIds].sort((a, b) => held(b) * goods[b].price - held(a) * goods[a].price)[0]!
            let owed = Math.min(risk.order.goods, held(good))
            for (const { batch: store, i: k } of stores) {
              if (owed <= 0) break
              const inv = store.inventory[k]!
              const n = Math.min(owed, inv.stock[good])
              store.inventory[k] = { ...inv, stock: { ...inv.stock, [good]: inv.stock[good] - n } }
              owed -= n
            }
            if (held(good) > 0) news({ _tag: "theftGoods", place: where(tile), good }, tile)
          }
          r.thefts += 1
          r.order = risk.order.after
        } else {
          news({ _tag: "derelict", place: where(tile) }, tile)
          ruin(row, "derelict")
          lost.add(idOf(row))
          continue
        }
      }
      batch.risk[i] = r
    }

    // Sickness runs its course, and spreads to homes close by.
    const homeRows = rows.filter((row) => row.batch.house !== undefined && !burning(row) && !lost.has(idOf(row)))
    const byEntity = new Map(rows.map((row) => [idOf(row) as number, row]))
    for (const { batch: sickness, i } of byId(queries.sickness.each())) {
      const entity = sickness.entities[i]!
      // Its plain id: an entity of this query and one of `cared` are told apart by number.
      const id: number = entity
      const s = sickness.sick[i]!
      const left = s.left - RISK_TICKS
      if (left <= 0) {
        commands.remove(entity, Sick)
        continue
      }
      sickness.sick[i] = { left }
      if (random.next() >= risk.health.spreads) continue
      const me = byEntity.get(entity)
      if (!me) continue
      const at = tileOf(me)
      const target = random.pick(homeRows.filter((e) => idOf(e) !== id && !sick(e) && near(tileOf(e), at, 2)))
      if (target) {
        const r = target.batch.risk[target.i]!
        target.batch.risk[target.i] = { ...r, health: Math.min(RISK_MAX, r.health + risk.health.contagion) }
      }
    }

    // Fires burn down what they hold, and catch what stands beside them.
    const blazes = byId(queries.blazes.each())
    for (const { batch: blaze, i } of blazes) {
      const entity = blaze.entities[i]!
      const id: number = entity
      const b = blaze.burning[i]!
      const row = byEntity.get(entity)
      if (!row) continue
      const fire = fires.fires.find((f) => f.id === b.fire)
      const left = b.left - RISK_TICKS
      if (left <= 0) {
        ruin(row, "burnt")
        lost.add(entity)
        if (fire) {
          if (row.batch.house !== undefined) fire.homes += 1
          else fire.buildings += 1
        }
        continue
      }
      blaze.burning[i] = { ...b, left }
      const tile = tileOf(row)
      const neighbour = random.pick(rows.filter((e) => idOf(e) !== id && !burning(e) && !ignited.has(idOf(e)) && !lost.has(idOf(e)) && near(tileOf(e), tile, 1)))
      if (!neighbour) continue
      const chance = risk.fire.catches + (risk.fire.spread * neighbour.batch.risk[neighbour.i]!.fire) / RISK_MAX
      if (random.next() < chance) {
        commands.insert(idOf(neighbour), [Burning, { left: risk.fire.burns, fire: b.fire }])
        ignited.set(idOf(neighbour), b.fire)
      }
    }

    // Firefighters run from the nearest fire watch to every blaze no one is running to.
    const out = new Map<number, number>()
    const crewed = new Set<number>()
    for (const { count, home, rescue } of queries.crews.each())
      for (let i = 0; i < count; i++) {
        out.set(home[i]!, (out.get(home[i]!) ?? 0) + 1)
        if (!rescue[i]!.back) crewed.add(rescue[i]!.target)
      }
    const watches = byId(queries.watches.each()).filter(({ batch, i }) => batch.service[i]!.service === "fire" && batch.staff[i]!.assigned > 0)
    const burningNow = [...blazes.map(({ batch, i }) => batch.entities[i]! as number), ...ignited.keys()].filter((id) => !lost.has(id))
    for (const id of burningNow) {
      if (crewed.has(id)) continue
      const target = byEntity.get(id)
      if (!target) continue
      const goal = doors(grid, tileOf(target))
      let best: { readonly watch: (typeof watches)[number]; readonly roads: ReturnType<typeof reach>; readonly cell: Point; readonly distance: number } | null = null
      for (const station of watches) {
        const { batch: watch, i } = station
        // A fire brigade sends more (see `Upgrade.crews`).
        const sends = upgradeAt(kinds.firewatch, watch.upgraded?.[i]!.level ?? 0)?.crews ?? risk.fire.crews
        if ((out.get(watch.entities[i]!) ?? 0) >= sends) continue
        const starts = doors(grid, watch.tile[i]!)
        if (starts.length === 0) continue
        const roads = reach(grid, starts)
        const found = nearest(roads, goal)
        if (found && (best === null || found.distance < best.distance)) best = { watch: station, roads, ...found }
      }
      if (!best) continue
      const draft = Game.Command.spawn(
        [Figure, { role: "walker", color: 0xc4523f }],
        [Route, { cells: pathTo(best.roads, best.cell), index: 0, step: 0 }],
        [Rescue, { target: Game.Entity.handle(idOf(target), Tile), back: false }]
      )
      const station = best.watch.batch.entities[best.watch.i]!
      commands.spawn(Game.Command.relate(draft, WalkerOf, station))
      out.set(station, (out.get(station) ?? 0) + 1)
    }

    // A fire with nothing left burning is over: the news says what it took.
    const stillBurning = new Set<number>()
    for (const { count, entities, burning: fire } of queries.blazes.each()) for (let i = 0; i < count; i++) if (!lost.has(entities[i]!)) stillBurning.add(fire[i]!.fire)
    for (const f of ignited.values()) stillBurning.add(f)
    const over = fires.fires.filter((f) => !stillBurning.has(f.id))
    for (const f of over) {
      news({ _tag: "fireOver", place: where(f), homes: f.homes, buildings: f.buildings }, { x: f.x, y: f.y })
    }
    resources.fires.set({ fires: fires.fires.filter((f) => stillBurning.has(f.id)), next: fires.next })
  }
)
