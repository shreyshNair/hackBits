import "server-only";
import path from "node:path";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type DB = PostgresJsDatabase<typeof schema>;

/**
 * Two drivers, one query builder:
 *  - DATABASE_URL=postgres://…  → postgres-js (Supabase, Neon, RDS, local Postgres). Run `npm run db:migrate`.
 *  - DATABASE_URL unset / pglite:// → embedded PGlite (real Postgres in WASM) persisted to ./.data,
 *    migrated automatically on first use. Zero-setup local development.
 */
const g = globalThis as unknown as { __hbDb?: Promise<DB> };

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      prepare: false, // required for transaction-mode poolers (Supabase :6543)
    });
    return drizzle({ client, schema });
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = url.startsWith("pglite://") ? url.slice("pglite://".length) : path.join(process.cwd(), ".data", "pglite");
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!g.__hbDb) {
    g.__hbDb = connect().catch((err) => {
      g.__hbDb = undefined;
      throw err;
    });
  }
  return g.__hbDb;
}

export { schema };
