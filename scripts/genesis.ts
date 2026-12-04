import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { parseArgs } from "node:util"
import { readGenome } from "../src/game/rules/delivery-program.ts"
import { discover } from "../src/evolution/search.ts"
import { protocol, validateDiscovery } from "../src/science/logistics.ts"
import { trialTown } from "../src/discovery/trial.ts"

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seed: { type: "string", default: "42" },
    generations: { type: "string", default: "12" },
    inherit: { type: "string", multiple: true },
    discovery: { type: "string" },
    save: { type: "string" },
    seconds: { type: "string", default: "60" },
    out: { type: "string" }
  }
})
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2))
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")
const output = (value: unknown) => {
  if (values.out) writeFileSync(values.out, JSON.stringify(value, null, 2) + "\n", { flag: "wx" })
  else print(value)
}
const loadDiscovery = (path: string) => {
  const text = readFileSync(path, "utf8")
  const archive = JSON.parse(text)
  if (archive?.protocol !== protocol) throw new Error("Unsupported discovery protocol")
  return { sha256: sha256(text), genome: readGenome(archive.champion?.genome) }
}
const [command] = positionals
if (positionals.length > 1) throw new Error("Expected one command")
switch (command) {
  case "discover": {
    const sources = (values.inherit ?? []).map(loadDiscovery)
    const result = discover({ seed: Number(values.seed), generations: Number(values.generations), inherited: sources.map(source => source.genome) })
    output({ ...result, sources })
    if (values.out) {
      const { approved, improvement, additionalMeals, byProfile } = result.validation
      print({ file: values.out, inventions: result.registry.length, champion: result.champion.id, approved, improvement, additionalMeals, byProfile })
    }
    break
  }
  case "validate": {
    if (!values.discovery) throw new Error("--discovery is required")
    const { genome } = loadDiscovery(values.discovery)
    output(validateDiscovery(genome))
    break
  }
  case "trial": {
    if (!values.discovery || !values.save) throw new Error("--discovery and --save are required")
    const source = loadDiscovery(values.discovery)
    const save = readFileSync(values.save, "utf8")
    const result = trialTown(save, source.genome, Number(values.seconds))
    output({ protocol, discoverySha256: source.sha256, initialSaveSha256: sha256(save), ...result })
    if (values.out) print({ file: values.out, baseline: result.baseline.final, candidate: result.candidate.final })
    break
  }
  case undefined:
  case "help":
    console.log(`CIV Genesis V7
  pnpm genesis discover [--seed 42] [--generations 12] [--inherit previous.json] [--out discovery.json]
  pnpm genesis validate --discovery discovery.json [--out validation.json]
  pnpm genesis trial --discovery discovery.json --save town.json [--seconds 60] [--out trial.json]`)
    break
  default:
    throw new Error(`Unknown command: ${command}`)
}
