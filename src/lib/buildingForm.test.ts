import { describe, expect, it } from "vitest";
import { fieldUnit, fromFieldDisplay, parseBuildingField, toFieldDisplay } from "./buildingForm";

describe("building form fields", () => {
  it("shows ratios in percent and other units unchanged", () => {
    expect(toFieldDisplay("windowRatio", 0.4)).toBe(40);
    expect(fromFieldDisplay("windowRatio", 40)).toBe(0.4);
    expect(toFieldDisplay("boilerEfficiency", 0.92)).toBe(92);
    expect(toFieldDisplay("uWall", 0.28)).toBe(0.28);
    expect(fieldUnit("heatRecovery")).toBe("%");
    expect(fieldUnit("bgfM2")).toBe("m²");
    expect(fieldUnit("floors")).toBe("");
  });

  it("parses a field and reports empty, non-numeric and out-of-range input", () => {
    expect(parseBuildingField("bgfM2", "5000")).toEqual({ value: 5000 });
    expect(parseBuildingField("bgfM2", "")).toEqual({ error: "Enter a number" });
    expect(parseBuildingField("bgfM2", "abc")).toEqual({ error: "Enter a number" });
    expect(parseBuildingField("bgfM2", "50")).toEqual({ error: "Allowed 100 to 200000" });
    expect(parseBuildingField("windowRatio", "40")).toEqual({ value: 0.4 });
    expect(parseBuildingField("windowRatio", "99")).toEqual({ error: "Allowed 5 to 95" });
  });

  it("requires whole numbers where the field is an integer", () => {
    expect(parseBuildingField("floors", "4")).toEqual({ value: 4 });
    expect(parseBuildingField("floors", "4.5")).toEqual({ error: "Enter a whole number" });
    expect(parseBuildingField("floors", "0")).toEqual({ error: "Allowed 1 to 60" });
  });
});
