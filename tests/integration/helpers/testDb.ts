import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { loadProcessedData, type ProcessedData } from "@/server/data/processed";
import { loadReferenceCases, loadReferenceSeries } from "@/server/data/references";
import * as schema from "@/server/db/schema";
import type { Database } from "@/server/db/types";
import { createPortfolioRepository } from "@/server/portfolioRepository";
import { createPortfolioService } from "@/server/portfolioService";
import { seedProcessedData } from "@/server/seed";
import { createValidationService, seedReferenceCases } from "@/server/validationService";

/** Fresh in-memory Postgres with the real migrations applied. */
export async function createTestDb(): Promise<{ db: Database; close: () => Promise<void> }> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return { db, close: () => client.close() };
}

let cachedData: Promise<ProcessedData> | undefined;
/** The processed CSVs, parsed once per test file. */
export function processedData(): Promise<ProcessedData> {
  cachedData ??= loadProcessedData();
  return cachedData;
}

/** In-memory database seeded with the full portfolio and references, plus wired services. */
export async function createSeededContext() {
  const { db, close } = await createTestDb();
  await seedProcessedData(db, await processedData());
  await seedReferenceCases(db, await loadReferenceCases());
  const repository = createPortfolioRepository(db);
  return {
    db,
    close,
    repository,
    portfolio: createPortfolioService(repository),
    validation: createValidationService({ db, loadSeries: (file) => loadReferenceSeries(file) }),
  };
}
