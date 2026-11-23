import type { AnnualResult } from "./simulate";

/**
 * Maps one simulated building onto the sizing fields of Project 1's ScenarioInput
 * (retrofit-irr-checker src/domain/inputs.ts). Ranges are copied from that registry;
 * the mapped values are validated locally before anything is sent.
 */

export const IRR_FIELDS = {
  pvKwp: { label: "PV capacity", unit: "kWp", min: 0, max: 20_000, digits: 1, source: "Installed PV capacity" },
  pvSpecificYield: { label: "PV specific yield", unit: "kWh/kWp", min: 0, max: 1_400, digits: 1, source: "Annual AC yield ÷ kWp" },
  pvSelfConsumptionRatio: { label: "PV self-consumption ratio", unit: "ratio", min: 0, max: 1, digits: 4, source: "Self-consumption ratio incl. battery" },
  batteryKwh: { label: "Battery capacity", unit: "kWh", min: 0, max: 20_000, digits: 1, source: "Battery capacity" },
  heatDemandKwh: { label: "Annual heat demand", unit: "kWh/a", min: 0, max: 50_000_000, digits: 0, source: "Annual heat demand incl. DHW" },
  heatPumpKw: { label: "Heat pump thermal capacity", unit: "kW", min: 0, max: 10_000, digits: 1, source: "P_rated (thermal, at A7)" },
  heatPumpCoverage: { label: "Heat pump share of annual heat", unit: "ratio", min: 0, max: 1, digits: 4, source: "Coverage share" },
  seasonalCop: { label: "Jahresarbeitszahl", unit: "factor", min: 1, max: 7, digits: 2, source: "JAZ" },
  hpPvShare: { label: "Share of heat pump power from own PV", unit: "ratio", min: 0, max: 1, digits: 4, source: "PV to heat pump ÷ heat pump electricity" },
  buildingElectricityKwh: { label: "Tenant electricity demand", unit: "kWh/a", min: 0, max: 50_000_000, digits: 0, source: "Annual building electricity, excluding the heat pump" },
  boilerEfficiency: { label: "Existing boiler efficiency", unit: "factor", min: 0.5, max: 1.1, digits: 3, source: "Existing boiler efficiency of the building" },
} as const;

export type IrrFieldKey = keyof typeof IRR_FIELDS;
export const IRR_FIELD_KEYS = Object.keys(IRR_FIELDS) as IrrFieldKey[];
export type IrrSizing = Record<IrrFieldKey, number>;

export interface MappingIssue {
  path: string;
  message: string;
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Raw (unrounded) values from the simulation; a heat pump that never runs has no JAZ. */
export function rawSizing(annual: AnnualResult, boilerEfficiency: number): Record<IrrFieldKey, number | null> {
  return {
    pvKwp: annual.pvKwp,
    pvSpecificYield: annual.pvSpecificYield,
    pvSelfConsumptionRatio: annual.withBattery.selfConsumptionRatio,
    batteryKwh: annual.batteryKwh,
    heatDemandKwh: annual.heatDemandKwh,
    heatPumpKw: annual.hpRatedKw,
    heatPumpCoverage: annual.coverage,
    seasonalCop: annual.jaz,
    hpPvShare: annual.withBattery.hpPvShare,
    buildingElectricityKwh: annual.buildingElectricityKwh,
    boilerEfficiency,
  };
}

/** Rounds each field and checks it against Project 1's allowed range. */
export function mapToIrrSizing(annual: AnnualResult, boilerEfficiency: number): { sizing: IrrSizing; issues: MappingIssue[] } {
  const raw = rawSizing(annual, boilerEfficiency);
  const issues: MappingIssue[] = [];
  const sizing = {} as IrrSizing;
  for (const key of IRR_FIELD_KEYS) {
    const spec = IRR_FIELDS[key];
    const value = raw[key];
    if (value === null || !Number.isFinite(value)) {
      issues.push({ path: `input.${key}`, message: `${spec.label} is not available from the simulation` });
      continue;
    }
    const rounded = roundTo(value, spec.digits);
    if (rounded < spec.min || rounded > spec.max) {
      issues.push({ path: `input.${key}`, message: `${spec.label} ${rounded} is outside ${spec.min}–${spec.max} ${spec.unit}` });
    }
    sizing[key] = rounded;
  }
  return { sizing, issues };
}

/** Project 1 scenario input: its defaults with the mapped sizing fields on top. */
export function mergeOverDefaults<T extends Record<string, unknown>>(defaults: T, sizing: IrrSizing): T & IrrSizing {
  return { ...defaults, ...sizing };
}

export function scenarioName(buildingName: string): string {
  return `${buildingName} – sized by Heatload Yield Modeller`;
}
