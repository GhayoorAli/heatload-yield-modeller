import { describe, expect, it } from "vitest";
import { correlation, crossCheckWithGko, monthlyShares } from "./crossCheck";
import { FLAT_SHAPE } from "./testFixtures";

describe("GKO cross-check", () => {
  it("computes Pearson correlation", () => {
    expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(correlation([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1, 12);
    expect(correlation([1, 1, 1], [1, 2, 3])).toBeNull();
    expect(() => correlation([1], [1, 2])).toThrow(RangeError);
  });

  it("splits a flat year into monthly shares by days per month", () => {
    const shares = monthlyShares(FLAT_SHAPE);
    expect(shares.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(shares[1]).toBeCloseTo(28 / 365, 12);
  });

  it("reports a perfect match for identical shapes", () => {
    const heat = FLAT_SHAPE.map((_, h) => 1 + Math.cos((2 * Math.PI * h) / 8760));
    const total = heat.reduce((s, v) => s + v, 0);
    const check = crossCheckWithGko(heat, heat.map((v) => v / total));
    expect(check.hourlyCorrelation).toBeCloseTo(1, 9);
    expect(check.dailyCorrelation).toBeCloseTo(1, 9);
    check.engineMonthly.forEach((v, m) => expect(v).toBeCloseTo(check.gkoMonthly[m], 12));
  });
});
