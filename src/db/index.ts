import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: NodePgDatabase;
};

// Connecting lazily (on first real use) instead of at import time means
// `next build` can collect route metadata without a live DATABASE_URL —
// only requests that actually touch the DB need it configured.
function getPool(): Pool {
  if (globalForDb.__arenaNextJsPostgresqlPool) {
    return globalForDb.__arenaNextJsPostgresqlPool;
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  const newPool = new Pool({
    connectionString: databaseUrl,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  // Always cache globally (prevents pool leak in production too)
  globalForDb.__arenaNextJsPostgresqlPool = newPool;
  return newPool;
}

function getDb(): NodePgDatabase {
  if (globalForDb.__arenaNextJsPostgresqlDb) {
    return globalForDb.__arenaNextJsPostgresqlDb;
  }
  const instance = drizzle(getPool());
  // Always cache globally (prevents pool leak in production too)
  globalForDb.__arenaNextJsPostgresqlDb = instance;
  return instance;
}

function lazyProxy<T extends object>(getInstance: () => T): T {
  return new Proxy({} as T, {
    get(_target, prop, _receiver) {
      const instance = getInstance();
      const value = Reflect.get(instance as object, prop);
      return typeof value === "function" ? value.bind(instance) : value;
    },
  });
}

export const pool = lazyProxy(getPool);
export const db = lazyProxy(getDb);
