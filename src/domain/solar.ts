/**
 * Sun position from date, UTC time and location, using Spencer's (1971) Fourier series for
 * declination and the equation of time (as given in Iqbal, "An Introduction to Solar
 * Radiation", 1983). Accuracy of a few hundredths of a degree is ample for hourly PV.
 * Azimuths are measured from south, positive towards west, like PVGIS "aspect".
 */

const DEG = Math.PI / 180;

/** PVGIS SARAH timestamps are hh:10 UTC; irradiance is sampled at that instant. */
export const PVGIS_MINUTE_OFFSET_H = 10 / 60;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export interface SunPosition {
  /** Cosine of the zenith angle; ≤ 0 means the sun is below the horizon. */
  cosZenith: number;
  zenithRad: number;
  /** Azimuth from south, positive towards west [rad]. */
  azimuthRad: number;
}

/** Declination [rad] and equation of time [min] for day-of-year n (1-based). */
export function declinationAndEquationOfTime(dayOfYear: number, year: number): { declinationRad: number; equationOfTimeMin: number } {
  const g = (2 * Math.PI * (dayOfYear - 1)) / daysInYear(year);
  const declinationRad =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const equationOfTimeMin = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  return { declinationRad, equationOfTimeMin };
}

/** Sun position for a UTC hour of the year (0-based) plus a minute offset within the hour. */
export function sunPosition(latDeg: number, lonDeg: number, year: number, hourOfYear: number, offsetH: number = PVGIS_MINUTE_OFFSET_H): SunPosition {
  const dayOfYear = Math.floor(hourOfYear / 24) + 1;
  const utcHour = (hourOfYear % 24) + offsetH;
  const { declinationRad: d, equationOfTimeMin } = declinationAndEquationOfTime(dayOfYear, year);
  const solarTimeH = utcHour + lonDeg / 15 + equationOfTimeMin / 60;
  const w = (solarTimeH - 12) * 15 * DEG;
  const phi = latDeg * DEG;
  const cosZenith = Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(w);
  const zenithRad = Math.acos(Math.max(-1, Math.min(1, cosZenith)));
  const azimuthRad = Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(phi) - Math.tan(d) * Math.cos(phi));
  return { cosZenith, zenithRad, azimuthRad };
}

/** cos θ of the angle between the sun and the normal of a plane with tilt β and aspect γ (from south, + west). */
export function cosIncidence(sun: SunPosition, tiltDeg: number, aspectDeg: number): number {
  const beta = tiltDeg * DEG;
  return Math.cos(sun.zenithRad) * Math.cos(beta) + Math.sin(sun.zenithRad) * Math.sin(beta) * Math.cos(sun.azimuthRad - aspectDeg * DEG);
}
