import { Effect } from "effect"
import { goodIds, type GoodId } from "../game/content/index.ts"
import { headless, type Snapshot } from "../game/headless.ts"
import { resolveRules } from "../game/rules/config.ts"
import { loadText, World } from "../platform/save.ts"
import { readGenome, type Genome } from "../game/rules/delivery-program.ts"
import { validateDiscovery } from "../science/logistics.ts"

const initialCharter = { size: "small", land: "fair", term: 45, seed: 1 } as const

function measure(snapshot: Snapshot) {
  const stocks = Object.fromEntries(goodIds.map(good => [good, 0]))
  const inTransit = Object.fromEntries(goodIds.map(good => [good, 0]))
  const errands: { id: number; target: number; good: GoodId; count: number; back: boolean }[] = []
  for (const { components, id } of snapshot.entities) {
    const inventory = components["Town/Inventory"]
    if (inventory) for (const good of goodIds) stocks[good]! += inventory.stock[good]
    const errand = components["Town/Errand"]
    if (errand) {
      inTransit[errand.good]! += errand.count
      errands.push({ id, target: errand.target, good: errand.good, count: errand.count, back: errand.back })
    }
  }
  const census: { settlers: number; citizens: number } = snapshot.resources["Town/Census"]
  return { tick: snapshot.resources["Town/Time"].step, residents: census.settlers + census.citizens,
    coins: snapshot.resources["Town/Treasury"].coins, pantry: snapshot.resources["Town/Pantry"], stocks, inTransit, errands }
}

/** A campaign imports a regular Inkline save. Both arms start from that exact world and RNG state. */
export function trialTown(text: string, value: unknown, seconds: number) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 1800) throw new Error("Seconds must be an integer between 1 and 1800")
  const genome = readGenome(value)
  const validation = validateDiscovery(genome)
  if (!validation.approved) throw new Error("Genome did not pass independent validation")

  const run = (policy?: Genome) => {
    const town = headless(initialCharter, { rules: resolveRules([], policy) })
    Effect.runSync(loadText(text).pipe(Effect.provideService(World, {
      snapshot: () => town.runtime.snapshot(),
      restore: world => {
        const result = town.runtime.restore(world)
        return result.ok ? null : JSON.stringify(result.error)
      },
      title: () => "CIV Genesis V7"
    })))
    const initial = measure(town.snapshot())
    town.run(seconds)
    const world = town.snapshot()
    return { initial, final: measure(world), world }
  }
  const baseline = run()
  const candidate = run(genome)
  return { seconds, genome, validation, baseline, candidate }
}
