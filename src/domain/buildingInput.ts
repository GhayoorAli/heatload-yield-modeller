import { z } from "zod";
import { CONSTRUCTION_BANDS, type BuildingSpec, type ConstructionBand, type UValues } from "./building";

/**
 * A building entered by the user. Only name, city, construction period, floor area and
 * floors are required; everything else falls back to the typical value of the
 * construction period, the same rules the 40 sample buildings were generated with
 * (pipeline/generate_buildings.py, build brief 6.3).
 */

/** Cited typical U-values [W/m²K] per construction period; source in docs/research_uvalues.md. */
export const TYPICAL_U_VALUES: Record<ConstructionBand, UValues> = {
  before_1978: { wall: 1.0, roof: 1.3, window: 4.3, floor: 1.2 },
  "1979_1994": { wall: 0.6, roof: 0.4, window: 3.2, floor: 0.6 },
  "1995_2001": { wall: 0.5, roof: 0.3, window: 1.9, floor: 0.6 },
  "2002_2015": { wall: 0.4, roof: 0.2, window: 1.5, floor: 0.5 },
  from_2016: { wall: 0.28, roof: 0.2, window: 1.3, floor: 0.35 },
};

/** Radiator design supply temperature: older buildings run hotter. */
export const TYPICAL_SUPPLY_TEMP_C: Record<ConstructionBand, number> = { before_1978: 70, "1979_1994": 66, "1995_2001": 62, "2002_2015": 58, from_2016: 55 };

/** Midpoints of the ranges the sample portfolio is drawn from. */
export const TYPICAL = {
  aspectRatio: 2,
  windowRatio: 0.4,
  boilerEfficiency: 0.92,
  electricityKwhM2: 90,
  dhwKwhM2: 3.5,
  /** Ventilation heat recovery is standard only in the newest band. */
  heatRecoveryNewest: 0.68,
} as const;

export interface BuildingFieldSpec {
  label: string;
  /** "ratio" fields are stored as fractions and edited in percent. */
  unit: string;
  min: number;
  max: number;
  integer?: boolean;
  hint?: string;
}

const U_RANGE = { min: 0.05, max: 6 } as const;

/** Every numeric field of a building with its allowed range; drives the schema and the form. */
export const BUILDING_FIELDS = {
  bgfM2: { label: "Gross floor area (BGF)", unit: "m²", min: 100, max: 200_000, hint: "All floors added together" },
  floors: { label: "Floors", unit: "", min: 1, max: 60, integer: true },
  aspectRatio: { label: "Length ÷ width of the footprint", unit: "", min: 1, max: 10 },
  roofAreaM2: { label: "Roof area", unit: "m²", min: 0, max: 200_000, hint: "At most the footprint (BGF ÷ floors)" },
  windowRatio: { label: "Window share of the facade", unit: "ratio", min: 0.05, max: 0.95 },
  uWall: { label: "U-value wall", unit: "W/m²K", ...U_RANGE },
  uRoof: { label: "U-value roof", unit: "W/m²K", ...U_RANGE },
  uWindow: { label: "U-value window", unit: "W/m²K", ...U_RANGE },
  uFloor: { label: "U-value ground floor", unit: "W/m²K", ...U_RANGE },
  airChange: { label: "Air change rate", unit: "1/h", min: 0, max: 3 },
  heatRecovery: { label: "Ventilation heat recovery", unit: "ratio", min: 0, max: 0.95 },
  boilerEfficiency: { label: "Existing boiler efficiency", unit: "ratio", min: 0.5, max: 1.1 },
  designSupplyTempC: { label: "Design supply temperature", unit: "°C", min: 35, max: 90 },
  electricityKwhA: { label: "Tenant electricity", unit: "kWh/a", min: 0, max: 50_000_000 },
  dhwKwhA: { label: "Hot water heat", unit: "kWh/a", min: 0, max: 50_000_000 },
} as const satisfies Record<string, BuildingFieldSpec>;

export type BuildingFieldKey = keyof typeof BUILDING_FIELDS;
export const BUILDING_FIELD_KEYS = Object.keys(BUILDING_FIELDS) as BuildingFieldKey[];
/** Fields the user must enter; the rest have a typical value. */
export const REQUIRED_BUILDING_FIELDS = ["bgfM2", "floors"] as const satisfies readonly BuildingFieldKey[];
export type OptionalBuildingFieldKey = Exclude<BuildingFieldKey, (typeof REQUIRED_BUILDING_FIELDS)[number]>;
export const OPTIONAL_BUILDING_FIELDS = BUILDING_FIELD_KEYS.filter((k): k is OptionalBuildingFieldKey => !(REQUIRED_BUILDING_FIELDS as readonly string[]).includes(k));

