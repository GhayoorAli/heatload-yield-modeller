import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { Database } from "./types";
import * as schema from "./schema";

const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export interface Connection {
  db: Database;
  kind: "postgres" | "pglite";
  close: () => Promise<void>;
}

/**
 * DATABASE_URL set   → PostgreSQL via postgres.js (docker compose Postgres 16 on 5441).
 * DATABASE_URL unset → embedded PGlite in .data/pglite (or PGLITE_DATA_DIR), so
 *                      `pnpm dev` works without installing anything.
 * Migrations run on connect; drizzle's migrator skips applied ones.
 * Shared by the app (via client.ts) and the command-line scripts.
 */
export async function connect(): Promise<Connection> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const client = postgres(url, { max: 5, onnotice: () => {} });
    const db = drizzlePostgres(client, { schema });
    await migratePostgres(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return { db, kind: "postgres", close: () => client.end() };
  }

  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  // PGlite does not create its data directory.
  await mkdir(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, kind: "pglite", close: () => client.close() };
}
