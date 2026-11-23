import type { BuildingSpec } from "./building";
import { HOURS_PER_YEAR, type Climate, type Profiles } from "./simulate";

/** Hand-checkable sample building used across the unit tests. */
export const SAMPLE_BUILDING: BuildingSpec = {
  id: 1,
  name: "Office Test 1",
  cityId: 1,
  constructionBand: "before_1978",
  bgfM2: 4000,
  floors: 4,
  aspectRatio: 2.5,
  roofAreaM2: 1000,
  windowRatio: 0.4,
  uValues: { wall: 1.2, roof: 0.8, window: 2.8, floor: 1.0 },
  airChange: 0.8,
  heatRecovery: 0,
  boilerEfficiency: 0.9,
  designSupplyTempC: 70,
  electricityKwhA: 400_000,
  dhwKwhA: 12_000,
};

/** Flat shape that sums to 1 over the year. */
export const FLAT_SHAPE: number[] = Array.from({ length: HOURS_PER_YEAR }, () => 1 / HOURS_PER_YEAR);

export const FLAT_PROFILES: Profiles = { g1: FLAT_SHAPE, dhw: FLAT_SHAPE };

/** Synthetic climate: sinusoidal temperature (−5…+25 °C), daylight irradiance 06–18 UTC. */
export function syntheticClimate(designTempC = -12): Climate {
  const tempC: number[] = [];
  const poa: number[] = [];
  for (let h = 0; h < HOURS_PER_YEAR; h++) {
    const day = Math.floor(h / 24);
    const hourOfDay = h % 24;
    tempC.push(10 - 15 * Math.cos((2 * Math.PI * day) / 365));
    poa.push(hourOfDay >= 6 && hourOfDay < 18 ? 500 * Math.sin((Math.PI * (hourOfDay - 6)) / 12) : 0);
  }
  const zero = poa.map(() => 0);
  const wind = poa.map(() => 2);
  // Treat all irradiance as diffuse so the fixture does not depend on sun position.
  return { latDeg: 50, lonDeg: 8.7, year: 2019, designTempC, tempC, windMs: wind, poaEastWm2: poa, poaWestWm2: poa, eastBeamWm2: zero, eastDiffuseWm2: poa, westBeamWm2: zero, westDiffuseWm2: poa };
}

export function constantClimate(tempC: number, poaWm2 = 0, designTempC = -12): Climate {
  const fill = (v: number) => Array.from({ length: HOURS_PER_YEAR }, () => v);
  return {
    latDeg: 50,
    lonDeg: 8.7,
    year: 2019,
    designTempC,
    tempC: fill(tempC),
    windMs: fill(2),
    poaEastWm2: fill(poaWm2),
    poaWestWm2: fill(poaWm2),
    eastBeamWm2: fill(0),
    eastDiffuseWm2: fill(poaWm2),
    westBeamWm2: fill(0),
    westDiffuseWm2: fill(poaWm2),
  };
}
