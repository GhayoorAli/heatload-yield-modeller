import type { Assumptions } from "./assumptions";
import type { BuildingSpec } from "./building";
import { simulate, type Climate, type Profiles } from "./simulate";

export interface SweepPoint {
  bivalencePointC: number;
  hpRatedKw: number;
  coverage: number;
  jaz: number | null;
  boilerHeatKwh: number;
}

/**
 * Re-simulates the building for a range of bivalence points (all else equal), to show
 * the trade-off between heat pump size and the share of heat it covers.
 */
export function sweepBivalencePoint(building: BuildingSpec, climate: Climate, profiles: Profiles, a: Assumptions, range: { fromC: number; toC: number; stepK: number }): SweepPoint[] {
  if (range.stepK <= 0 || range.toC < range.fromC) throw new RangeError("Sweep range must ascend with a positive step");
  const points: SweepPoint[] = [];
  for (let t = range.fromC; t <= range.toC + 1e-9; t += range.stepK) {
    const r = simulate(building, climate, profiles, { ...a, bivalencePointC: t }).annual;
    points.push({ bivalencePointC: t, hpRatedKw: r.hpRatedKw, coverage: r.coverage, jaz: r.jaz, boilerHeatKwh: r.boilerHeatKwh });
  }
  return points;
}

/** Warmest bivalence point (smallest heat pump) that still reaches the target coverage; null if none does. */
export function bivalencePointForCoverage(points: readonly SweepPoint[], targetCoverage: number): SweepPoint | null {
  const reaching = points.filter((p) => p.coverage >= targetCoverage);
  return reaching.length ? reaching.reduce((best, p) => (p.bivalencePointC > best.bivalencePointC ? p : best)) : null;
}
