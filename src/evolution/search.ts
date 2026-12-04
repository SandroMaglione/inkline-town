import { mutate, randomGenome, randomStream, recombine } from "./genome.ts"
import { genomeKey, readGenome, type Genome } from "../game/rules/delivery-program.ts"
import { benchmark, protocol, simulateLogistics, validateDiscovery } from "../science/logistics.ts"

export interface Invention {
  readonly id: number
  readonly generation: number
  readonly mechanism: "generated" | "mutated" | "recombined" | "inherited"
  readonly parents: readonly number[]
  readonly genome: Genome
  readonly trainingScore: number
}

export const populationSize = 24
const eliteSize = 8

export function discover(options: { seed: number; generations: number; inherited?: readonly Genome[] }) {
  const { seed, generations, inherited = [] } = options
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Seed must be a 32-bit unsigned integer")
  if (!Number.isInteger(generations) || generations < 1 || generations > 100) throw new Error("Generations must be between 1 and 100")
  if (inherited.length > eliteSize) throw new Error("At most eight inherited genomes can be imported")

  const random = randomStream(seed)
  const scenarios = benchmark("training")
  const registry: Invention[] = []
  const known = new Set<string>()
  const register = (genome: Genome, generation: number, mechanism: Invention["mechanism"], parents: readonly number[]) => {
    const key = genomeKey(genome)
    if (known.has(key)) return
    known.add(key)
    registry.push({ id: registry.length + 1, generation, mechanism, parents, genome,
      trainingScore: scenarios.reduce((sum, world) => sum + simulateLogistics(world, genome).score, 0) })
  }

  for (const genome of inherited) register(readGenome(genome), 0, "inherited", [])
  while (registry.length < populationSize) register(randomGenome(random), 0, "generated", [])

  const top = () => [...registry].sort((left, right) =>
    right.trainingScore - left.trainingScore || left.id - right.id).slice(0, eliteSize)
  for (let generation = 1; generation <= generations; generation++) {
    const elite = top()
    for (let attempt = 0; attempt < populationSize; attempt++) {
      const parent = elite[random(elite.length)]!
      if (attempt % 3 === 0) {
        const donor = elite.filter(invention => invention.id !== parent.id)[random(elite.length - 1)]!
        register(recombine(parent.genome, donor.genome, random), generation, "recombined", [parent.id, donor.id])
      } else {
        register(mutate(parent.genome, random), generation, "mutated", [parent.id])
      }
    }
  }

  const champion = top()[0]!
  return { protocol, seed, generations, registry, champion, validation: validateDiscovery(champion.genome) }
}
