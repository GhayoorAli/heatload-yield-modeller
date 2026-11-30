import { BUILDING_FIELDS, type BuildingFieldKey, type BuildingFieldSpec } from "@/domain/buildingInput";

/** Display helpers for the "Add building" form: ratios are stored as fractions and edited in percent. */

const spec = (key: BuildingFieldKey): BuildingFieldSpec => BUILDING_FIELDS[key];
const isRatio = (key: BuildingFieldKey) => spec(key).unit === "ratio";

export function toFieldDisplay(key: BuildingFieldKey, value: number): number {
  return isRatio(key) ? Number((value * 100).toPrecision(10)) : value;
}

export function fromFieldDisplay(key: BuildingFieldKey, value: number): number {
  return isRatio(key) ? Number((value / 100).toPrecision(10)) : value;
}

export function fieldUnit(key: BuildingFieldKey): string {
  return isRatio(key) ? "%" : spec(key).unit;
}

/** Parses one edited field; returns the stored value or an error text. */
export function parseBuildingField(key: BuildingFieldKey, text: string): { value: number } | { error: string } {
  const s = spec(key);
  const n = Number(text);
  if (text.trim() === "" || !Number.isFinite(n)) return { error: "Enter a number" };
  if (s.integer && !Number.isInteger(n)) return { error: "Enter a whole number" };
  const value = fromFieldDisplay(key, n);
  if (value < s.min || value > s.max) return { error: `Allowed ${toFieldDisplay(key, s.min)} to ${toFieldDisplay(key, s.max)}` };
  return { value };
}
