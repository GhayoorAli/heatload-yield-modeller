import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "./assumptions";
import { IRR_FIELD_KEYS, mapToIrrSizing, mergeOverDefaults, rawSizing, roundTo, scenarioName } from "./irrCheckerMapping";
import { simulate } from "./simulate";
import { FLAT_PROFILES, SAMPLE_BUILDING, syntheticClimate } from "./testFixtures";
import { compareWithReference, relativeDeviation } from "./validation";

const annual = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, defaultAssumptions()).annual;

describe("Project 1 mapping", () => {
  it("maps every Project 1 sizing field", () => {
    const { sizing, issues } = mapToIrrSizing(annual, SAMPLE_BUILDING.boilerEfficiency);
    expect(issues).toEqual([]);
    expect(Object.keys(sizing).sort()).toEqual([...IRR_FIELD_KEYS].sort());
  });

  it("takes each value from the matching simulation result", () => {
    const raw = rawSizing(annual, 0.9);
    expect(raw.pvKwp).toBe(annual.pvKwp);
    expect(raw.seasonalCop).toBe(annual.jaz);
    expect(raw.heatPumpKw).toBe(annual.hpRatedKw);
    expect(raw.pvSelfConsumptionRatio).toBe(annual.withBattery.selfConsumptionRatio);
    expect(raw.hpPvShare).toBe(annual.withBattery.hpPvShare);
    expect(raw.boilerEfficiency).toBe(0.9);
  });

  it("rounds to the documented precision", () => {
    const { sizing } = mapToIrrSizing(annual, 0.9);
    expect(Number.isInteger(sizing.heatDemandKwh)).toBe(true);
    expect(sizing.seasonalCop).toBe(roundTo(annual.jaz ?? 0, 2));
    expect(roundTo(0.123456, 4)).toBe(0.1235);
  });

  it("reports out-of-range values with Project 1 field paths", () => {
    const { issues } = mapToIrrSizing({ ...annual, pvKwp: 25_000 }, 0.9);
    expect(issues).toEqual([{ path: "input.pvKwp", message: expect.stringContaining("outside 0–20000") }]);
  });

  it("reports a missing JAZ when the heat pump never runs", () => {
    const { issues } = mapToIrrSizing({ ...annual, jaz: null }, 0.9);
    expect(issues.map((i) => i.path)).toEqual(["input.seasonalCop"]);
  });

  it("reports a boiler efficiency outside 0.5–1.1", () => {
    expect(mapToIrrSizing(annual, 0.4).issues.map((i) => i.path)).toEqual(["input.boilerEfficiency"]);
  });

  it("merges the sizing over Project 1 defaults and keeps the other fields", () => {
    const { sizing } = mapToIrrSizing(annual, 0.9);
    const merged = mergeOverDefaults({ model: "contracting", pvKwp: 800, gasPrice: 7.5 }, sizing);
    expect(merged.model).toBe("contracting");
    expect(merged.gasPrice).toBe(7.5);
    expect(merged.pvKwp).toBe(sizing.pvKwp);
  });

  it("names the scenario after the building", () => {
    expect(scenarioName("Office Köln 2")).toBe("Office Köln 2 – sized by Heatload Yield Modeller");
  });
});

describe("validation comparison", () => {
  it("computes the signed relative deviation", () => {
    expect(relativeDeviation(105, 100)).toBeCloseTo(0.05, 12);
    expect(relativeDeviation(94, 100)).toBeCloseTo(-0.06, 12);
  });

  it("passes at exactly the tolerance and fails above it", () => {
    expect(compareWithReference(106, 100).ok).toBe(true);
    expect(compareWithReference(106.1, 100).ok).toBe(false);
    expect(compareWithReference(93.9, 100).ok).toBe(false);
  });

  it("rejects a zero reference value", () => {
    expect(() => relativeDeviation(1, 0)).toThrow(RangeError);
  });
});
