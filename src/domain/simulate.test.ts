import { describe, expect, it } from "vitest";
import { defaultAssumptions, resolveAssumptions } from "./assumptions";
import { HOURS_PER_YEAR, monthOfHour, simulate } from "./simulate";
import { constantClimate, FLAT_PROFILES, SAMPLE_BUILDING, syntheticClimate } from "./testFixtures";

const a = defaultAssumptions();

describe("formula: totalHeat", () => {
  it("is zero space heat in a year that stays above the heating limit", () => {
    const r = simulate(SAMPLE_BUILDING, constantClimate(20), FLAT_PROFILES, a).annual;
    expect(r.spaceHeatKwh).toBe(0);
    expect(r.heatDemandKwh).toBeCloseTo(SAMPLE_BUILDING.dhwKwhA, 6);
  });

  it("sums space heat over 8,760 hours for a constant temperature", () => {
    const r = simulate(SAMPLE_BUILDING, constantClimate(5), FLAT_PROFILES, a).annual;
    expect(r.spaceHeatKwh).toBeCloseTo((r.heatLoss.totalWK * (15 - 5) * HOURS_PER_YEAR) / 1000, 6);
  });

  it("adds DHW from its annual total", () => {
    const r = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a).annual;
    expect(r.dhwKwh).toBeCloseTo(SAMPLE_BUILDING.dhwKwhA, 6);
    expect(r.heatDemandKwh).toBeCloseTo(r.spaceHeatKwh + r.dhwKwh, 6);
  });

  it("demands more heat in a colder climate (monotonic)", () => {
    const warm = simulate(SAMPLE_BUILDING, constantClimate(8), FLAT_PROFILES, a).annual;
    const cold = simulate(SAMPLE_BUILDING, constantClimate(0), FLAT_PROFILES, a).annual;
    expect(cold.heatDemandKwh).toBeGreaterThan(warm.heatDemandKwh);
  });

  it("lowers the demand with a night and weekend setback", () => {
    const base = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a).annual;
    const setback = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, resolveAssumptions({ setbackReduction: 0.3 })).annual;
    expect(setback.spaceHeatKwh).toBeLessThan(base.spaceHeatKwh);
  });
});

describe("simulate: heat pump results", () => {
  const r = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a, { hourly: true });

  it("balances heat: heat pump + boiler = demand", () => {
    expect(r.annual.hpHeatKwh + r.annual.boilerHeatKwh).toBeCloseTo(r.annual.heatDemandKwh, 4);
  });

  it("keeps coverage within [0, 1]", () => {
    expect(r.annual.coverage).toBeGreaterThan(0);
    expect(r.annual.coverage).toBeLessThanOrEqual(1);
  });

  it("produces a JAZ within the COP clamps", () => {
    expect(r.annual.jaz).not.toBeNull();
    expect(r.annual.jaz ?? 0).toBeGreaterThanOrEqual(1);
    expect(r.annual.jaz ?? 0).toBeLessThanOrEqual(7);
  });

  it("lowers the JAZ when the supply temperature is hotter (monotonic)", () => {
    const hot = simulate({ ...SAMPLE_BUILDING, designSupplyTempC: 65 }, syntheticClimate(), FLAT_PROFILES, a).annual;
    const cool = simulate({ ...SAMPLE_BUILDING, designSupplyTempC: 45 }, syntheticClimate(), FLAT_PROFILES, a).annual;
    expect(cool.jaz ?? 0).toBeGreaterThan(hot.jaz ?? 0);
  });

  it("hands every space-heating hour to the boiler when the curve exceeds T_max", () => {
    const blocked = simulate({ ...SAMPLE_BUILDING, designSupplyTempC: 80 }, constantClimate(-12), FLAT_PROFILES, resolveAssumptions({ maxSupplyTempC: 60 })).annual;
    expect(blocked.hoursAboveMaxSupplyTemp).toBe(HOURS_PER_YEAR);
    expect(blocked.hpHeatKwh).toBeCloseTo(blocked.dhwKwh, 6);
  });

  it("derives boiler gas from boiler heat and efficiency", () => {
    expect(r.annual.boilerGasKwh).toBeCloseTo(r.annual.boilerHeatKwh / SAMPLE_BUILDING.boilerEfficiency, 6);
  });

  it("returns an 8,760-hour series on request", () => {
    expect(r.hourly?.heatKwh).toHaveLength(HOURS_PER_YEAR);
    expect(r.hourly?.socKwh).toHaveLength(HOURS_PER_YEAR);
  });
});

