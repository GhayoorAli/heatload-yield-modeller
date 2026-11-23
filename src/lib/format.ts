const LOCALE = "en-GB";
const DASH = "—";

// signDisplay "negative" hides the minus sign when a value rounds to zero ("-0").
function decimals(value: number, digits: number): string {
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: "negative" }).format(value);
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return decimals(value, digits);
}

export function formatPercent(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return DASH;
  return `${decimals(ratio * 100, digits)} %`;
}

/** Signed percent for deviations: "+2.3 %", "−4.1 %". */
export function formatDeviation(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return DASH;
  const text = decimals(Math.abs(ratio) * 100, digits);
  if (Number(text) === 0) return `${text} %`;
  return `${ratio < 0 ? "−" : "+"}${text} %`;
}

/** Energy with an automatic unit: kWh, MWh or GWh. */
export function formatEnergy(kwh: number | null | undefined): string {
  if (kwh === null || kwh === undefined || !Number.isFinite(kwh)) return DASH;
  const abs = Math.abs(kwh);
  if (abs >= 1_000_000) return `${decimals(kwh / 1_000_000, 2)} GWh`;
  if (abs >= 10_000) return `${decimals(kwh / 1000, 0)} MWh`;
  return `${decimals(kwh, 0)} kWh`;
}

export function formatUnit(value: number | null | undefined, unit: string, digits = 0): string {
  const text = formatNumber(value, digits);
  return text === DASH ? DASH : `${text} ${unit}`;
}

/** Compact number for chart axes: 1.2m, 850k. */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}${decimals(abs / 1_000_000, 1)}m`;
  if (abs >= 1_000) return `${sign}${decimals(abs / 1_000, 0)}k`;
  return decimals(value, 0);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return DASH;
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" }).format(new Date(iso));
}
