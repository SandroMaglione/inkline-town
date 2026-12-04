import { DIRS, isRoad } from "../world/grid.ts"
import type { GridValue } from "../schema.ts"
import type { Point } from "../world/iso.ts"
import { compileGenome, type Inputs } from "./delivery-program.ts"

/** Shared candidate enumeration; Random.pick selects uniformly from this list in the runtime. */
export const onwardRoads = (grid: GridValue, cell: Point, previous: Point | null): ReadonlyArray<Point> =>
  DIRS.map((d) => ({ x: cell.x + d.x, y: cell.y + d.y }))
    .filter((c) => isRoad(grid, c.x, c.y) && !(previous && c.x === previous.x && c.y === previous.y))

export interface DeliveryCandidate {
  readonly site: boolean; readonly distance: number; readonly fill?: number; readonly demand?: number
}

export type DeliveryPreference = (candidate: DeliveryCandidate, best: DeliveryCandidate | null) => boolean
/** Construction first; operating shelves with the lowest fill come next, then distance. */
export const preferDelivery = (candidate: DeliveryCandidate, best: DeliveryCandidate | null): boolean =>
  best === null || (candidate.site && !best.site) || (candidate.site === best.site &&
    (candidate.site ? candidate.distance < best.distance :
      (candidate.fill ?? 0) < (best.fill ?? 0) || ((candidate.fill ?? 0) === (best.fill ?? 0) && candidate.distance < best.distance)))

export function evolvedDelivery(genome: unknown): DeliveryPreference {
  const evaluate = compileGenome(genome)
  const score = (candidate: DeliveryCandidate) => {
    const demand = candidate.demand ?? 0
    const scarcity = 1 - Math.min(1, Math.max(0, candidate.fill ?? 0))
    const inputs: Inputs = {
      demand: demand / (demand + 4),
      urgency: scarcity * scarcity,
      scarcity,
      distance: (candidate.distance + 1) / (candidate.distance + 17)
    }
    return evaluate(inputs)
  }
  return (candidate, best) => {
    if (best === null || candidate.site || best.site) return preferDelivery(candidate, best)
    const difference = score(candidate) - score(best)
    return difference === 0 ? preferDelivery(candidate, best) : difference > 0
  }
}
