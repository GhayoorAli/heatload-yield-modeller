import { describe, expect, it } from "vitest";
import { autarky, dispatchBatteryHour, initialState, oneWayEfficiency, pvToHeatPumpKwh, selfConsumptionRatio, type BatteryParams } from "./battery";

const p: BatteryParams = { capacityKwh: 100, cRate: 0.5, roundTripEfficiency: 0.81, minSoc: 0.1 };
const none: BatteryParams = { ...p, capacityKwh: 0 };

describe("formula: battery", () => {
  it("uses √η_rt in each direction", () => {
    expect(oneWayEfficiency(0.81)).toBeCloseTo(0.9, 12);
  });

  it("starts at the minimum state of charge", () => {
    expect(initialState(p).socKwh).toBe(10);
  });

  it("uses PV directly before anything else", () => {
    const h = dispatchBatteryHour(30, 20, initialState(p), p);
    expect(h.directUseKwh).toBe(20);
    expect(h.importKwh).toBe(0);
  });

  it("charges surplus PV with losses", () => {
    const h = dispatchBatteryHour(30, 20, initialState(p), p);
    expect(h.chargeKwh).toBe(10);
    expect(h.socKwh).toBeCloseTo(10 + 10 * 0.9, 12);
    expect(h.exportKwh).toBe(0);
  });

  it("limits charging to the C-rate and exports the rest", () => {
    const h = dispatchBatteryHour(200, 20, initialState(p), p);
    expect(h.chargeKwh).toBe(50);
    expect(h.exportKwh).toBe(130);
  });

  it("stops charging when full", () => {
    const h = dispatchBatteryHour(60, 0, { socKwh: 95 }, p);
    expect(h.socKwh).toBeCloseTo(100, 12);
    expect(h.chargeKwh).toBeCloseTo(5 / 0.9, 12);
  });

  it("discharges to an unmet load with losses", () => {
    const h = dispatchBatteryHour(0, 9, { socKwh: 60 }, p);
    expect(h.dischargeKwh).toBe(9);
    expect(h.socKwh).toBeCloseTo(60 - 9 / 0.9, 12);
    expect(h.importKwh).toBe(0);
  });

  it("never discharges below the minimum state of charge", () => {
    const h = dispatchBatteryHour(0, 40, { socKwh: 20 }, p);
    expect(h.socKwh).toBeCloseTo(10, 12);
    expect(h.dischargeKwh).toBeCloseTo(9, 12);
    expect(h.importKwh).toBeCloseTo(31, 12);
  });

  it("limits discharging to the C-rate", () => {
    const h = dispatchBatteryHour(0, 200, { socKwh: 100 }, p);
    expect(h.dischargeKwh).toBe(50);
  });

  it("does nothing without a battery (zero capacity)", () => {
    const h = dispatchBatteryHour(30, 10, initialState(none), none);
    expect(h.chargeKwh).toBe(0);
    expect(h.dischargeKwh).toBe(0);
    expect(h.exportKwh).toBe(20);
  });

  it("imports everything without PV and without charge", () => {
    const h = dispatchBatteryHour(0, 25, initialState(p), p);
    expect(h.importKwh).toBe(25);
  });

  it("keeps the energy balance and SOC bounds over a random day (invariants)", () => {
    let state = initialState(p);
    // Deterministic pseudo-random sequence; no Math.random in tests either.
    let seed = 7;
    const next = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 80;
    for (let h = 0; h < 500; h++) {
      const pv = next();
      const load = next();
      const r = dispatchBatteryHour(pv, load, state, p);
      expect(r.directUseKwh + r.chargeKwh + r.exportKwh).toBeCloseTo(pv, 9);
      expect(r.directUseKwh + r.dischargeKwh + r.importKwh).toBeCloseTo(load, 9);
      expect(r.socKwh).toBeGreaterThanOrEqual(p.capacityKwh * p.minSoc - 1e-9);
      expect(r.socKwh).toBeLessThanOrEqual(p.capacityKwh + 1e-9);
      expect(Math.min(r.chargeKwh, r.dischargeKwh, r.exportKwh, r.importKwh)).toBeGreaterThanOrEqual(0);
      state = { socKwh: r.socKwh };
    }
  });
});

describe("formula: selfConsumption", () => {
  it("is (direct + discharge) ÷ PV", () => {
    expect(selfConsumptionRatio(600, 100, 1000)).toBeCloseTo(0.7, 12);
  });

  it("is zero without PV", () => {
    expect(selfConsumptionRatio(0, 0, 0)).toBe(0);
  });
});

describe("formula: autarky", () => {
  it("is (direct + discharge) ÷ load", () => {
    expect(autarky(600, 100, 2000)).toBeCloseTo(0.35, 12);
  });

  it("is zero without load", () => {
    expect(autarky(0, 0, 0)).toBe(0);
  });
});

describe("formula: hpPvShare", () => {
  it("allocates self-used PV pro rata to the heat pump's share of the load", () => {
    expect(pvToHeatPumpKwh(40, 25, 100)).toBeCloseTo(10, 12);
  });

  it("is zero without load", () => {
    expect(pvToHeatPumpKwh(40, 0, 0)).toBe(0);
  });
});
