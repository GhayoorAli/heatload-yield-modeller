import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "./assumptions";
import { checkPlausibility, countBySeverity } from "./plausibility";
import { simulate, type AnnualResult } from "./simulate";
import { FLAT_PROFILES, SAMPLE_BUILDING, syntheticClimate } from "./testFixtures";

const a = defaultAssumptions();
const base = simulate(SAMPLE_BUILDING, syntheticClimate(), FLAT_PROFILES, a).annual;
/** A result with nothing to complain about, as the starting point for each case. */
const clean: AnnualResult = {
  ...base,
  hoursAboveMaxSupplyTemp: 0,
  jaz: 3.4,
  coverage: 0.9,
  specificDesignHeatLoadWm2: 60,
  specificHeatDemandKwhM2: 90,
  pvSpecificYield: 900,
  co2Reduction: 0.3,
  withBattery: { ...base.withBattery, dischargeKwh: base.batteryKwh * 200 },
};
const building = { ...SAMPLE_BUILDING, designSupplyTempC: 60 };
const codes = (annual: AnnualResult, b = building) => checkPlausibility(b, annual, a).map((w) => w.code);

describe("plausibility checks", () => {
  it("raises nothing for an ordinary result", () => {
    expect(codes(clean)).toEqual([]);
  });

  it("flags heating hours above the heat pump's supply limit", () => {
    expect(codes({ ...clean, hoursAboveMaxSupplyTemp: 12 })).toEqual(["supplyTempAboveMax"]);
  });

  it("flags a design supply temperature above the limit", () => {
    expect(codes(clean, { ...building, designSupplyTempC: 70 })).toEqual(["designSupplyAboveMax"]);
  });

  it("flags a JAZ below and above the field range", () => {
    expect(codes({ ...clean, jaz: 2.2 })).toEqual(["jazLow"]);
    expect(codes({ ...clean, jaz: 5.1 })).toEqual(["jazHigh"]);
  });

  it("flags low coverage as a warning and peak sizing as information", () => {
    expect(checkPlausibility(building, { ...clean, coverage: 0.6 }, a)).toEqual([expect.objectContaining({ code: "coverageLow", severity: "warning" })]);
    expect(checkPlausibility(building, { ...clean, coverage: 0.995 }, a)).toEqual([expect.objectContaining({ code: "coverageHigh", severity: "info" })]);
  });

  it("flags specific heat load and demand outside the office band", () => {
    expect(codes({ ...clean, specificDesignHeatLoadWm2: 15 })).toEqual(["heatLoadRange"]);
    expect(codes({ ...clean, specificHeatDemandKwhM2: 240 })).toEqual(["heatDemandRange"]);
  });

  it("flags an implausible PV yield but not a missing PV system", () => {
    expect(codes({ ...clean, pvSpecificYield: 1200 })).toEqual(["pvYieldRange"]);
    expect(codes({ ...clean, pvKwp: 0, pvSpecificYield: 0, batteryKwh: 0 })).toEqual([]);
  });

  it("flags a battery that hardly cycles", () => {
    expect(codes({ ...clean, withBattery: { ...clean.withBattery, dischargeKwh: clean.batteryKwh * 20 } })).toEqual(["batteryIdle"]);
  });

  it("flags rising emissions", () => {
    expect(codes({ ...clean, co2Reduction: -0.05 })).toEqual(["co2Increase"]);
  });

  it("counts warnings by severity", () => {
    const warnings = checkPlausibility(building, { ...clean, jaz: 2, coverage: 0.99 }, a);
    expect(countBySeverity(warnings, "warning")).toBe(1);
    expect(countBySeverity(warnings, "info")).toBe(1);
  });
});