export const MAX_NAME_LENGTH = 80;

function field(key: BuildingFieldKey) {
  const spec: BuildingFieldSpec = BUILDING_FIELDS[key];
  const base = spec.integer ? z.number().int() : z.number();
  return base.min(spec.min).max(spec.max);
}

export const buildingInputSchema = z
  .strictObject({
    name: z.string().trim().min(1, "Enter a name").max(MAX_NAME_LENGTH),
    cityId: z.number().int().positive(),
    constructionBand: z.enum(CONSTRUCTION_BANDS),
    bgfM2: field("bgfM2"),
    floors: field("floors"),
    aspectRatio: field("aspectRatio").optional(),
    roofAreaM2: field("roofAreaM2").optional(),
    windowRatio: field("windowRatio").optional(),
    uWall: field("uWall").optional(),
    uRoof: field("uRoof").optional(),
    uWindow: field("uWindow").optional(),
    uFloor: field("uFloor").optional(),
    airChange: field("airChange").optional(),
    heatRecovery: field("heatRecovery").optional(),
    boilerEfficiency: field("boilerEfficiency").optional(),
    designSupplyTempC: field("designSupplyTempC").optional(),
    electricityKwhA: field("electricityKwhA").optional(),
    dhwKwhA: field("dhwKwhA").optional(),
  })
  .superRefine((input, ctx) => {
    const footprint = footprintM2(input.bgfM2, input.floors);
    // PV goes on the roof; a roof larger than the footprint would overstate it.
    if (input.roofAreaM2 !== undefined && input.roofAreaM2 > footprint + 0.05) {
      ctx.addIssue({ code: "custom", path: ["roofAreaM2"], message: `Roof area cannot exceed the footprint of ${footprint} m² (BGF ÷ floors)` });
    }
  });

export type BuildingInput = z.infer<typeof buildingInputSchema>;
export type NewBuilding = Omit<BuildingSpec, "id">;

const round = (value: number, digits: number) => Number(value.toFixed(digits));

export function footprintM2(bgfM2: number, floors: number): number {
  return round(bgfM2 / floors, 1);
}

/** Air change falls from 1.0 h⁻¹ (oldest band) to 0.6 h⁻¹ (newest): older buildings leak more. */
export function typicalAirChange(band: ConstructionBand): number {
  return round(1 - 0.1 * CONSTRUCTION_BANDS.indexOf(band), 2);
}

/** Typical value of every optional field for a construction period and size. */
export function typicalBuildingValues(band: ConstructionBand, bgfM2: number, floors: number): Record<OptionalBuildingFieldKey, number> {
  const u = TYPICAL_U_VALUES[band];
  return {
    aspectRatio: TYPICAL.aspectRatio,
    roofAreaM2: footprintM2(bgfM2, floors),
    windowRatio: TYPICAL.windowRatio,
    uWall: u.wall,
    uRoof: u.roof,
    uWindow: u.window,
    uFloor: u.floor,
    airChange: typicalAirChange(band),
    heatRecovery: band === "from_2016" ? TYPICAL.heatRecoveryNewest : 0,
    boilerEfficiency: TYPICAL.boilerEfficiency,
    designSupplyTempC: TYPICAL_SUPPLY_TEMP_C[band],
    electricityKwhA: Math.round(bgfM2 * TYPICAL.electricityKwhM2),
    dhwKwhA: Math.round(bgfM2 * TYPICAL.dhwKwhM2),
  };
}

/** A validated input with every optional field filled in: the building the engine simulates. */
export function resolveBuildingInput(input: BuildingInput): NewBuilding {
  const typical = typicalBuildingValues(input.constructionBand, input.bgfM2, input.floors);
  const pick = (key: OptionalBuildingFieldKey) => input[key] ?? typical[key];
  return {
    name: input.name,
    cityId: input.cityId,
    constructionBand: input.constructionBand,
    bgfM2: input.bgfM2,
    floors: input.floors,
    aspectRatio: pick("aspectRatio"),
    roofAreaM2: pick("roofAreaM2"),
    windowRatio: pick("windowRatio"),
    uValues: { wall: pick("uWall"), roof: pick("uRoof"), window: pick("uWindow"), floor: pick("uFloor") },
    airChange: pick("airChange"),
    heatRecovery: pick("heatRecovery"),
    boilerEfficiency: pick("boilerEfficiency"),
    designSupplyTempC: pick("designSupplyTempC"),
    electricityKwhA: pick("electricityKwhA"),
    dhwKwhA: pick("dhwKwhA"),
  };
}
