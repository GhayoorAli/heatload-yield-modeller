import { z } from "zod";
import { designHeatLoadKw, effectiveAirChange, transmissionCoefficient, ventilationCoefficient } from "./heatLoad";
import { calibrateCarnotEfficiency, cop } from "./heatPump";
import { arrayOutputKw, planeIrradiance } from "./pv";
import { cosIncidence, sunPosition } from "./solar";

/**
 * Validation against published reference buildings. A reference stores its source,
 * the documented inputs and the published value; the engine value is computed from
 * those inputs only. Deviation = (engine − reference) ÷ reference.
 */

export const REFERENCE_KINDS = ["heatLoad", "jaz", "pvYield"] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

export const DEFAULT_TOLERANCE = 0.06;

export interface ValidationOutcome {
  referenceValue: number;
  engineValue: number;
  deviation: number;
  tolerance: number;
  ok: boolean;
}

export function relativeDeviation(engineValue: number, referenceValue: number): number {
  if (referenceValue === 0) throw new RangeError("Reference value must not be zero");
  return (engineValue - referenceValue) / referenceValue;
}

export function compareWithReference(engineValue: number, referenceValue: number, tolerance: number = DEFAULT_TOLERANCE): ValidationOutcome {
  const deviation = relativeDeviation(engineValue, referenceValue);
  return { referenceValue, engineValue, deviation, tolerance, ok: Math.abs(deviation) <= tolerance };
}

export const referenceSourceSchema = z.object({
  title: z.string().min(1),
  publisher: z.string().min(1),
  year: z.number().int(),
  url: z.url(),
  location: z.string().min(1),
});

export const referenceBaseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(REFERENCE_KINDS),
  source: referenceSourceSchema,
  citation: z.string().min(1),
  referenceValue: z.number().refine((v) => v !== 0, "must not be zero"),
  unit: z.string().min(1),
  tolerance: z.number().positive().max(DEFAULT_TOLERANCE),
  rationale: z.string().min(1),
  inputs: z.record(z.string(), z.unknown()),
});
export type ReferenceCase = z.infer<typeof referenceBaseSchema>;

// ---------------------------------------------------------------------------
// Evaluators: engine value of a reference from its documented inputs only.
// ---------------------------------------------------------------------------

export const heatLoadInputsSchema = z.object({
  elements: z.array(z.object({ name: z.string(), uWm2K: z.number().positive(), areaM2: z.number().positive(), factor: z.number().positive().max(1) })).min(1),
  thermalBridgeU: z.number().min(0),
  volumeM3: z.number().positive(),
  airChange: z.number().min(0),
  heatRecovery: z.number().min(0).max(1),
  indoorTempC: z.number(),
  designOutdoorTempC: z.number(),
});
export type HeatLoadInputs = z.infer<typeof heatLoadInputsSchema>;

/** RB1: Φ_HL [kW] with the engine's own envelope functions. */
export function evaluateHeatLoad(i: HeatLoadInputs): number {
  const h = transmissionCoefficient(i.elements, i.thermalBridgeU) + ventilationCoefficient(effectiveAirChange(i.airChange, i.heatRecovery), i.volumeM3);
  return designHeatLoadKw(h, i.indoorTempC, i.designOutdoorTempC);
}

export const jazInputsSchema = z.object({
  spaceHeatKwh: z.number().positive(),
  dhwKwh: z.number().min(0),
  spaceSupplyTempC: z.number(),
  dhwTempC: z.number(),
  heatingLimitC: z.number(),
  datasheet: z.array(z.object({ sourceTempC: z.number(), sinkTempC: z.number(), cop: z.number().positive() })).min(1),
  weatherFile: z.string().min(1),
});
export type JazInputs = z.infer<typeof jazInputsSchema>;

/**
 * RB2: JAZ of a monovalent air-water heat pump. Space heat is spread over the hours by
 * degree-hours below the heating limit, DHW evenly; each hour's heat is divided by the COP
 * at its own sink temperature with η_C calibrated on the datasheet.
 */
export function evaluateJaz(i: JazInputs, tempC: readonly number[]): { jaz: number; carnotEfficiency: number } {
  const carnotEfficiency = calibrateCarnotEfficiency(i.datasheet);
  const degreeHours = tempC.reduce((sum, t) => sum + Math.max(0, i.heatingLimitC - t), 0);
  if (degreeHours <= 0) throw new RangeError("Weather has no heating hours");
  const dhwPerHour = i.dhwKwh / tempC.length;
  let heat = 0;
  let electricity = 0;
  for (const t of tempC) {
    const space = (i.spaceHeatKwh * Math.max(0, i.heatingLimitC - t)) / degreeHours;
    heat += space + dhwPerHour;
    electricity += space / cop(i.spaceSupplyTempC, t, carnotEfficiency) + dhwPerHour / cop(i.dhwTempC, t, carnotEfficiency);
  }
  return { jaz: heat / electricity, carnotEfficiency };
}

export const pvYieldInputsSchema = z.object({
  kwp: z.number().positive(),
  latDeg: z.number().min(-90).max(90),
  lonDeg: z.number().min(-180).max(180),
  year: z.number().int(),
  tiltDeg: z.number().min(0).max(90),
  aspectDeg: z.number().min(-180).max(180),
  systemLosses: z.number().min(0).max(1),
  faimanU0: z.number().positive(),
  faimanU1: z.number().min(0),
  iamAr: z.number().positive(),
  weatherFile: z.string().min(1),
});
export type PvYieldInputs = z.infer<typeof pvYieldInputsSchema>;

export interface PvSeries {
  poaWm2: readonly number[];
  beamWm2: readonly number[];
  diffuseWm2: readonly number[];
  tempC: readonly number[];
  windMs: readonly number[];
}

/** RB3: annual specific AC yield [kWh/kWp] of one array, with the same functions as the portfolio. */
export function evaluatePvYield(i: PvYieldInputs, s: PvSeries): number {
  const n = s.poaWm2.length;
  if ([s.beamWm2, s.diffuseWm2, s.tempC, s.windMs].some((x) => x.length !== n)) throw new RangeError("Weather series differ in length");
  const params = { systemLosses: i.systemLosses, faimanU0: i.faimanU0, faimanU1: i.faimanU1, iamAr: i.iamAr };
  let kwh = 0;
  for (let h = 0; h < n; h++) {
    if (s.poaWm2[h] <= 0) continue;
    const cosTheta = cosIncidence(sunPosition(i.latDeg, i.lonDeg, i.year, h), i.tiltDeg, i.aspectDeg);
    kwh += arrayOutputKw(i.kwp, { irradiance: planeIrradiance(s.poaWm2[h], s.beamWm2[h], s.diffuseWm2[h]), cosTheta, tiltDeg: i.tiltDeg, ambientC: s.tempC[h], windMs: s.windMs[h] }, params);
  }
  return kwh / i.kwp;
}
