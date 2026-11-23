import { bandPosition, geometry, type BuildingSpec, type ConstructionBand } from "./building";

/** Volumetric heat capacity of air, ρ·c_p = 0.34 Wh/(m³K). */
export const AIR_HEAT_CAPACITY_WH_M3K = 0.34;

export interface EnvelopeElement {
  name: string;
  uWm2K: number;
  areaM2: number;
  /** Temperature reduction factor; 1 for elements against outdoor air, f_ground for the ground floor. */
  factor: number;
}

/** H_T [W/K] = Σ U_i · A_i · f_i + ΔU_WB · A_envelope */
export function transmissionCoefficient(elements: readonly EnvelopeElement[], thermalBridgeU: number): number {
  const elementsWK = elements.reduce((sum, e) => sum + e.uWm2K * e.areaM2 * e.factor, 0);
  const envelopeM2 = elements.reduce((sum, e) => sum + e.areaM2, 0);
  return elementsWK + thermalBridgeU * envelopeM2;
}

/** n_eff [1/h] = n · (1 − η_HR) */
export function effectiveAirChange(airChange: number, heatRecovery: number): number {
  return airChange * (1 - heatRecovery);
}

/** H_V [W/K] = 0.34 Wh/(m³K) · n_eff · V */
export function ventilationCoefficient(effectiveAirChangePerH: number, volumeM3: number): number {
  return AIR_HEAT_CAPACITY_WH_M3K * effectiveAirChangePerH * volumeM3;
}

/** Φ_HL [kW] = (H_T + H_V) · (θ_int − θ_e,design) / 1000 */
export function designHeatLoadKw(heatLossCoefficientWK: number, indoorTempC: number, designOutdoorTempC: number): number {
  return (heatLossCoefficientWK * (indoorTempC - designOutdoorTempC)) / 1000;
}

/** Envelope of a sample building, with the ground floor reduced by f_ground. */
export function buildingEnvelope(b: BuildingSpec, groundFactor: number): EnvelopeElement[] {
  const g = geometry(b);
  return [
    { name: "Wall", uWm2K: b.uValues.wall, areaM2: g.wallM2, factor: 1 },
    { name: "Window", uWm2K: b.uValues.window, areaM2: g.windowM2, factor: 1 },
    { name: "Roof", uWm2K: b.uValues.roof, areaM2: g.roofM2, factor: 1 },
    { name: "Ground floor", uWm2K: b.uValues.floor, areaM2: g.floorM2, factor: groundFactor },
  ];
}

export interface HeatLossCoefficients {
  transmissionWK: number;
  ventilationWK: number;
  totalWK: number;
}

export function heatLossCoefficients(b: BuildingSpec, a: { thermalBridgeU: number; groundFactor: number }): HeatLossCoefficients {
  const transmissionWK = transmissionCoefficient(buildingEnvelope(b, a.groundFactor), a.thermalBridgeU);
  const ventilationWK = ventilationCoefficient(effectiveAirChange(b.airChange, b.heatRecovery), geometry(b).heatedVolumeM3);
  return { transmissionWK, ventilationWK, totalWK: transmissionWK + ventilationWK };
}

/** Heizgrenztemperatur: linear from the oldest band's limit to the newest band's limit. */
export function heatingLimitC(band: ConstructionBand, oldLimitC: number, newLimitC: number): number {
  return oldLimitC + (newLimitC - oldLimitC) * bandPosition(band);
}

/** Φ_SH(t) [kW] = (H_T + H_V) · max(0, θ_limit − θ_e(t)) / 1000 */
export function spaceHeatKw(heatLossCoefficientWK: number, heatingLimit: number, outdoorTempC: number): number {
  return (heatLossCoefficientWK * Math.max(0, heatingLimit - outdoorTempC)) / 1000;
}

/** Office hours Mon–Fri 07:00–18:00 local (CET = UTC+1). 1 January 2019 was a Tuesday. */
export function isOfficeHour(hourOfYearUtc: number): boolean {
  const localHour = hourOfYearUtc + 1;
  const day = Math.floor(localHour / 24);
  const hourOfDay = localHour % 24;
  const weekday = (day + 1) % 7; // 0 = Monday
  return weekday < 5 && hourOfDay >= 7 && hourOfDay < 18;
}

/** Setback lowers space heat outside office hours by the given share. */
export function setbackMultiplier(hourOfYearUtc: number, setbackReduction: number): number {
  return isOfficeHour(hourOfYearUtc) ? 1 : 1 - setbackReduction;
}

/** Φ_DHW(t) [kW] = dhw_kwh_a · shape_dhw(t) (Δt = 1 h, so kWh in the hour equals kW). */
export function dhwKw(dhwKwhA: number, shapeValue: number): number {
  return dhwKwhA * shapeValue;
}
