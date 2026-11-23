import { z } from "zod";

/**
 * Single source of truth for every adjustable model parameter.
 *
 * The registry drives the Zod schema, the assumptions panel on the building page
 * and the methodology page, so a parameter is defined exactly once. Ratios are
 * stored as fractions (0.6 = 60 %).
 */

export const ASSUMPTION_GROUPS = [
  { id: "heatLoad", label: "Heat load" },
  { id: "heatPump", label: "Heat pump" },
  { id: "pv", label: "Photovoltaics" },
  { id: "battery", label: "Battery" },
  { id: "co2", label: "CO₂" },
  { id: "waves", label: "Rollout waves" },
] as const;
export type AssumptionGroupId = (typeof ASSUMPTION_GROUPS)[number]["id"];

export type AssumptionUnit = "°C" | "K" | "W/m²K" | "Ws/m³K" | "ratio" | "factor" | "1/K" | "kWp/m²" | "kWh/kWp" | "1/h" | "t/MWh";

export interface AssumptionSpec {
  label: string;
  group: AssumptionGroupId;
  unit: AssumptionUnit;
  defaultValue: number;
  min: number;
  max: number;
  source: string;
  help?: string;
}

export const ASSUMPTIONS = {
  // Heat load
  indoorTempC: { label: "Indoor design temperature θ_int", group: "heatLoad", unit: "°C", defaultValue: 20, min: 15, max: 24, source: "DIN EN 12831-1, offices" },
  thermalBridgeU: { label: "Thermal bridge surcharge ΔU_WB", group: "heatLoad", unit: "W/m²K", defaultValue: 0.05, min: 0, max: 0.15, source: "DIN V 4108-6 / GEG, flat rate with Beiblatt 2 details" },
  groundFactor: { label: "Ground floor temperature reduction f_ground", group: "heatLoad", unit: "factor", defaultValue: 0.5, min: 0.2, max: 1, source: "Build brief 7.1; simplified DIN EN 12831-1 ground correction" },
  heatingLimitOldC: { label: "Heating limit, oldest band", group: "heatLoad", unit: "°C", defaultValue: 15, min: 8, max: 20, source: "VDI 3807 / BDEW heating-limit practice; models internal and solar gains", help: "Interpolated linearly to the newest band." },
  heatingLimitNewC: { label: "Heating limit, newest band", group: "heatLoad", unit: "°C", defaultValue: 12, min: 8, max: 20, source: "VDI 3807 / BDEW heating-limit practice; models internal and solar gains" },
  setbackReduction: { label: "Night and weekend setback", group: "heatLoad", unit: "ratio", defaultValue: 0, min: 0, max: 0.5, source: "Optional; reduces space heat outside office hours (Mon–Fri 07–18 local)", help: "0 = no setback (default)." },

  // Heat pump
  bivalencePointC: { label: "Bivalence point θ_biv", group: "heatPump", unit: "°C", defaultValue: -5, min: -15, max: 5, source: "Build brief 7.3; re-green bivalent parallel operation" },
  flowTempMinC: { label: "Minimum supply temperature (at heating limit)", group: "heatPump", unit: "°C", defaultValue: 30, min: 20, max: 45, source: "Build brief 7.3" },
  dhwTempC: { label: "Domestic hot water temperature", group: "heatPump", unit: "°C", defaultValue: 55, min: 45, max: 65, source: "DVGW W 551 practice (≥ 55 °C at the outlet)" },
  maxSupplyTempC: { label: "Maximum heat pump supply temperature", group: "heatPump", unit: "°C", defaultValue: 65, min: 50, max: 80, source: "Typical propane (R290) air-water units" },
  carnotEfficiency: { label: "Carnot efficiency η_C", group: "heatPump", unit: "factor", defaultValue: 0.43, min: 0.25, max: 0.65, source: "Calibrated: mean over 20 EN 14511 points (A7/W35, A2/W35, A−7/W35, A−7/W55; sizes 04–13) of the R290 Viessmann Vitocal 250-A datasheet 6195458 (7/2023) = 0.4296" },
  capacitySlope: { label: "Capacity slope k", group: "heatPump", unit: "1/K", defaultValue: 0.025, min: 0, max: 0.05, source: "Build brief 7.3; air-water datasheet capacity curves" },

  // PV
  pvUsableRoofShare: { label: "Usable roof share", group: "pv", unit: "ratio", defaultValue: 0.6, min: 0, max: 1, source: "Build brief 7.4; setbacks, skylights, plant" },
  pvPowerDensity: { label: "Power density, east-west ballasted", group: "pv", unit: "kWp/m²", defaultValue: 0.12, min: 0.05, max: 0.25, source: "Build brief 7.4" },
  faimanU0: { label: "Module heat loss U0 (Faiman)", group: "pv", unit: "W/m²K", defaultValue: 26.9, min: 10, max: 40, source: "PVGIS free-standing c-Si (Faiman 2008)" },
  faimanU1: { label: "Module heat loss U1 per m/s wind (Faiman)", group: "pv", unit: "Ws/m³K", defaultValue: 6.2, min: 0, max: 15, source: "PVGIS free-standing c-Si (Faiman 2008)" },
  iamAr: { label: "Angular loss coefficient a_r", group: "pv", unit: "factor", defaultValue: 0.16, min: 0.05, max: 0.3, source: "Martin & Ruiz (2001), glass-covered c-Si modules" },
  systemLosses: { label: "System losses", group: "pv", unit: "ratio", defaultValue: 0.14, min: 0, max: 0.4, source: "PVGIS default loss=14" },

  // Battery
  batteryKwhPerKwp: { label: "Battery size per kWp PV", group: "battery", unit: "kWh/kWp", defaultValue: 0.5, min: 0, max: 3, source: "Commercial sizing practice; 0 disables the battery" },
  batteryCRate: { label: "C-rate", group: "battery", unit: "1/h", defaultValue: 0.5, min: 0.1, max: 2, source: "Build brief 7.5" },
  batteryRoundTripEfficiency: { label: "Round-trip efficiency η_rt", group: "battery", unit: "ratio", defaultValue: 0.92, min: 0.7, max: 1, source: "Build brief 7.5; LFP datasheets" },
  batteryMinSoc: { label: "Minimum state of charge", group: "battery", unit: "ratio", defaultValue: 0.1, min: 0, max: 0.5, source: "Build brief 7.5" },

  // CO₂ (identical to Project 1 defaults)
  gasEmissionFactor: { label: "Gas emission factor", group: "co2", unit: "t/MWh", defaultValue: 0.201, min: 0, max: 1, source: "UBA CO₂ emission factors (natural gas, 201 g/kWh); Project 1 default" },
  gridEmissionFactor: { label: "Grid electricity emission factor", group: "co2", unit: "t/MWh", defaultValue: 0.38, min: 0, max: 1.5, source: "UBA German electricity mix; Project 1 default" },

  // Waves
  wave1MinCoverage: { label: "Welle 1: minimum heat pump coverage", group: "waves", unit: "ratio", defaultValue: 0.85, min: 0, max: 1, source: "Build brief 7.6" },
  wave1MinJaz: { label: "Welle 1: minimum JAZ", group: "waves", unit: "factor", defaultValue: 2.8, min: 1, max: 7, source: "Build brief 7.6" },
  wave1MinCo2Reduction: { label: "Welle 1: minimum CO₂ reduction", group: "waves", unit: "ratio", defaultValue: 0.5, min: 0, max: 1, source: "Build brief 7.6" },
  wave2MinJaz: { label: "Welle 2: minimum JAZ", group: "waves", unit: "factor", defaultValue: 2.5, min: 1, max: 7, source: "Build brief 7.6" },
} as const satisfies Record<string, AssumptionSpec>;

