/**
 * Saving and loading (`src/platform/save.ts`) against a real headless town and
 * storage in a map: every way a load can go, and that a failed one leaves
 * the town as it was.
 */
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { Effect } from "effect"

import { en, say } from "../src/i18n/index.ts"
import { describe, load, loadLatest, loadText, memoryStorage, read, save, SAVE_FORMAT, SAVE_VERSION, Storage, World, type LoadError } from "../src/platform/save.ts"
import { headless, type Headless } from "../src/game/headless.ts"

const worldOf = (town: Headless): World["Service"] => ({
  snapshot: () => ({ ok: true, value: town.snapshot() }),
  restore: (data) => {
    try {
      town.restore(data)
      return null
    } catch (cause) {
      return cause instanceof Error ? cause.message : String(cause)
    }
  },
  title: () => "a test town"
})

/**
 * The world as it plays: everything but the counter new entity ids come
 * from, which a load sets to the save's, and which nothing in the town reads.
 */
const playing = (town: Headless) => {
  const { nextEntity: _, ...world } = town.snapshot()
  return JSON.stringify(world)
}

const setup = () => {
  const town = headless({ size: "small", term: 45, land: "fair", seed: 5 })
  const storage = memoryStorage()
  const run = <A, E>(program: Effect.Effect<A, E, Storage | World>) =>
    Effect.runSync(Effect.result(program.pipe(Effect.provideService(Storage, storage), Effect.provideService(World, worldOf(town)))))
  return { town, storage, run }
}

const failure = <A>(result: { _tag: "Success"; success: A } | { _tag: "Failure"; failure: LoadError }) => {
  assert.equal(result._tag, "Failure")
  return (result as { failure: LoadError }).failure
}

test("a saved town loads back as it was", () => {
  const { town, run } = setup()
  town.run(30)
  const saved = run(save("manual"))
  assert.equal(saved._tag, "Success")
  const before = playing(town)
  town.run(30)
  assert.notEqual(playing(town), before)
  assert.equal(run(load("manual"))._tag, "Success")
  assert.equal(playing(town), before)
})

test("nothing saved", () => {
  const { run } = setup()
  assert.equal(failure(run(load("manual")))._tag, "NothingSaved")
  assert.equal(failure(run(load("auto")))._tag, "NothingSaved")
})

test("a file that is not a save is unreadable", () => {
  const { storage, run } = setup()
  storage.set("inkline-town/save/manual", "{ not json")
  assert.equal(failure(run(load("manual")))._tag, "Unreadable")
  storage.set("inkline-town/save/manual", JSON.stringify({ format: SAVE_FORMAT, version: SAVE_VERSION, slot: "manual" }))
  assert.equal(failure(run(load("manual")))._tag, "Unreadable")
})

test("a save from another version is refused by name", () => {
  const { storage, run } = setup()
  storage.set("inkline-town/save/manual", JSON.stringify({ format: SAVE_FORMAT, version: 1, slot: "manual", savedAt: 0, title: "", world: {} }))
  const error = failure(run(load("manual")))
  assert.equal(error._tag, "WrongVersion")
})

test("a world the simulation refuses leaves the town untouched", () => {
  const { town, storage, run } = setup()
  town.run(10)
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  file.world.resources["Town/Treasury"] = { coins: "lots" }
  storage.set("inkline-town/save/manual", JSON.stringify(file))
  town.run(10)
  const before = JSON.stringify(town.snapshot())
  assert.equal(failure(run(load("manual")))._tag, "Rejected")
  assert.equal(JSON.stringify(town.snapshot()), before, "a refused load changes nothing, not even the id counter")
})

test("a storage that will not take the save says so", () => {
  const { town } = setup()
  const full: Storage["Service"] = {
    get: () => null,
    set: () => {
      throw new Error("the storage is full")
    }
  }
  const result = Effect.runSync(Effect.result(save("auto").pipe(Effect.provideService(Storage, full), Effect.provideService(World, worldOf(town)))))
  assert.equal(result._tag, "Failure")
  assert.equal((result as { failure: { _tag: string } }).failure._tag, "StorageFailed")
})

