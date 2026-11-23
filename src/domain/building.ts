import { z } from "zod";

/** Construction bands of the sample portfolio, oldest first. */
export const CONSTRUCTION_BANDS = ["before_1978", "1979_1994", "1995_2001", "2002_2015", "from_2016"] as const;
export type ConstructionBand = (typeof CONSTRUCTION_BANDS)[number];

export const BAND_LABELS: Record<ConstructionBand, string> = {
  before_1978: "before 1978",
  "1979_1994": "1979–1994",
  "1995_2001": "1995–2001",
  "2002_2015": "2002–2015",
  from_2016: "from 2016",
};

/** Storey height for the facade area; the heated volume uses 3.0 m (build brief 6.3). */
export const STOREY_HEIGHT_M = 3.5;
export const HEATED_HEIGHT_M = 3.0;

export const uValuesSchema = z.object({
  wall: z.number().positive(),
  roof: z.number().positive(),
  window: z.number().positive(),
  floor: z.number().positive(),
});
export type UValues = z.infer<typeof uValuesSchema>;

export const buildingSpecSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  cityId: z.number().int().positive(),
  constructionBand: z.enum(CONSTRUCTION_BANDS),
  bgfM2: z.number().positive(),
  floors: z.number().int().min(1),
  aspectRatio: z.number().min(1),
  roofAreaM2: z.number().nonnegative(),
  windowRatio: z.number().min(0).max(1),
  uValues: uValuesSchema,
  airChange: z.number().nonnegative(),
  heatRecovery: z.number().min(0).max(1),
  boilerEfficiency: z.number().positive(),
  designSupplyTempC: z.number(),
  electricityKwhA: z.number().nonnegative(),
  dhwKwhA: z.number().nonnegative(),
});
export type BuildingSpec = z.infer<typeof buildingSpecSchema>;

export interface Geometry {
  footprintM2: number;
  lengthM: number;
  widthM: number;
  facadeM2: number;
  windowM2: number;
  wallM2: number;
  roofM2: number;
  floorM2: number;
  envelopeM2: number;
  heatedVolumeM3: number;
}

/**
 * Rectangular block: footprint = BGF ÷ floors, L ÷ W = aspect ratio,
 * facade = perimeter × floors × storey height, windows = window ratio × facade.
 */
export function geometry(b: Pick<BuildingSpec, "bgfM2" | "floors" | "aspectRatio" | "windowRatio">): Geometry {
  const footprintM2 = b.bgfM2 / b.floors;
  const widthM = Math.sqrt(footprintM2 / b.aspectRatio);
  const lengthM = widthM * b.aspectRatio;
  const facadeM2 = 2 * (lengthM + widthM) * b.floors * STOREY_HEIGHT_M;
  const windowM2 = facadeM2 * b.windowRatio;
  const wallM2 = facadeM2 - windowM2;
  return {
    footprintM2,
    lengthM,
    widthM,
    facadeM2,
    windowM2,
    wallM2,
    roofM2: footprintM2,
    floorM2: footprintM2,
    envelopeM2: facadeM2 + 2 * footprintM2,
    heatedVolumeM3: b.bgfM2 * HEATED_HEIGHT_M,
  };
}

/** Position of a band between oldest (0) and newest (1). */
export function bandPosition(band: ConstructionBand): number {
  return CONSTRUCTION_BANDS.indexOf(band) / (CONSTRUCTION_BANDS.length - 1);
}