export type AssumptionKey = keyof typeof ASSUMPTIONS;
export const ASSUMPTION_KEYS = Object.keys(ASSUMPTIONS) as AssumptionKey[];
export type Assumptions = Record<AssumptionKey, number>;

export function assumptionSpec(key: AssumptionKey): AssumptionSpec {
  return ASSUMPTIONS[key];
}

const shape = Object.fromEntries(
  ASSUMPTION_KEYS.map((key) => [key, z.number().min(ASSUMPTIONS[key].min).max(ASSUMPTIONS[key].max)]),
) as { [K in AssumptionKey]: z.ZodNumber };

export const assumptionsSchema = z.object(shape).strict();

/** Overrides may name any subset of parameters; unknown keys are rejected. */
export const assumptionOverridesSchema = assumptionsSchema.partial();
export type AssumptionOverrides = z.infer<typeof assumptionOverridesSchema>;

export function defaultAssumptions(): Assumptions {
  return Object.fromEntries(ASSUMPTION_KEYS.map((key) => [key, ASSUMPTIONS[key].defaultValue])) as Assumptions;
}

/** Merges overrides onto the defaults and validates the result. */
export function resolveAssumptions(overrides: AssumptionOverrides = {}): Assumptions {
  return assumptionsSchema.parse({ ...defaultAssumptions(), ...overrides });
}
