"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createBuildingAction } from "@/app/actions";
import { BAND_LABELS, CONSTRUCTION_BANDS, type ConstructionBand } from "@/domain/building";
import { BUILDING_FIELDS, buildingInputSchema, MAX_NAME_LENGTH, typicalBuildingValues, type BuildingFieldKey, type OptionalBuildingFieldKey } from "@/domain/buildingInput";
import { fieldUnit, parseBuildingField, toFieldDisplay } from "@/lib/buildingForm";
import { Button, buttonClass, Card } from "./ui";

const SECTIONS: { title: string; hint: string; keys: OptionalBuildingFieldKey[] }[] = [
  { title: "Geometry", hint: "Shape of the building and the roof available for PV.", keys: ["aspectRatio", "roofAreaM2", "windowRatio"] },
  { title: "Envelope", hint: "Insulation of each component; lower loses less heat.", keys: ["uWall", "uRoof", "uWindow", "uFloor"] },
  { title: "Ventilation and heating", hint: "Air exchange and the existing heating system.", keys: ["airChange", "heatRecovery", "boilerEfficiency", "designSupplyTempC"] },
  { title: "Yearly demand", hint: "Electricity of the tenants, without the heat pump, and heat for hot water.", keys: ["electricityKwhA", "dhwKwhA"] },
];

const inputClass = (invalid: boolean) => `tabular mt-1 h-9 w-full rounded-md border bg-card px-2.5 text-sm ${invalid ? "border-critical" : "border-line"}`;

