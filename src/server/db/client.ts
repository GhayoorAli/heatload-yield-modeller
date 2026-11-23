import "server-only";
import { connect } from "./connect";
import type { Database } from "./types";

// Survive Next.js hot reloads in development without opening new connections.
const globalForDb = globalThis as unknown as { dbPromise?: Promise<Database> };

export function getDb(): Promise<Database> {
  globalForDb.dbPromise ??= connect()
    .then((connection) => connection.db)
    .catch((error) => {
      globalForDb.dbPromise = undefined;
      throw error;
    });
  return globalForDb.dbPromise;
}
