import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "./assumptions";
import { bivalencePointForCoverage, sweepBivalencePoint } from "./sweep";
import { FLAT_PROFILES, SAMPLE_BUILDING, syntheticClimate } from "./testFixtures";

const points = sweepBivalencePoint(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, defaultAssumptions(), { fromC: -10, toC: 8, stepK: 2 });

describe("bivalence point sweep", () => {
  it("returns one point per step including both ends", () => {
    expect(points.map((p) => p.bivalencePointC)).toEqual([-10, -8, -6, -4, -2, 0, 2, 4, 6, 8]);
  });

  it("shrinks the heat pump and its coverage as the bivalence point gets warmer (monotonic)", () => {
    for (let i = 1; i < points.length; i++) {
      expect(points[i].hpRatedKw).toBeLessThan(points[i - 1].hpRatedKw);
      expect(points[i].coverage).toBeLessThanOrEqual(points[i - 1].coverage);
      expect(points[i].boilerHeatKwh).toBeGreaterThanOrEqual(points[i - 1].boilerHeatKwh);
    }
  });

  it("finds the smallest heat pump that still reaches a target coverage", () => {
    const best = bivalencePointForCoverage(points, 0.9);
    expect(best).not.toBeNull();
    expect(best?.coverage).toBeGreaterThanOrEqual(0.9);
    const warmer = points.find((p) => p.bivalencePointC === (best?.bivalencePointC ?? 0) + 2);
    if (warmer) expect(warmer.coverage).toBeLessThan(0.9);
  });

  it("returns null when no point reaches the target and rejects a bad range", () => {
    expect(bivalencePointForCoverage(points, 1.01)).toBeNull();
    expect(() => sweepBivalencePoint(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, defaultAssumptions(), { fromC: 5, toC: 0, stepK: 1 })).toThrow(RangeError);
  });
});
