import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ApiError } from "./errors";

export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Db = { q: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

const globals = globalThis as unknown as { dropDb?: Promise<Db> };

export function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV !== "production" || process.env.DROP_LOCAL_DB === "1";
}

async function postgres(url: string): Promise<Db> {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  return {
    q: async <T>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(async <T>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[]);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

/** Embedded Postgres for local development and tests. Data dir omitted = in memory. */
export async function embedded(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(dataDir);
  await db.exec(await readFile(join(process.cwd(), "db/schema.sql"), "utf8"));
  return {
    q: async <T>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows,
    tx: (fn) => db.transaction((t) => fn(async <T>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params)).rows)) as never,
  };
}

export function getDb(): Promise<Db> {
  if (!databaseConfigured()) throw new ApiError(503, "Database is not configured on this deployment.");
  globals.dropDb ??= (async () => {
    if (process.env.DATABASE_URL) return postgres(process.env.DATABASE_URL);
    const { mkdirSync } = await import("node:fs");
    mkdirSync(".data", { recursive: true });
    return embedded(".data/pg");
  })().catch((error) => {
    globals.dropDb = undefined;
    throw error;
  });
  return globals.dropDb;
}