test("a world that cannot be saved says so, and writes nothing", () => {
  const { storage } = setup()
  const unsaveable: World["Service"] = { snapshot: () => ({ ok: false, error: { _tag: "UnencodableResource", name: "Town/Treasury" } }), restore: () => null, title: () => "" }
  const result = Effect.runSync(Effect.result(save("manual").pipe(Effect.provideService(Storage, storage), Effect.provideService(World, unsaveable))))
  assert.equal(result._tag, "Failure")
  const error = (result as { failure: Parameters<typeof describe>[0] }).failure
  assert.equal(error._tag, "Unsaveable")
  assert.match(say(en.page.save.trouble, describe(error)), /Could not save the town/)
  assert.equal(storage.files.size, 0)
})

/**
 * A snapshot's world, keys sorted, without its format and game versions: what plays.
 * Ritmo 0.23 saves the next states queued for the next marker (`nextStates`); with none
 * queued it is `{}`, which the world played on 0.9 had no field for. Ritmo 0.28 stamps the
 * saved shape's fingerprint (`schema`, see `saves` in `schema.ts`): a format stamp, not play.
 */
const fingerprint = (world: object) => {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value) ? value.map(canonical)
    : value !== null && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical((value as Record<string, unknown>)[k])]))
    : value
  const { version: _, gameVersion: __, schema: ___, ...rest } = world as { version: unknown; gameVersion: unknown; schema?: unknown; nextStates?: object }
  if (rest.nextStates !== undefined && Object.keys(rest.nextStates).length === 0) delete rest.nextStates
  return createHash("sha1").update(JSON.stringify(canonical(rest))).digest("hex")
}

test("a save the game wrote on Ritmo 0.9 (save version 10, snapshot format 2) loads and plays on as it did", () => {
  // Saved after 90 s of a small, fair town (seed 5); the fingerprint is that town 30 s later, played on Ritmo 0.9,
  // but for what save version 12 tells as data: the term's `reason` ("none", not ""), and the chronicle's one line,
  // carried as a `legacy` event with the words it was written in. Everything else is the world as 0.9 played it
  // (its fingerprint without those two fields is the same before and after that change).
  const text = readFileSync(new URL("./fixtures/save-v10-ritmo-0.9.json", import.meta.url), "utf8")
  assert.equal(JSON.parse(text).version, 10)
  const { town } = setup()
  const loaded = Effect.runSync(Effect.result(loadText(text).pipe(Effect.provideService(World, worldOf(town)))))
  assert.equal(loaded._tag, "Success")
  town.run(30)
  assert.equal(fingerprint(town.snapshot()), "bd9a2f95783ad2c612e639ab228eebf4d3367bcb")
})

test("a save the game wrote on Ritmo 0.23 (save version 12, snapshot format 3) loads as it was saved and plays on as it did", () => {
  // Written by the game on Ritmo 0.23.0 through `save("manual")`: the sensible bot's small, fair town (seed 1000) at
  // minute 20, with one home's fire risk set just below the top so a fire broke out, saved two seconds later, with a
  // firefighter running to it (`Town/Rescue`), carriers on errands (`Town/Errand`), both holding a saved handle, and
  // market walkers out. The fingerprints are that town as 0.23 had it at the save and 30 s later. It carries no
  // `schema` stamp (0.28 writes one), so the pinned `Snapshot.migrations` fingerprint does not apply to it.
  const text = readFileSync(new URL("./fixtures/save-v12-ritmo-0.23.json", import.meta.url), "utf8")
  const file = JSON.parse(text)
  assert.equal(file.version, 12)
  assert.equal(file.world.version, 3)
  assert.equal("schema" in file.world, false)
  for (const name of ["Town/Rescue", "Town/Burning", "Town/Errand", "Town/Roam"]) {
    assert(file.world.entities.some((e: { components: Record<string, unknown> }) => name in e.components), `the save holds no ${name}`)
  }
  const { town } = setup()
  const loaded = Effect.runSync(Effect.result(loadText(text).pipe(Effect.provideService(World, worldOf(town)))))
  assert.equal(loaded._tag, "Success")
  const { schema, ...world } = town.snapshot()
  assert.equal(typeof schema, "string", "a save written now carries the saved shape's fingerprint")
  assert.deepEqual(world, file.world, "the loaded world is the saved world, every entity, relation and resource")
  assert.equal(fingerprint(town.snapshot()), "a67ccf6bfa339be4f7b870b2430cfe04bb1e76de")
  town.run(30)
  assert.equal(fingerprint(town.snapshot()), "ee7b33618621c20108e482b6f96ef7c7686c3b84")
})

