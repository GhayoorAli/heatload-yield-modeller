import type { Wave } from "@/domain/waves";

/** Badge status per wave; shared by server and client components (never in a "use client" file). */
export const WAVE_STATUS: Record<Wave, "good" | "neutral" | "warning"> = { welle1: "good", welle2: "neutral", pruefen: "warning" };

export const MAX_COMPARE = 4;

export function parseCompareIds(raw: string | string[] | undefined): number[] {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part))
    .map(Number);
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}
