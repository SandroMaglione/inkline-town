import { constants, features, operators, readGenome, type Genome } from "../game/rules/delivery-program.ts"

export function randomStream(seed: number) {
  let state = seed >>> 0
  return (limit: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * limit)
  }
}

export type Random = ReturnType<typeof randomStream>

export function randomGenome(random: Random, depth = 3): Genome {
  if (depth > 1 && random(4) !== 0) {
    return { kind: "binary", op: operators[random(operators.length)]!,
      left: randomGenome(random, depth - 1), right: randomGenome(random, depth - 1) }
  }
  if (random(4) === 0) return { kind: "constant", value: constants[random(constants.length)]! }
  return { kind: "feature", name: features[random(features.length)]! }
}

function subtrees(genome: Genome): Genome[] {
  return genome.kind === "binary" ? [genome, ...subtrees(genome.left), ...subtrees(genome.right)] : [genome]
}

function replace(genome: Genome, target: Genome, branch: Genome): Genome {
  if (genome === target) return branch
  if (genome.kind !== "binary") return genome
  return { ...genome, left: replace(genome.left, target, branch), right: replace(genome.right, target, branch) }
}

export function recombine(parent: Genome, donor: Genome, random: Random): Genome {
  const recipientBranches = subtrees(parent)
  const donorBranches = subtrees(donor)
  const child = replace(parent, recipientBranches[random(recipientBranches.length)]!, donorBranches[random(donorBranches.length)]!)
  try {
    return readGenome(child)
  } catch {
    return parent
  }
}

export const mutate = (genome: Genome, random: Random): Genome => recombine(genome, randomGenome(random), random)
