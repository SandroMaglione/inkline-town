import assert from "node:assert/strict"
import { test } from "node:test"
import { compileGenome, genomeKey, maxDepth, readGenome, type Genome } from "../src/game/rules/delivery-program.ts"
import { discover } from "../src/evolution/search.ts"
import { benchmark, simulateLogistics, validateDiscovery } from "../src/science/logistics.ts"
import { evolvedDelivery, preferDelivery } from "../src/game/rules/transport.ts"
import { resolveRules } from "../src/game/rules/config.ts"
import { amounts, kinds, stepsOf } from "../src/game/content/index.ts"
import { headless } from "../src/game/headless.ts"
import { canPlace, GridBuilder } from "../src/game/world/grid.ts"
import { trialTown } from "../src/discovery/trial.ts"
import { SAVE_FORMAT, SAVE_VERSION } from "../src/platform/save.ts"

const zero = { kind: "constant", value: 0 } as const
const inverseScarcity = { kind: "binary", op: "subtract", left: zero, right: { kind: "feature", name: "scarcity" } } as const
const settings = { seed: 42, generations: 12 }
const charter = { size: "small", land: "fair", term: 45, seed: 11 } as const

test("the grammar rejects unknown instructions and oversized trees and protects division", () => {
  assert.throws(() => compileGenome({ kind: "call", name: "host" }), /instruction/)
  assert.throws(() => readGenome({ kind: "constant", value: Infinity }), /instruction/)
  let tree: Genome = zero
  for (let depth = 0; depth < maxDepth; depth++) tree = { kind: "binary", op: "add", left: tree, right: zero }
  assert.throws(() => readGenome(tree), /budget/)
  const run = compileGenome({ kind: "binary", op: "divide", left: { kind: "feature", name: "demand" }, right: zero })
  assert.equal(run({ demand: 1, scarcity: 0, urgency: 0, distance: 0.5 }), 0)
})

test("selection reproduces a structural invention and records unique, earlier ancestors", () => {
  const result = discover(settings)
  assert.deepEqual(discover(settings), result)
  const keys = new Set(result.registry.map(invention => genomeKey(invention.genome)))
  assert.equal(keys.size, result.registry.length)
  for (const invention of result.registry) {
    assert.deepEqual(readGenome(invention.genome), invention.genome)
    for (const parent of invention.parents) assert.ok(parent < invention.id)
  }
  assert.ok(result.registry.some(invention => invention.mechanism === "recombined"))
  assert.ok(result.champion.generation > 0)
  assert.equal(result.validation.approved, true)
  assert.equal(result.validation.trials.length, 24)

  const inherited = discover({ seed: 19, generations: 1, inherited: [result.champion.genome] })
  assert.equal(inherited.registry[0]?.mechanism, "inherited")
  assert.deepEqual(inherited.registry[0]?.genome, result.champion.genome)
})

test("holdout scenarios are separate, preserve food, and reject a baseline-equivalent program", () => {
  const training = new Set(benchmark("training").map(world => world.seed))
  const worlds = benchmark("validation")
  assert.ok(worlds.every(world => !training.has(world.seed)))
  assert.equal(validateDiscovery(zero).approved, false)
  for (const world of worlds) {
    for (const genome of [undefined, inverseScarcity]) {
      const metrics = simulateLogistics(world, genome)
      assert.equal(metrics.supplied, metrics.consumed + metrics.lost + metrics.remaining)
    }
  }
})

test("an evolved score changes shelf preference, retaining construction priority and deterministic ties", () => {
  const empty = { site: false, fill: 0, distance: 2, demand: 10 }
  const full = { site: false, fill: 0.6, distance: 5, demand: 4 }
  const site = { site: true, distance: 9 }
  const prefer = evolvedDelivery(inverseScarcity)
  assert.equal(preferDelivery(full, empty), false)
  assert.equal(prefer(full, empty), true)
  assert.equal(prefer(site, full), true)
  assert.equal(prefer(full, site), false)
  assert.equal(prefer({ ...site, distance: 1 }, site), true)
  assert.equal(evolvedDelivery(zero)(empty, full), preferDelivery(empty, full))
})

test("the dispatch system follows the policy and preserves the stock moved by a carrier", () => {
  const initial = headless(charter).snapshot()
  const grid = new GridBuilder(initial.resources["Town/Land"].mask)
  for (const { id, components } of initial.entities) {
    const tile = components["Town/Tile"]
    if (tile) grid.claim(tile, id, components["Town/Road"] ? "road" : "building")
  }
  const hall = initial.entities.find(entity => entity.components["Town/TownHall"])!
  const { x, y } = hall.components["Town/Tile"]
  const spots = [{ x: x + 4, y }, { x: x - 2, y }, { x, y: y + 4 }, { x, y: y - 2 }]
    .map(point => ({ ...point, size: 2 })).filter(tile => canPlace(grid.value(), tile))
  assert.ok(spots.length >= 2)
  const marketIds = [0, 6].map((fish, index) => {
    const id = initial.nextEntity++
    initial.entities.push({ id, components: {
      "Town/Tile": spots[index]!,
      "Town/Building": { kind: "market" },
      "Town/Status": "idle",
      "Town/Staff": { needed: 0, assigned: 0, apprentices: 0, nearby: 0 },
      "Town/Service": { service: "goods", interval: stepsOf(kinds.market.service!.seconds), cooldown: 100, range: kinds.market.service!.range },
      "Town/Inventory": { stock: amounts({ fish }), accepts: ["fish"], cap: kinds.market.holds!.cap }
    } })
    return id
  })
  hall.components["Town/Inventory"].stock = amounts({ fish: 4 })
  hall.components["Town/Carriers"].count = 1

  const dispatch = (genome?: Genome) => {
    const town = headless(charter, { rules: resolveRules([], genome) })
    town.restore(initial)
    town.run(0.1)
    const { entities } = town.snapshot()
    const errands = entities.flatMap(entity => entity.components["Town/Errand"] ? [entity.components["Town/Errand"]] : [])
    const stock = entities.reduce((total, entity) => total + (entity.components["Town/Inventory"]?.stock.fish ?? 0), 0)
    const cargo = errands.reduce((total, errand) => total + errand.count, 0)
    assert.equal(stock + cargo, 10)
    assert.equal(entities.find(entity => entity.id === hall.id)?.components["Town/Inventory"].stock.fish, 0)
    return marketIds.map(id => entities.find(entity => entity.id === id)?.components["Town/Inventory"].stock.fish)
  }
  assert.deepEqual(dispatch(), [4, 6])
  assert.deepEqual(dispatch(inverseScarcity), [0, 10])
})

test("town trials recompute admission, fork identical save states, and advance both arms", () => {
  const save = JSON.stringify({ format: SAVE_FORMAT, version: SAVE_VERSION, slot: "manual", title: "Genesis test",
    savedAt: 0, world: headless(charter).snapshot() })
  assert.throws(() => trialTown(save, zero, 1), /did not pass/)
  const genome = discover(settings).champion.genome
  const trial = trialTown(save, genome, 1)
  assert.deepEqual(trial.baseline.initial, trial.candidate.initial)
  assert.equal(trial.baseline.initial.residents, 0)
  assert.equal(trial.baseline.final.tick - trial.baseline.initial.tick, 60)
  assert.equal(trial.candidate.final.tick, trial.baseline.final.tick)
})