test("a save from before files had envelopes still loads", () => {
  const { town, storage, run } = setup()
  town.run(10)
  storage.set("town/save/charter", JSON.stringify(town.snapshot()))
  const before = playing(town)
  town.run(10)
  assert.equal(run(load("manual"))._tag, "Success")
  assert.equal(playing(town), before)
})

test("loading takes the newer of the mayor's save and the autosave", () => {
  const { town, storage, run } = setup()
  run(save("manual"))
  town.run(20)
  run(save("auto"))
  const auto = JSON.parse(storage.get("inkline-town/save/auto")!)
  const manual = JSON.parse(storage.get("inkline-town/save/manual")!)
  storage.set("inkline-town/save/manual", JSON.stringify({ ...manual, savedAt: 1000 }))
  storage.set("inkline-town/save/auto", JSON.stringify({ ...auto, savedAt: 2000 }))
  const loaded = run(loadLatest)
  assert.equal(loaded._tag, "Success")
  assert.equal((loaded as { success: { slot: string } }).success.slot, "auto")
  storage.set("inkline-town/save/manual", JSON.stringify({ ...manual, savedAt: 3000 }))
  assert.equal((run(loadLatest) as { success: { slot: string } }).success.slot, "manual")
  assert.equal(run(read("auto"))._tag, "Success")
})

test("loading uses the newest stored file even when it came from another slot", () => {
  const { town, storage, run } = setup()
  run(save("auto"))
  const older = JSON.parse(storage.get("inkline-town/save/auto")!)
  town.run(20)
  run(save("auto"))
  const imported = JSON.parse(storage.get("inkline-town/save/auto")!)
  const before = playing(town)
  storage.set("inkline-town/save/auto", JSON.stringify({ ...older, savedAt: 1000 }))
  storage.set("inkline-town/save/manual", JSON.stringify({ ...imported, savedAt: 2000 }))
  town.run(20)
  const loaded = run(loadLatest)
  assert.equal(loaded._tag, "Success")
  assert.equal(playing(town), before)
  if (loaded._tag === "Success") assert.equal(loaded.success.slot, "manual")
})

test("a town saved before the guide loads, with the guide from its start", () => {
  const { town, storage, run } = setup()
  town.run(10)
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  delete file.world.resources["Town/Guide"]
  storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 6 }))
  assert.equal(run(load("manual"))._tag, "Success")
  assert.deepEqual(town.snapshot().resources["Town/Guide"], { done: [], off: false })
})

test("a town saved complete, before terms followed one another, loads as a town playing on", () => {
  const { town, storage, run } = setup()
  town.run(10)
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  const { term: _t, began: _b, rank: _r, ...fate } = file.world.resources["Town/Fate"]
  file.world.resources["Town/Fate"] = { ...fate, state: "won", reason: "The town is complete.", governing: false, won: -1 }
  storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 7 }))
  assert.equal(run(load("manual"))._tag, "Success")
  const loaded = town.snapshot().resources["Town/Fate"]
  assert.equal(loaded.state, "playing")
  assert.equal(loaded.reason, "none")
  assert.equal(loaded.rank, 2)
  assert.equal(loaded.term, 1)
  assert.equal(loaded.began, 0)
  assert.equal("governing" in loaded, false)
})

test("a town saved mid-term, before ranks, loads as a hamlet", () => {
  const { town, storage, run } = setup()
  town.run(10)
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  const { term: _t, began: _b, rank: _r, ...fate } = file.world.resources["Town/Fate"]
  file.world.resources["Town/Fate"] = { ...fate, governing: false, won: -1 }
  storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 7 }))
  assert.equal(run(load("manual"))._tag, "Success")
  const loaded = town.snapshot().resources["Town/Fate"]
  assert.equal(loaded.state, "playing")
  assert.equal(loaded.rank, 0)
})

/** A save as version 8 wrote it: no furniture anywhere, and no trade load for it. */
const beforeFurniture = (world: Record<string, any>) => {
  const strip = (v: unknown): unknown =>
    Array.isArray(v) ? v.filter((x) => x !== "furniture").map(strip)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "furniture").map(([k, x]) => [k, strip(x)]))
    : v
  return strip(world)
}

