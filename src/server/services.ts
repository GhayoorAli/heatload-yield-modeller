import "server-only";
import { loadReferenceSeries } from "./data/references";
import { getDb } from "./db/client";
import { createIrrCheckerClient, irrConfigFromEnv } from "./irrCheckerClient";
import { createIrrCheckerService, type IrrCheckerService } from "./irrCheckerService";
import { createPortfolioRepository } from "./portfolioRepository";
import { createPortfolioService, type PortfolioService } from "./portfolioService";
import { createValidationService, type ValidationService } from "./validationService";

/** Composition root: wires services to the real database, data files and Project 1. */
export async function getPortfolioService(): Promise<PortfolioService> {
  return createPortfolioService(createPortfolioRepository(await getDb()));
}

export async function getValidationService(): Promise<ValidationService> {
  return createValidationService({ db: await getDb(), loadSeries: (file) => loadReferenceSeries(file) });
}

export async function getIrrCheckerService(): Promise<IrrCheckerService> {
  return createIrrCheckerService({ portfolio: await getPortfolioService(), client: createIrrCheckerClient(irrConfigFromEnv()) });
}