describe("simulate: electricity balance", () => {
  const r = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a).annual;

  it("sums the load from building electricity and heat pump electricity", () => {
    expect(r.loadKwh).toBeCloseTo(SAMPLE_BUILDING.electricityKwhA + r.hpElectricityKwh, 4);
  });

  it("balances PV: self-used + charged + exported = generation (with battery)", () => {
    const b = r.withBattery;
    const charged = r.pvKwh - b.directUseKwh - b.exportKwh;
    expect(charged).toBeGreaterThanOrEqual(-1e-6);
    expect(b.directUseKwh + charged + b.exportKwh).toBeCloseTo(r.pvKwh, 4);
  });

  it("balances load: self-used + discharged + imported = load", () => {
    const b = r.withBattery;
    expect(b.directUseKwh + b.dischargeKwh + b.gridImportKwh).toBeCloseTo(r.loadKwh, 4);
  });

  it("never consumes less PV with a battery than without", () => {
    expect(r.withBattery.selfConsumptionRatio).toBeGreaterThanOrEqual(r.withoutBattery.selfConsumptionRatio);
    expect(r.withBattery.autarky).toBeGreaterThanOrEqual(r.withoutBattery.autarky);
  });

  it("keeps the PV share of the heat pump within [0, 1]", () => {
    expect(r.withBattery.hpPvShare).toBeGreaterThanOrEqual(0);
    expect(r.withBattery.hpPvShare).toBeLessThanOrEqual(1);
  });

  it("handles an empty roof: no PV, no battery, all load imported", () => {
    const noRoof = simulate({ ...SAMPLE_BUILDING, roofAreaM2: 0 }, syntheticClimate(), FLAT_PROFILES, a).annual;
    expect(noRoof.pvKwp).toBe(0);
    expect(noRoof.pvKwh).toBe(0);
    expect(noRoof.batteryKwh).toBe(0);
    expect(noRoof.withBattery.selfConsumptionRatio).toBe(0);
    expect(noRoof.withBattery.gridImportKwh).toBeCloseTo(noRoof.loadKwh, 4);
  });

  it("makes both balances equal when the battery is switched off", () => {
    const off = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, resolveAssumptions({ batteryKwhPerKwp: 0 })).annual;
    expect(off.withBattery.selfConsumptionRatio).toBeCloseTo(off.withoutBattery.selfConsumptionRatio, 12);
  });
});

describe("simulate: aggregates and purity", () => {
  it("adds the monthly values up to the annual ones", () => {
    const r = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a);
    const sum = (key: "spaceHeatKwh" | "pvKwh" | "hpElectricityKwh") => r.monthly.reduce((s, m) => s + m[key], 0);
    expect(r.monthly).toHaveLength(12);
    expect(sum("spaceHeatKwh")).toBeCloseTo(r.annual.spaceHeatKwh, 4);
    expect(sum("pvKwh")).toBeCloseTo(r.annual.pvKwh, 4);
    expect(sum("hpElectricityKwh")).toBeCloseTo(r.annual.hpElectricityKwh, 4);
  });

  it("is deterministic: same input, same output", () => {
    expect(simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a)).toEqual(simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a));
  });

  it("rejects series that are not 8,760 hours long", () => {
    expect(() => simulate(SAMPLE_BUILDING, { ...syntheticClimate(), tempC: [1, 2, 3] }, FLAT_PROFILES, a)).toThrow(RangeError);
  });

  it("maps hours to months of a non-leap year", () => {
    expect(monthOfHour(0)).toBe(0);
    expect(monthOfHour(31 * 24 - 1)).toBe(0);
    expect(monthOfHour(31 * 24)).toBe(1);
    expect(monthOfHour(8759)).toBe(11);
    expect(() => monthOfHour(8760)).toThrow(RangeError);
  });
});
