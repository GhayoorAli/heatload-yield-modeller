import { describe, expect, it } from "vitest";
import { displayUnit, fromDisplay, parseField, toDisplay } from "./assumptionDisplay";

describe("assumption display", () => {
  it("shows ratios in percent and other units unchanged", () => {
    expect(toDisplay("systemLosses", 0.14)).toBe(14);
    expect(fromDisplay("systemLosses", 14)).toBe(0.14);
    expect(toDisplay("bivalencePointC", -5)).toBe(-5);
    expect(displayUnit("systemLosses")).toBe("%");
    expect(displayUnit("carnotEfficiency")).toBe("");
    expect(displayUnit("dhwTempC")).toBe("°C");
  });

  it("parses a field and reports empty, non-numeric and out-of-range input", () => {
    expect(parseField("wave1MinCoverage", "85")).toEqual({ value: 0.85 });
    expect(parseField("wave1MinCoverage", "")).toEqual({ error: "Enter a number" });
    expect(parseField("wave1MinCoverage", "abc")).toEqual({ error: "Enter a number" });
    expect(parseField("wave1MinCoverage", "120")).toEqual({ error: "Allowed 0 to 100" });
  });
});
