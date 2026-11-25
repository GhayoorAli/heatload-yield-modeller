import type { Assumptions } from "./assumptions";
import type { BuildingSpec } from "./building";
import type { AnnualResult } from "./simulate";

/**
 * Plausibility checks on one simulated building: results that are possible but
 * should make an engineer look twice before the numbers go into an offer.
 */

export type WarningSeverity = "warning" | "info";

export interface PlausibilityWarning {
  code: string;
  severity: WarningSeverity;
  message: string;
}

/** Thresholds with the reason for each; none is tuned on a result. */
export const PLAUSIBILITY_LIMITS = {
  /** Offices rarely fall outside this band (build brief 6.3). */
  specificHeatLoadWm2: { min: 30, max: 110 },
  specificHeatDemandKwhM2: { min: 50, max: 200 },
  /** Field studies of air-water units in existing buildings report JAZ 2.5–4.6 (Fraunhofer ISE, WPsmart im Bestand). */
  jaz: { min: 2.5, max: 4.6 },
  /** Above this share the heat pump is sized for the peak; bivalent systems aim for about 90 % (re-green). */
  maxEconomicCoverage: 0.97,
  /** Below this share the boiler still supplies a large part of the heat. */
  minCoverage: 0.7,
  /** German rooftop east-west systems: roughly 750–1,050 kWh/kWp. */
  pvSpecificYield: { min: 750, max: 1050 },
  /** A battery that cycles less than this many full cycles a year adds little. */
  minBatteryCycles: 100,
} as const;

const round = (v: number, digits = 0) => v.toFixed(digits);

export function checkPlausibility(building: BuildingSpec, annual: AnnualResult, a: Assumptions): PlausibilityWarning[] {
  const L = PLAUSIBILITY_LIMITS;
  const out: PlausibilityWarning[] = [];
  const add = (code: string, severity: WarningSeverity, message: string) => out.push({ code, severity, message });

  if (annual.hoursAboveMaxSupplyTemp > 0) {
    add("supplyTempAboveMax", "warning", `The heating curve exceeds the heat pump's ${a.maxSupplyTempC} °C limit in ${annual.hoursAboveMaxSupplyTemp} heating hours; the boiler takes over then.`);
  }
  if (building.designSupplyTempC > a.maxSupplyTempC) {
    add("designSupplyAboveMax", "warning", `Design supply temperature ${building.designSupplyTempC} °C is above the heat pump's ${a.maxSupplyTempC} °C limit: check radiators or plan a lower heating curve.`);
  }
  if (annual.jaz !== null && annual.jaz < L.jaz.min) {
    add("jazLow", "warning", `JAZ ${round(annual.jaz, 2)} is below ${L.jaz.min}: supply temperatures are probably too high for an efficient heat pump.`);
  }
  if (annual.jaz !== null && annual.jaz > L.jaz.max) {
    add("jazHigh", "warning", `JAZ ${round(annual.jaz, 2)} is above ${L.jaz.max}, higher than field measurements of air-water heat pumps: check η_C and supply temperatures.`);
  }
  if (annual.coverage < L.minCoverage) {
    add("coverageLow", "warning", `The heat pump covers only ${round(annual.coverage * 100)} % of the heat; the boiler still supplies the rest.`);
  }
  if (annual.coverage > L.maxEconomicCoverage) {
    add("coverageHigh", "info", `The heat pump covers ${round(annual.coverage * 100, 1)} % of the heat: it is sized close to the peak. A warmer bivalence point gives a smaller, cheaper unit for a few percent less coverage.`);
  }
  if (annual.specificDesignHeatLoadWm2 < L.specificHeatLoadWm2.min || annual.specificDesignHeatLoadWm2 > L.specificHeatLoadWm2.max) {
    add("heatLoadRange", "info", `Specific design heat load ${round(annual.specificDesignHeatLoadWm2)} W/m² is outside the usual ${L.specificHeatLoadWm2.min}–${L.specificHeatLoadWm2.max} W/m² for offices.`);
  }
  if (annual.specificHeatDemandKwhM2 < L.specificHeatDemandKwhM2.min || annual.specificHeatDemandKwhM2 > L.specificHeatDemandKwhM2.max) {
    add("heatDemandRange", "info", `Specific heat demand ${round(annual.specificHeatDemandKwhM2)} kWh/m²a is outside the usual ${L.specificHeatDemandKwhM2.min}–${L.specificHeatDemandKwhM2.max} kWh/m²a for offices.`);
  }
  if (annual.pvKwp > 0 && (annual.pvSpecificYield < L.pvSpecificYield.min || annual.pvSpecificYield > L.pvSpecificYield.max)) {
    add("pvYieldRange", "warning", `PV specific yield ${round(annual.pvSpecificYield)} kWh/kWp is outside ${L.pvSpecificYield.min}–${L.pvSpecificYield.max} kWh/kWp for east-west roofs in Germany.`);
  }
  if (annual.batteryKwh > 0) {
    const cycles = annual.withBattery.dischargeKwh / annual.batteryKwh;
    if (cycles < L.minBatteryCycles) {
      add("batteryIdle", "info", `The battery runs only ${round(cycles)} full cycles a year: almost all PV is used directly, so a smaller battery or none may do.`);
    }
  }
  if (annual.co2Reduction < 0) {
    add("co2Increase", "warning", "CO₂ emissions rise with the retrofit: check emission factors and the JAZ.");
  }
  return out;
}

export function countBySeverity(warnings: readonly PlausibilityWarning[], severity: WarningSeverity): number {
  return warnings.filter((w) => w.severity === severity).length;
}
