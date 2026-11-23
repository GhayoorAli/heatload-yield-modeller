export interface BatteryParams {
  capacityKwh: number;
  cRate: number;
  roundTripEfficiency: number;
  minSoc: number;
}

export interface BatteryState {
  socKwh: number;
}

export interface HourBalance {
  directUseKwh: number;
  chargeKwh: number;
  dischargeKwh: number;
  exportKwh: number;
  importKwh: number;
  socKwh: number;
}

/** One-way efficiency: √η_rt applied when charging and again when discharging. */
export function oneWayEfficiency(roundTripEfficiency: number): number {
  return Math.sqrt(roundTripEfficiency);
}

export function initialState(p: BatteryParams): BatteryState {
  return { socKwh: p.capacityKwh * p.minSoc };
}

/**
 * Greedy self-consumption dispatch for one hour:
 * D = min(PV, L); surplus charges the battery, the rest is exported;
 * unmet load is discharged from the battery, the rest is imported.
 * `chargeKwh` is energy taken from PV; `dischargeKwh` is energy delivered to the load.
 */
export function dispatchBatteryHour(pvKwh: number, loadKwh: number, state: BatteryState, p: BatteryParams): HourBalance {
  const eta = oneWayEfficiency(p.roundTripEfficiency);
  const maxPowerKw = p.capacityKwh * p.cRate;
  const minSocKwh = p.capacityKwh * p.minSoc;
  const directUseKwh = Math.min(pvKwh, loadKwh);

  const surplus = pvKwh - directUseKwh;
  const chargeKwh = p.capacityKwh > 0 ? Math.min(surplus, maxPowerKw, (p.capacityKwh - state.socKwh) / eta) : 0;
  let socKwh = state.socKwh + chargeKwh * eta;

  const deficit = loadKwh - directUseKwh;
  const dischargeKwh = p.capacityKwh > 0 ? Math.max(0, Math.min(deficit, maxPowerKw, (socKwh - minSocKwh) * eta)) : 0;
  socKwh -= dischargeKwh / eta;

  return {
    directUseKwh,
    chargeKwh,
    dischargeKwh,
    exportKwh: surplus - chargeKwh,
    importKwh: deficit - dischargeKwh,
    socKwh,
  };
}

/** Self-consumption ratio = (Σ D + Σ discharge) / Σ PV */
export function selfConsumptionRatio(directUseKwh: number, dischargeKwh: number, pvKwh: number): number {
  return pvKwh > 0 ? (directUseKwh + dischargeKwh) / pvKwh : 0;
}

/** Autarky = (Σ D + Σ discharge) / Σ L */
export function autarky(directUseKwh: number, dischargeKwh: number, loadKwh: number): number {
  return loadKwh > 0 ? (directUseKwh + dischargeKwh) / loadKwh : 0;
}

/** PV energy reaching the heat pump in one hour, allocated pro rata to its share of the load. */
export function pvToHeatPumpKwh(selfUsedKwh: number, hpElectricityKwh: number, loadKwh: number): number {
  return loadKwh > 0 ? (selfUsedKwh * hpElectricityKwh) / loadKwh : 0;
}
