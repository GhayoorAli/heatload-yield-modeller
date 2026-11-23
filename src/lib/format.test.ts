import { describe, expect, it } from "vitest";
import { formatCompact, formatDeviation, formatEnergy, formatNumber, formatPercent, formatUnit } from "./format";

describe("format", () => {
  it("formats numbers with grouping and a dash for missing values", () => {
    expect(formatNumber(1234.5, 1)).toBe("1,234.5");
    expect(formatNumber(null)).toBe("—");
    expect(formatNumber(Number.NaN)).toBe("—");
  });

  it("never shows a negative zero", () => {
    expect(formatNumber(-0.001, 1)).toBe("0.0");
  });

  it("formats ratios as percent", () => {
    expect(formatPercent(0.1234)).toBe("12.3 %");
  });

  it("formats signed deviations", () => {
    expect(formatDeviation(0.023)).toBe("+2.3 %");
    expect(formatDeviation(-0.041)).toBe("−4.1 %");
    expect(formatDeviation(0.0001)).toBe("0.0 %");
  });

  it("picks an energy unit", () => {
    expect(formatEnergy(950)).toBe("950 kWh");
    expect(formatEnergy(850_000)).toBe("850 MWh");
    expect(formatEnergy(12_340_000)).toBe("12.34 GWh");
  });

  it("formats compact axis labels and units", () => {
    expect(formatCompact(1_250_000)).toBe("1.3m");
    expect(formatCompact(-85_000)).toBe("−85k");
    expect(formatUnit(3.456, "kW", 1)).toBe("3.5 kW");
    expect(formatUnit(null, "kW")).toBe("—");
  });
});
