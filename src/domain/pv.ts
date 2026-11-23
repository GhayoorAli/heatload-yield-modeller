/**
 * Own PV model, built from the same published physics PVGIS uses, so it can be validated
 * against measured yields:
 * - reflection losses at oblique incidence: Martin & Ruiz (2001), Solar Energy Materials &
 *   Solar Cells 70, 25–38, angular-loss coefficient a_r;
 * - module temperature: Faiman (2008), Prog. Photovolt. 16, 307–315, T_m = T_a + G ÷ (U0 + U1·v);
 * - power at irradiance and temperature: Huld et al. (2011), Solar Energy 85, 1803–1815,
 *   crystalline-silicon coefficients;
 * - system losses (cables, inverter, soiling, mismatch) as one share, like PVGIS "loss".
 */

export const STC_IRRADIANCE_W_M2 = 1000;
export const STC_MODULE_TEMP_C = 25;

/** Huld et al. (2011) coefficients k1..k6 for crystalline silicon (as used by PVGIS). */
export const HULD_CSI = [-0.017237, -0.040465, -0.004702, 0.000149, 0.00017, 0.000005] as const;

const DEG = Math.PI / 180;

/** Installed capacity [kWp] = roof area · usable share · power density */
export function installedCapacityKwp(roofAreaM2: number, usableShare: number, powerDensityKwpM2: number): number {
  return roofAreaM2 * usableShare * powerDensityKwpM2;
}

/** Beam incidence-angle modifier: (1 − exp(−cos θ ÷ a_r)) ÷ (1 − exp(−1 ÷ a_r)); 0 behind the plane. */
export function iamBeam(cosTheta: number, ar: number): number {
  if (cosTheta <= 0) return 0;
  return (1 - Math.exp(-cosTheta / ar)) / (1 - Math.exp(-1 / ar));
}

function martinRuizIsotropic(x: number, ar: number): number {
  const c1 = 4 / (3 * Math.PI);
  const c2 = 0.5 * ar - 0.154;
  return 1 - Math.exp((-1 / ar) * (c1 * x + c2 * x * x));
}

/** Sky-diffuse modifier for tilt β: x = sin β + (π − β − sin β) ÷ (1 + cos β). */
export function iamSkyDiffuse(tiltDeg: number, ar: number): number {
  const b = tiltDeg * DEG;
  return martinRuizIsotropic(Math.sin(b) + (Math.PI - b - Math.sin(b)) / (1 + Math.cos(b)), ar);
}

/** Ground-reflected modifier for tilt β: x = sin β + (β − sin β) ÷ (1 − cos β); 0 for a horizontal plane. */
export function iamGroundReflected(tiltDeg: number, ar: number): number {
  const b = tiltDeg * DEG;
  if (b < 1e-6) return 0;
  return martinRuizIsotropic(Math.sin(b) + (b - Math.sin(b)) / (1 - Math.cos(b)), ar);
}

export interface PlaneIrradiance {
  beamWm2: number;
  diffuseWm2: number;
  reflectedWm2: number;
}

/** Irradiance reaching the cells after reflection losses [W/m²]. */
export function effectiveIrradiance(g: PlaneIrradiance, cosTheta: number, tiltDeg: number, ar: number): number {
  return g.beamWm2 * iamBeam(cosTheta, ar) + g.diffuseWm2 * iamSkyDiffuse(tiltDeg, ar) + g.reflectedWm2 * iamGroundReflected(tiltDeg, ar);
}

/** Faiman: T_m = T_a + G ÷ (U0 + U1 · wind) */
export function moduleTempC(ambientC: number, irradianceWm2: number, windMs: number, u0: number, u1: number): number {
  return ambientC + irradianceWm2 / (u0 + u1 * Math.max(0, windMs));
}

/**
 * Huld: P ÷ P_STC = G' · (1 + k1 ln G' + k2 (ln G')² + T' (k3 + k4 ln G' + k5 (ln G')²) + k6 T'²),
 * G' = G ÷ 1000, T' = T_m − 25. Never negative.
 */
export function relativePower(irradianceWm2: number, moduleC: number): number {
  if (irradianceWm2 <= 0) return 0;
  const g = irradianceWm2 / STC_IRRADIANCE_W_M2;
  const l = Math.log(g);
  const t = moduleC - STC_MODULE_TEMP_C;
  const [k1, k2, k3, k4, k5, k6] = HULD_CSI;
  return Math.max(0, g * (1 + k1 * l + k2 * l * l + t * (k3 + k4 * l + k5 * l * l) + k6 * t * t));
}

/** DC [kW] = kWp · P ÷ P_STC */
export function dcPowerKw(kwp: number, irradianceWm2: number, moduleC: number): number {
  return kwp * relativePower(irradianceWm2, moduleC);
}

/** AC [kW] = DC · (1 − system losses) */
export function acPowerKw(dcKw: number, systemLosses: number): number {
  return dcKw * (1 - systemLosses);
}

export interface PvParams {
  systemLosses: number;
  faimanU0: number;
  faimanU1: number;
  iamAr: number;
}

export interface ArrayHour {
  irradiance: PlaneIrradiance;
  cosTheta: number;
  tiltDeg: number;
  ambientC: number;
  windMs: number;
}

/** AC output of one array for one hour. */
export function arrayOutputKw(kwp: number, h: ArrayHour, p: PvParams): number {
  const gEff = effectiveIrradiance(h.irradiance, h.cosTheta, h.tiltDeg, p.iamAr);
  return acPowerKw(dcPowerKw(kwp, gEff, moduleTempC(h.ambientC, gEff, h.windMs, p.faimanU0, p.faimanU1)), p.systemLosses);
}

/** Splits an in-plane total into beam, diffuse and the ground-reflected remainder. */
export function planeIrradiance(totalWm2: number, beamWm2: number, diffuseWm2: number): PlaneIrradiance {
  return { beamWm2, diffuseWm2, reflectedWm2: Math.max(0, totalWm2 - beamWm2 - diffuseWm2) };
}

/** Specific yield [kWh/kWp] = annual AC yield ÷ kWp */
export function specificYield(annualKwh: number, kwp: number): number {
  return kwp > 0 ? annualKwh / kwp : 0;
}
