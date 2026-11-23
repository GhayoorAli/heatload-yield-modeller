import { describe, expect, it } from "vitest";
import { cosIncidence, daysInYear, declinationAndEquationOfTime, isLeapYear, sunPosition } from "./solar";

const DEG = Math.PI / 180;

describe("formula: solarPosition", () => {
  it("knows leap years", () => {
    expect(isLeapYear(2020)).toBe(true);
    expect(isLeapYear(2019)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(daysInYear(2000)).toBe(366);
  });

  it("gives the solstice declinations (±23.4°)", () => {
    expect(declinationAndEquationOfTime(172, 2019).declinationRad / DEG).toBeCloseTo(23.4, 0);
    expect(declinationAndEquationOfTime(355, 2019).declinationRad / DEG).toBeCloseTo(-23.4, 0);
  });

  it("gives an equation of time of about +16 min in early November", () => {
    expect(declinationAndEquationOfTime(307, 2019).equationOfTimeMin).toBeCloseTo(16.4, 0);
  });

  it("puts the sun due south, at 90° − φ + δ elevation, at solar noon", () => {
    // Frankfurt, 21 June: solar noon ≈ 11:25 UTC (lon 8.68° → −34.7 min, EoT ≈ −1.6 min).
    const hour = 171 * 24 + 11;
    const sun = sunPosition(50.11, 8.68, 2019, hour, 25 / 60);
    const elevation = 90 - sun.zenithRad / DEG;
    expect(elevation).toBeCloseTo(90 - 50.11 + 23.44, 0);
    expect(Math.abs(sun.azimuthRad / DEG)).toBeLessThan(2);
  });

  it("puts the morning sun in the east (negative azimuth) and below the horizon at night", () => {
    expect(sunPosition(50.11, 8.68, 2019, 171 * 24 + 6).azimuthRad).toBeLessThan(0);
    expect(sunPosition(50.11, 8.68, 2019, 171 * 24 + 23).cosZenith).toBeLessThan(0);
  });

  it("gives cos θ = cos zenith for a horizontal plane", () => {
    const sun = sunPosition(50, 8, 2019, 4000);
    expect(cosIncidence(sun, 0, 0)).toBeCloseTo(Math.cos(sun.zenithRad), 12);
  });

  it("favours the east plane in the morning and the west plane in the afternoon", () => {
    const morning = sunPosition(50, 8, 2019, 171 * 24 + 7);
    const afternoon = sunPosition(50, 8, 2019, 171 * 24 + 15);
    expect(cosIncidence(morning, 10, -90)).toBeGreaterThan(cosIncidence(morning, 10, 90));
    expect(cosIncidence(afternoon, 10, 90)).toBeGreaterThan(cosIncidence(afternoon, 10, -90));
  });
});
