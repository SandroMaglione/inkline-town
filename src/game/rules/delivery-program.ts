export const features = ["demand", "urgency", "scarcity", "distance"] as const
export const operators = ["add", "subtract", "multiply", "divide", "min", "max"] as const
type Feature = typeof features[number]
type Operator = typeof operators[number]

export type Genome =
  | { readonly kind: "feature"; readonly name: Feature }
  | { readonly kind: "constant"; readonly value: number }
  | { readonly kind: "binary"; readonly op: Operator; readonly left: Genome; readonly right: Genome }

export type Inputs = Readonly<Record<Feature, number>>
export const maxDepth = 5
export const maxNodes = 31
export const constants = [-1, -0.5, 0, 0.5, 1, 2] as const

export function readGenome(value: unknown): Genome {
  let nodes = 0
  const visit = (node: unknown, depth: number): Genome => {
    if (++nodes > maxNodes || depth > maxDepth || typeof node !== "object" || node === null) {
      throw new Error("Invalid genome shape or execution budget exceeded")
    }
    const data = node as Record<string, unknown>
    if (data.kind === "feature" && features.includes(data.name as Feature)) {
      return { kind: "feature", name: data.name as Feature }
    }
    if (data.kind === "constant" && constants.includes(data.value as typeof constants[number])) {
      return { kind: "constant", value: data.value as number }
    }
    if (data.kind === "binary" && operators.includes(data.op as Operator)) {
      return { kind: "binary", op: data.op as Operator, left: visit(data.left, depth + 1), right: visit(data.right, depth + 1) }
    }
    throw new Error("Unknown genome instruction")
  }
  return visit(value, 1)
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const operations: Record<Operator, (left: number, right: number) => number> = {
  add: (left, right) => left + right,
  subtract: (left, right) => left - right,
  multiply: (left, right) => left * right,
  divide: (left, right) => Math.abs(right) < 0.01 ? 0 : left / right,
  min: Math.min,
  max: Math.max
}

/** Validate once and bind only arithmetic instructions over normalized scalar inputs. */
export function compileGenome(value: unknown): (input: Inputs) => number {
  const compile = (node: Genome): ((input: Inputs) => number) => {
    if (node.kind === "constant") return () => node.value
    if (node.kind === "feature") return input =>
      Number.isFinite(input[node.name]) ? clamp(input[node.name], 0, 1) : 0
    const left = compile(node.left)
    const right = compile(node.right)
    const operation = operations[node.op]
    return input => clamp(operation(left(input), right(input)), -16, 16)
  }
  return compile(readGenome(value))
}

export const genomeKey = (genome: Genome) => JSON.stringify(genome)
