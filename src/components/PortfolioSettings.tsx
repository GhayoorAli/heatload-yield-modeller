"use client";

import { useState, useTransition } from "react";
import { savePortfolioAssumptionsAction } from "@/app/actions";
import { ASSUMPTIONS, defaultAssumptions, type AssumptionKey, type Assumptions } from "@/domain/assumptions";
import { displayUnit, parseField, toDisplay } from "@/lib/assumptionDisplay";
import { Button } from "./ui";

/** Parameters worth setting once for the whole portfolio: sizing rule, battery and wave thresholds. */
const KEYS: AssumptionKey[] = ["bivalencePointC", "batteryKwhPerKwp", "wave1MinCoverage", "wave1MinJaz", "wave1MinCo2Reduction", "wave2MinJaz"];

export function PortfolioSettings({ effective }: { effective: Assumptions }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(KEYS.map((k) => [k, String(toDisplay(k, effective[k]))])) as Record<string, string>);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const parsed = KEYS.map((k) => [k, parseField(k, draft[k])] as const);
  const errors = Object.fromEntries(parsed.flatMap(([k, p]) => ("error" in p ? [[k, p.error]] : []))) as Record<string, string>;

  const save = (values: Record<string, string>) =>
    start(async () => {
      const defaults = defaultAssumptions();
      const overrides: Record<string, number> = {};
      for (const key of KEYS) {
        const p = parseField(key, values[key]);
        if ("value" in p && p.value !== defaults[key]) overrides[key] = p.value;
      }
      const response = await savePortfolioAssumptionsAction(overrides);
      setMessage(response.ok ? { kind: "ok", text: "Saved. All buildings were re-simulated." } : { kind: "error", text: response.error });
    });

  const reset = () => {
    const defaults = defaultAssumptions();
    const next = Object.fromEntries(KEYS.map((k) => [k, String(toDisplay(k, defaults[k]))]));
    setDraft(next);
    save(next);
  };

  return (
    <details className="mb-6 rounded-lg border border-line bg-card">
      <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">Portfolio settings: sizing rule and wave thresholds</summary>
      <form
        className="border-t border-line px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
        }}
      >
        <p className="mb-3 max-w-3xl text-sm text-ink-2">These apply to every building unless a building has its own value. Saving re-simulates the whole portfolio.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KEYS.map((key) => (
            <label key={key} className="block text-sm">
              <span className="flex justify-between gap-2">
                <span>{ASSUMPTIONS[key].label}</span>
                <span className="text-xs text-ink-3">{displayUnit(key)}</span>
              </span>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={draft[key]}
                onChange={(e) => {
                  setDraft({ ...draft, [key]: e.target.value });
                  setMessage(null);
                }}
                aria-invalid={errors[key] ? true : undefined}
                aria-describedby={errors[key] ? `portfolio-${key}-error` : undefined}
                className={`tabular mt-1 h-8 w-full rounded-md border bg-card px-2 text-sm ${errors[key] ? "border-critical" : "border-line"}`}
              />
              {errors[key] && (
                <span id={`portfolio-${key}-error`} className="mt-0.5 block text-xs text-critical">
                  {errors[key]}
                </span>
              )}
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Button type="submit" variant="primary" disabled={pending || Object.keys(errors).length > 0}>
            {pending ? "Saving…" : "Save portfolio settings"}
          </Button>
          <Button type="button" onClick={reset} disabled={pending}>
            Reset to defaults
          </Button>
          <p aria-live="polite" className={`text-sm ${message?.kind === "error" ? "text-critical" : "text-ink-2"}`}>
            {message && `${message.kind === "error" ? "✕" : "✓"} ${message.text}`}
          </p>
        </div>
      </form>
    </details>
  );
}
