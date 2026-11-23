/** 0 °C in kelvin. */
export const KELVIN_OFFSET = 273.15;
export const COP_MIN = 1;
export const COP_MAX = 7;
/** EN 14511 rating point for capacity: outdoor air 7 °C. */
export const RATING_TEMP_C = 7;

/**
 * Heating curve T_flow(θ_e): linear from T_flow,design at θ_e,design to T_flow,min at θ_limit,
 * clamped to that range outside it.
 */
export function heatingCurveC(outdoorTempC: number, p: { designOutdoorTempC: number; designSupplyTempC: number; heatingLimitC: number; flowTempMinC: number }): number {
  if (outdoorTempC <= p.designOutdoorTempC) return p.designSupplyTempC;
  if (outdoorTempC >= p.heatingLimitC) return p.flowTempMinC;
  const share = (outdoorTempC - p.designOutdoorTempC) / (p.heatingLimitC - p.designOutdoorTempC);
  return p.designSupplyTempC + (p.flowTempMinC - p.designSupplyTempC) * share;
}

/** COP = η_C · T_sink / (T_sink − T_source), temperatures in K, clamped to [1, 7]. */
export function cop(sinkTempC: number, sourceTempC: number, carnotEfficiency: number): number {
  const sink = sinkTempC + KELVIN_OFFSET;
  const lift = sinkTempC - sourceTempC;
  if (lift <= 0) return COP_MAX;
  return Math.min(COP_MAX, Math.max(COP_MIN, (carnotEfficiency * sink) / lift));
}

/** P_HP(θ_e) [kW] = P_rated · (1 + k · (θ_e − 7)), never negative. */
export function availableCapacityKw(ratedKw: number, outdoorTempC: number, capacitySlope: number): number {
  return Math.max(0, ratedKw * (1 + capacitySlope * (outdoorTempC - RATING_TEMP_C)));
}

/** P_rated such that P_HP(θ_biv) = Φ(θ_biv). */
export function ratedCapacityKw(demandAtBivalenceKw: number, bivalencePointC: number, capacitySlope: number): number {
  const factor = 1 + capacitySlope * (bivalencePointC - RATING_TEMP_C);
  if (factor <= 0) throw new RangeError("Capacity slope makes the heat pump capacity non-positive at the bivalence point");
  return demandAtBivalenceKw / factor;
}

/** Inverse of COP for a target: η_C = COP · (T_sink − T_source) / T_sink. Used to calibrate on datasheet points. */
export function carnotEfficiencyFromCop(copValue: number, sinkTempC: number, sourceTempC: number): number {
  return (copValue * (sinkTempC - sourceTempC)) / (sinkTempC + KELVIN_OFFSET);
}

export interface DatasheetPoint {
  sourceTempC: number;
  sinkTempC: number;
  cop: number;
}

/** Mean η_C over EN 14511 datasheet points (each point weighted equally). */
export function calibrateCarnotEfficiency(points: readonly DatasheetPoint[]): number {
  if (points.length === 0) throw new RangeError("At least one datasheet point is required");
  return points.reduce((sum, p) => sum + carnotEfficiencyFromCop(p.cop, p.sinkTempC, p.sourceTempC), 0) / points.length;
}

export interface HourDispatch {
  hpSpaceKwh: number;
  hpDhwKwh: number;
  hpHeatKwh: number;
  boilerHeatKwh: number;
  hpElectricityKwh: number;
}

/**
 * Bivalent parallel dispatch for one hour. The heat pump covers space heat first
 * (at the heating-curve temperature) and then hot water (at the DHW temperature)
 * up to its available capacity; it is off for any service whose temperature exceeds
 * its maximum supply temperature. The boiler covers the rest.
 */
export function dispatchHour(input: {
  spaceHeatKwh: number;
  dhwKwh: number;
  capacityKw: number;
  flowTempC: number;
  dhwTempC: number;
  maxSupplyTempC: number;
  copSpace: number;
  copDhw: number;
}): HourDispatch {
  const hpSpaceKwh = input.flowTempC <= input.maxSupplyTempC ? Math.min(input.spaceHeatKwh, input.capacityKw) : 0;
  const remainingKw = input.capacityKw - hpSpaceKwh;
  const hpDhwKwh = input.dhwTempC <= input.maxSupplyTempC ? Math.min(input.dhwKwh, remainingKw) : 0;
  const hpHeatKwh = hpSpaceKwh + hpDhwKwh;
  return {
    hpSpaceKwh,
    hpDhwKwh,
    hpHeatKwh,
    boilerHeatKwh: input.spaceHeatKwh + input.dhwKwh - hpHeatKwh,
    hpElectricityKwh: hpSpaceKwh / input.copSpace + hpDhwKwh / input.copDhw,
  };
}

/** JAZ = Σ Q_HP / Σ W_el (no auxiliary or pump energy). */
export function seasonalPerformanceFactor(hpHeatKwh: number, hpElectricityKwh: number): number | null {
  return hpElectricityKwh > 0 ? hpHeatKwh / hpElectricityKwh : null;
}

/** Coverage = Σ Q_HP / Σ Φ */
export function coverageShare(hpHeatKwh: number, totalHeatKwh: number): number {
  return totalHeatKwh > 0 ? hpHeatKwh / totalHeatKwh : 0;
}

/** Boiler gas [kWh] = Σ Q_boiler / η_boiler */
export function boilerGasKwh(boilerHeatKwh: number, boilerEfficiency: number): number {
  return boilerHeatKwh / boilerEfficiency;
}
