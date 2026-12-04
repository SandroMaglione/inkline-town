import { randomStream } from "../evolution/genome.ts"
import type { Genome } from "../game/rules/delivery-program.ts"
import { evolvedDelivery, preferDelivery, type DeliveryCandidate } from "../game/rules/transport.ts"
import { transport } from "../game/rules/config.ts"

export const protocol = "genesis-logistics-1"
const rounds = 120
const shelfCapacity = 12

interface Scenario {
  readonly seed: number
  readonly distances: readonly number[]
  readonly intake: readonly number[]
  readonly demand: readonly (readonly number[])[]
  readonly carriers: number
  readonly shelfLife: number
}

function scenario(seed: number, profile: number): Scenario {
  const random = randomStream(seed)
  const markets = 3 + random(3)
  return {
    seed,
    distances: Array.from({ length: markets }, () => 1 + random(4 + profile * 3)),
    intake: Array.from({ length: rounds }, () => 1 + random(5)),
    demand: Array.from({ length: rounds }, () => Array.from({ length: markets }, () => random(100) < 20 + profile * 8 ? 1 + random(2) : 0)),
    carriers: 3 + profile,
    shelfLife: 8 + profile * 3
  }
}

type Lot = { count: number; readonly expires: number }
type Trip = { readonly market: number; readonly arrives: number; readonly returns: number; cargo: Lot[] }
type MarketCandidate = DeliveryCandidate & { readonly market: number; readonly demand: number }

export type Metrics = ReturnType<typeof simulateLogistics>

export function simulateLogistics(scenario: Scenario, genome?: Genome) {
  const prefer = genome ? evolvedDelivery(genome) : preferDelivery
  const markets = scenario.distances.map((): Lot[] => [])
  let stock: Lot[] = []
  let trips: Trip[] = []
  let supplied = 0
  let consumed = 0
  let lost = 0
  let unmet = 0
  let travelled = 0
  const total = (lots: readonly Lot[]) => lots.reduce((sum, lot) => sum + lot.count, 0)

  const expire = (lots: Lot[], round: number) => lots.filter(lot => {
    if (lot.expires > round) return true
    lost += lot.count
    return false
  })

  const take = (lots: Lot[], count: number) => {
    const result: Lot[] = []
    while (count > 0 && lots.length > 0) {
      const lot = lots[0]!
      const amount = Math.min(count, lot.count)
      result.push({ expires: lot.expires, count: amount })
      count -= amount
      lot.count -= amount
      if (lot.count === 0) lots.shift()
    }
    return result
  }

  for (let round = 0; round < rounds; round++) {
    stock = expire(stock, round)
    const intake = scenario.intake[round]!
    supplied += intake
    stock.push({ count: intake, expires: round + scenario.shelfLife })
    for (const trip of trips) {
      trip.cargo = expire(trip.cargo, round)
      if (trip.arrives !== round) continue
      const shelf = markets[trip.market]!
      shelf.push(...trip.cargo)
      shelf.sort((left, right) => left.expires - right.expires)
      trip.cargo = []
    }
    trips = trips.filter(trip => trip.returns > round)

    for (const [market, lots] of markets.entries()) {
      const shelf = expire(lots, round)
      markets[market] = shelf
      const requested = scenario.demand[round]![market]!
      const served = total(take(shelf, requested))
      consumed += served
      unmet += requested - served
    }

    for (let carrier = trips.length; carrier < scenario.carriers && stock.length > 0; carrier++) {
      let best: MarketCandidate | null = null
      for (const [market, distance] of scenario.distances.entries()) {
        const incoming = trips.reduce((sum, trip) => sum + (trip.market === market ? total(trip.cargo) : 0), 0)
        const fill = total(markets[market]!) + incoming
        const demand = shelfCapacity - fill
        if (demand <= 0) continue
        const candidate = { market, site: false, distance, demand, fill: fill / shelfCapacity }
        if (prefer(candidate, best)) best = candidate
      }
      if (!best) break
      trips.push({ market: best.market, arrives: round + best.distance, returns: round + 2 * best.distance,
        cargo: take(stock, Math.min(transport.load, best.demand)) })
      travelled += 2 * best.distance
    }
  }
  const remaining = total(stock) + markets.reduce((sum, shelf) => sum + total(shelf), 0) +
    trips.reduce((sum, trip) => sum + total(trip.cargo), 0)
  return { supplied, consumed, lost, remaining, unmet, travelled, score: 8 * consumed - lost - travelled }
}

export function benchmark(split: "training" | "validation") {
  const random = randomStream(split === "training" ? 0xa918ce : 0x219a9f)
  return Array.from({ length: split === "training" ? 12 : 24 }, (_, index) =>
    scenario(random(0x100000000), index % 3))
}

export function compare(genome: Genome, split: "training" | "validation") {
  return benchmark(split).map((world, index) => {
    const baseline = simulateLogistics(world)
    const candidate = simulateLogistics(world, genome)
    return { seed: world.seed, profile: index % 3, baseline, candidate, improvement: candidate.score - baseline.score }
  })
}

export function validateDiscovery(genome: Genome) {
  const trials = compare(genome, "validation")
  const improvement = trials.reduce((sum, trial) => sum + trial.improvement, 0)
  const additionalMeals = trials.reduce((sum, trial) => sum + trial.candidate.consumed - trial.baseline.consumed, 0)
  const byProfile = [0, 1, 2].map(profile => trials.filter(trial => trial.profile === profile)
    .reduce((sum, trial) => sum + trial.improvement, 0))
  return { approved: improvement > 0 && additionalMeals > 0 && byProfile.every(score => score >= 0),
    improvement, additionalMeals, byProfile, trials }
}
