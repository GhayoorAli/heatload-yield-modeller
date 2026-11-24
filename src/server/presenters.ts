import type { BuildingSpec } from "@/domain/building";
import type { AnnualResult } from "@/domain/simulate";
import type { ReferenceCase, ValidationOutcome } from "@/domain/validation";
import type { City } from "./portfolioRepository";
import type { PortfolioRow } from "./portfolioService";
import type { StoredRun } from "./validationService";

/** API shape of one portfolio row: building facts plus the annual KPIs. */
export function portfolioItem({ building, city, annual }: PortfolioRow) {
  return { id: building.id, name: building.name, city: city.name, constructionBand: building.constructionBand, bgfM2: building.bgfM2, kpis: annualKpis(annual) };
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

export function buildingFacts(building: BuildingSpec, city: City) {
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