test("a town saved before furniture loads with none of it, and stores and markets that take it", () => {
  const { town, storage, run } = setup()
  const hall = town.snapshot().entities.find((e) => e.components["Town/TownHall"])!.components["Town/Tile"]
  // A street off the hall's ring road, homes along it, and a market and sawmill on its far side.
  town.edit(
    { type: "roads", cells: [4, 5, 6, 7, 8, 9, 10, 11].map((dx) => ({ x: hall.x + dx, y: hall.y + 1 })) },
    { type: "homes", cells: [5, 6, 7, 8].map((dx) => ({ x: hall.x + dx, y: hall.y + 2 })) },
    { type: "building", kind: "market", cell: { x: hall.x + 4, y: hall.y - 1 }, open: false },
    { type: "building", kind: "sawmill", cell: { x: hall.x + 6, y: hall.y - 1 }, open: false }
  )
  town.run(120)
  const before = town.snapshot()
  const kinds = new Set(before.entities.map((e) => e.components["Town/Building"]?.kind))
  for (const k of ["market", "sawmill"]) assert(kinds.has(k), `no ${k} was built`)
  assert(before.entities.some((e) => e.components["Town/House"] && !e.components["Town/Site"]), "no home stands")
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  const old = beforeFurniture(file.world) as typeof file.world
  assert.equal(JSON.stringify(old).includes("furniture"), false)
  storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 8, world: old }))
  town.run(30)
  assert.equal(run(load("manual"))._tag, "Success")
  // With no furniture yet made, the carried town is the town as it was saved: furniture at its first price, too.
  const { nextEntity: _, ...world } = before
  assert.deepEqual(JSON.parse(playing(town)), world)
  const accepts = (kind: string) => town.snapshot().entities.find((e) => e.components["Town/Building"]?.kind === kind)!.components["Town/Inventory"].accepts
  assert(accepts("market").includes("furniture"))
  assert(accepts("townhall").includes("furniture"))
  assert.equal(accepts("sawmill").includes("furniture"), false)
})

test("a finer home saved before homes paid to rise keeps its rebuilding", () => {
  const { town, storage, run } = setup()
  const hall = town.snapshot().entities.find((e) => e.components["Town/TownHall"])!.components["Town/Tile"]
  town.edit({ type: "homes", cells: [{ x: hall.x + 4, y: hall.y }, { x: hall.x + 4, y: hall.y + 1 }] })
  town.run(60)
  town.change((s) => {
    for (const [i, e] of s.entities.filter((e) => e.components["Town/House"] && !e.components["Town/Site"]).entries()) e.components["Town/House"].tier = i === 0 ? 2 : 3
  })
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 8, world: beforeFurniture(file.world) }))
  assert.equal(run(load("manual"))._tag, "Success")
  const rebuilt = town.snapshot().entities.filter((e) => e.components["Town/House"]).map((e) => [e.components["Town/House"].tier, e.components["Town/Rebuilt"]?.tier])
  assert.deepEqual(rebuilt.sort(), [[2, 2], [3, 3]])
})

test("a town saved when the chronicle was prose keeps its lines as they were written, and its term's end as data", () => {
  const { town, storage, run } = setup()
  town.run(10)
  run(save("manual"))
  const file = JSON.parse(storage.get("inkline-town/save/manual")!)
  // As version 11 saved it: each line of the chronicle in words, and the reason a term ended as its sentence.
  const lines = [
    { tick: 0, text: "Founded on medium, fair land, for a term of 60 minutes.", alarm: false, at: null },
    { tick: 600, text: "Fire on Mill Lane!", alarm: true, at: { x: 3, y: 4 } }
  ]
  const ends = { "Bankrupt: the crown has taken the treasury out of the mayor's hands.": "bankrupt", "Revolt: the town has turned the mayor out.": "revolt", "Abandoned: the people have left the town.": "abandoned", "Dismissed: the crown has replaced a mayor who left 3 of its requests unanswered.": "dismissed", "Term 2 is over; the village stands.": "over", "": "none" }
  for (const [said, reason] of Object.entries(ends)) {
    const fate = { ...file.world.resources["Town/Fate"], state: reason === "none" ? "playing" : reason === "over" ? "over" : "lost", reason: said }
    const world = { ...file.world, resources: { ...file.world.resources, "Town/Chronicle": { lines }, "Town/Fate": fate } }
    storage.set("inkline-town/save/manual", JSON.stringify({ ...file, version: 11, world }))
    assert.equal(run(load("manual"))._tag, "Success", said)
    const loaded = town.snapshot().resources
    assert.equal(loaded["Town/Fate"].reason, reason)
    assert.deepEqual(loaded["Town/Chronicle"].lines, lines.map(({ text, ...line }) => ({ ...line, event: { _tag: "legacy", text } })))
  }
})