export function NewBuildingForm({ cities }: { cities: { id: number; name: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [cityId, setCityId] = useState(String(cities[0]?.id ?? ""));
  const [band, setBand] = useState<ConstructionBand>("1979_1994");
  const [bgf, setBgf] = useState("");
  const [floors, setFloors] = useState("");
  /** Optional fields the user changed; all others follow the typical values. */
  const [edited, setEdited] = useState<Partial<Record<OptionalBuildingFieldKey, string>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverIssues, setServerIssues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const bgfParsed = parseBuildingField("bgfM2", bgf);
  const floorsParsed = parseBuildingField("floors", floors);
  const typical = "value" in bgfParsed && "value" in floorsParsed ? typicalBuildingValues(band, bgfParsed.value, floorsParsed.value) : null;

  const shown = (key: OptionalBuildingFieldKey) => edited[key] ?? (typical ? String(toFieldDisplay(key, typical[key])) : "");

  // Assemble the input: required fields plus only the optional fields the user changed.
  const errors: Record<string, string> = {};
  const input: Record<string, unknown> = { name, cityId: Number(cityId), constructionBand: band };
  if ("value" in bgfParsed) input.bgfM2 = bgfParsed.value;
  else errors.bgfM2 = bgfParsed.error;
  if ("value" in floorsParsed) input.floors = floorsParsed.value;
  else errors.floors = floorsParsed.error;
  for (const [key, text] of Object.entries(edited) as [OptionalBuildingFieldKey, string][]) {
    const parsed = parseBuildingField(key, text);
    if ("value" in parsed) input[key] = parsed.value;
    else errors[key] = parsed.error;
  }
  if (Object.keys(errors).length === 0) {
    const checked = buildingInputSchema.safeParse(input);
    if (!checked.success) for (const issue of checked.error.issues) errors[String(issue.path[0] ?? "")] ??= issue.message;
  } else if (name.trim() === "") {
    errors.name = "Enter a name";
  }
  const visibleError = (key: string, touched: boolean) => serverIssues[key] ?? (submitted || touched ? errors[key] : undefined);

  const clearServer = (key: string) => {
    if (serverIssues[key]) setServerIssues(({ [key]: _removed, ...rest }) => rest);
    setFormError(null);
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    start(async () => {
      const response = await createBuildingAction(input);
      if (response.ok) {
        router.push(`/buildings/${response.data.id}`);
        return;
      }
      setServerIssues(Object.fromEntries(response.issues.filter((i) => i.path).map((i) => [i.path, i.message])));
      setFormError(response.issues.some((i) => i.path) ? "Please correct the marked fields." : response.error);
    });
  };

  const numberField = (key: BuildingFieldKey, value: string, onChange: (text: string) => void, touched: boolean, required = false) => {
    const spec = BUILDING_FIELDS[key];
    const error = visibleError(key, touched);
    const hint = "hint" in spec ? spec.hint : undefined;
    return (
      <label key={key} className="block text-sm">
        <span className="flex justify-between gap-2">
          <span>
            {spec.label}
            {required && <span className="text-ink-3"> (required)</span>}
          </span>
          <span className="text-xs text-ink-3">{fieldUnit(key)}</span>
        </span>
        <input
          type="number"
          step="any"
          inputMode="decimal"
          value={value}
          required={required}
          onChange={(e) => {
            onChange(e.target.value);
            clearServer(key);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `new-${key}-error` : hint ? `new-${key}-hint` : undefined}
          className={inputClass(Boolean(error))}
        />
        {error ? (
          <span id={`new-${key}-error`} className="mt-0.5 block text-xs text-critical">
            {error}
          </span>
        ) : (
          hint && (
            <span id={`new-${key}-hint`} className="mt-0.5 block text-xs text-ink-3">
              {hint}
            </span>
          )
        )}
      </label>
    );
  };

  const nameError = visibleError("name", name !== "");
  const editedCount = Object.keys(edited).length;

  return (
    <form
      noValidate
      className="max-w-3xl space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span>
              Name<span className="text-ink-3"> (required)</span>
            </span>
            <input
              type="text"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              required
              onChange={(e) => {
                setName(e.target.value);
                clearServer("name");
              }}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "new-name-error" : undefined}
              className={inputClass(Boolean(nameError)).replace("tabular ", "")}
            />
            {nameError && (
              <span id="new-name-error" className="mt-0.5 block text-xs text-critical">
                {nameError}
              </span>
            )}
          </label>
          <label className="block text-sm">
            City
            <select
              value={cityId}
              onChange={(e) => {
                setCityId(e.target.value);
                clearServer("cityId");
              }}
              className={inputClass(Boolean(serverIssues.cityId))}
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="mt-0.5 block text-xs text-ink-3">{serverIssues.cityId ?? "Hourly weather is stored for these cities"}</span>
          </label>
          <label className="block text-sm">
            Construction period
            <select value={band} onChange={(e) => setBand(e.target.value as ConstructionBand)} className={inputClass(false)}>
              {CONSTRUCTION_BANDS.map((b) => (
                <option key={b} value={b}>
                  {BAND_LABELS[b]}
                </option>
              ))}
            </select>
            <span className="mt-0.5 block text-xs text-ink-3">Sets the typical insulation and heating values below</span>
          </label>
          {numberField("bgfM2", bgf, setBgf, bgf !== "", true)}
          {numberField("floors", floors, setFloors, floors !== "", true)}
        </div>
      </Card>

      <Card
        title="Details"
        actions={
          editedCount > 0 ? (
            <Button type="button" onClick={() => setEdited({})}>
              Reset to typical values
            </Button>
          ) : undefined
        }
      >
        <p className="mb-4 text-sm text-ink-2">
          {typical
            ? `Typical values for a building from ${BAND_LABELS[band]} are filled in. Change any you know better${editedCount > 0 ? `; ${editedCount} changed so far` : ""}.`
            : "Enter the floor area and the number of floors first; typical values for the construction period are then filled in here."}
        </p>
        <div className="space-y-5">
          {SECTIONS.map((section) => (
            <fieldset key={section.title} disabled={!typical}>
              <legend className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{section.title}</legend>
              <p className="mb-2 text-xs text-ink-3">{section.hint}</p>
              <div className="grid gap-3 sm:grid-cols-2">{section.keys.map((key) => numberField(key, shown(key), (text) => setEdited((cur) => ({ ...cur, [key]: text })), key in edited))}</div>
            </fieldset>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Adding…" : "Add building"}
        </Button>
        <Link href="/" className={buttonClass()}>
          Cancel
        </Link>
        <p role="status" aria-live="polite" className="text-sm text-critical">
          {formError ? `✕ ${formError}` : submitted && Object.keys(errors).length > 0 ? "✕ Please correct the marked fields." : ""}
        </p>
      </div>
    </form>
  );
}
