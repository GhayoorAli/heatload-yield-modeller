import { BAND_LABELS } from "@/domain/building";
import { WAVE_LABELS } from "@/domain/waves";
import { roundTo, toCsv, type CsvColumn } from "@/lib/csv";
import type { AnnualResult } from "@/domain/simulate";
import type { ReferenceCase, ValidationOutcome } from "@/domain/validation";
import type { City, StoredBuilding } from "./portfolioRepository";
import type { PortfolioRow } from "./portfolioService";
import type { StoredRun } from "./validationService";

/** API shape of one portfolio row: building facts plus the annual KPIs. */
export function portfolioItem({ building, city, annual, warnings }: PortfolioRow) {
  return { id: building.id, name: building.name, city: city.name, constructionBand: building.constructionBand, bgfM2: building.bgfM2, custom: building.custom, kpis: annualKpis(annual), warnings };
}

const PORTFOLIO_CSV_COLUMNS: CsvColumn<PortfolioRow>[] = [
  { header: "id", value: (r) => r.building.id },
  { header: "name", value: (r) => r.building.name },
  { header: "city", value: (r) => r.city.name },
  { header: "construction_period", value: (r) => BAND_LABELS[r.building.constructionBand] },
  { header: "bgf_m2", value: (r) => r.building.bgfM2 },
  { header: "design_heat_load_kw", value: (r) => roundTo(r.annual.designHeatLoadKw, 1) },
  { header: "heat_demand_kwh_a", value: (r) => roundTo(r.annual.heatDemandKwh, 0) },
  { header: "specific_heat_demand_kwh_m2a", value: (r) => roundTo(r.annual.specificHeatDemandKwhM2, 1) },
  { header: "heat_pump_kw", value: (r) => roundTo(r.annual.hpRatedKw, 1) },
  { header: "bivalence_point_c", value: (r) => r.annual.bivalencePointC },
  { header: "coverage", value: (r) => roundTo(r.annual.coverage, 4) },
  { header: "jaz", value: (r) => roundTo(r.annual.jaz, 2) },
  { header: "pv_kwp", value: (r) => roundTo(r.annual.pvKwp, 1) },
  { header: "pv_specific_yield_kwh_kwp", value: (r) => roundTo(r.annual.pvSpecificYield, 1) },
  { header: "battery_kwh", value: (r) => roundTo(r.annual.batteryKwh, 1) },
  { header: "self_consumption", value: (r) => roundTo(r.annual.withBattery.selfConsumptionRatio, 4) },
  { header: "self_consumption_without_battery", value: (r) => roundTo(r.annual.withoutBattery.selfConsumptionRatio, 4) },
  { header: "autarky", value: (r) => roundTo(r.annual.withBattery.autarky, 4) },
  { header: "co2_before_t_a", value: (r) => roundTo(r.annual.co2BeforeT, 1) },
  { header: "co2_after_t_a", value: (r) => roundTo(r.annual.co2AfterT, 1) },
  { header: "co2_reduction", value: (r) => roundTo(r.annual.co2Reduction, 4) },
  { header: "wave", value: (r) => WAVE_LABELS[r.annual.wave] },
  { header: "plausibility_notes", value: (r) => r.warnings.map((w) => w.code).join(" ") },
  { header: "source", value: (r) => (r.building.custom ? "own" : "sample") },
];

/** Portfolio as CSV for spreadsheets: one row per building, ratios as fractions. */
export function portfolioCsv(rows: PortfolioRow[]): string {
  return toCsv(rows, PORTFOLIO_CSV_COLUMNS);
}

export function annualKpis(a: AnnualResult) {
  return {
    designHeatLoadKw: a.designHeatLoadKw,
    specificDesignHeatLoadWm2: a.specificDesignHeatLoadWm2,
    heatDemandKwh: a.heatDemandKwh,
    specificHeatDemandKwhM2: a.specificHeatDemandKwhM2,
    heatPumpKw: a.hpRatedKw,
    coverage: a.coverage,
    jaz: a.jaz,
    pvKwp: a.pvKwp,
    pvSpecificYield: a.pvSpecificYield,
    selfConsumptionRatio: a.withBattery.selfConsumptionRatio,
    selfConsumptionRatioWithoutBattery: a.withoutBattery.selfConsumptionRatio,
    autarky: a.withBattery.autarky,
    co2BeforeT: a.co2BeforeT,
    co2AfterT: a.co2AfterT,
    co2Reduction: a.co2Reduction,
    wave: a.wave,
  };
}

export function buildingFacts(building: StoredBuilding, city: City) {
  return { ...building, city: { id: city.id, name: city.name, lat: city.lat, lon: city.lon, designTempC: city.designTempC, designTempSource: city.designTempSource } };
}

export function validationItem(reference: ReferenceCase, outcome: ValidationOutcome, lastRun: StoredRun | null) {
  return {
    id: reference.id,
    name: reference.name,
    kind: reference.kind,
    source: reference.source,
    citation: reference.citation,
    unit: reference.unit,
    referenceValue: outcome.referenceValue,
    engineValue: outcome.engineValue,
    deviation: outcome.deviation,
    tolerance: outcome.tolerance,
    ok: outcome.ok,
    lastRun,
  };
}
