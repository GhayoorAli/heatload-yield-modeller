import { mapToIrrSizing, mergeOverDefaults, scenarioName, type IrrSizing } from "@/domain/irrCheckerMapping";
import { ValidationError } from "./errors";
import type { DefaultsSource, IrrCheckerClient } from "./irrCheckerClient";
import type { PortfolioService } from "./portfolioService";

export interface SendResult {
  scenarioId: string;
  url: string;
  sizing: IrrSizing;
  defaultsSource: DefaultsSource;
}

/** "Send to IRR Checker": simulate, map, validate locally, merge over Project 1 defaults, create. */
export function createIrrCheckerService(deps: { portfolio: PortfolioService; client: IrrCheckerClient }) {
  return {
    async send(rawId: string): Promise<SendResult> {
      const { detail, result } = await deps.portfolio.simulation(rawId);
      const { sizing, issues } = mapToIrrSizing(result.annual, detail.building.boilerEfficiency);
      if (issues.length > 0) throw new ValidationError(issues);

      const defaults = await deps.client.getDefaults();
      const { id } = await deps.client.createScenario({
        name: scenarioName(detail.building.name),
        description: `${detail.city.name}, ${detail.building.bgfM2.toLocaleString("en-GB")} m² BGF. Heat pump, PV and battery sizing simulated hour by hour for one weather year.`,
        input: mergeOverDefaults(defaults.input, sizing),
      });
      return { scenarioId: id, url: deps.client.scenarioUrl(id), sizing, defaultsSource: defaults.source };
    },
  };
}

export type IrrCheckerService = ReturnType<typeof createIrrCheckerService>;
