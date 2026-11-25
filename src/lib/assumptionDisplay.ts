import { ASSUMPTIONS, assumptionSpec, type AssumptionKey } from "@/domain/assumptions";

/** Ratios are stored as fractions and edited in percent; everything else in its own unit. */
export function toDisplay(key: AssumptionKey, value: number): number {
  return ASSUMPTIONS[key].unit === "ratio" ? Number((value * 100).toPrecision(10)) : value;
}

export function fromDisplay(key: AssumptionKey, value: number): number {
  return ASSUMPTIONS[key].unit === "ratio" ? Number((value / 100).toPrecision(10)) : value;
}

export function displayUnit(key: AssumptionKey): string {
  const unit = ASSUMPTIONS[key].unit;
  return unit === "ratio" ? "%" : unit === "factor" ? "" : unit;
}

/** Parses one edited field; returns the stored value or an error text. */
export function parseField(key: AssumptionKey, text: string): { value: number } | { error: string } {
  const spec = assumptionSpec(key);
  const n = Number(text);
  if (text.trim() === "" || !Number.isFinite(n)) return { error: "Enter a number" };
  const value = fromDisplay(key, n);
  if (value < spec.min || value > spec.max) return { error: `Allowed ${toDisplay(key, spec.min)} to ${toDisplay(key, spec.max)}` };
  return { value };
}
