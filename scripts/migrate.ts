/**
 * Applies ./drizzle migrations to DATABASE_URL (Postgres / Supabase).
 * Usage: npm run db:migrate
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url || !/^postgres(ql)?:\/\//.test(url)) {
    console.log("DATABASE_URL is not a Postgres URL — local PGlite migrates itself on first request. Nothing to do.");
    return;
  }
  // Migrations need a session-mode connection (Supabase: port 5432, not the 6543 pooler).
  const client = postgres(process.env.DIRECT_DATABASE_URL ?? url, { max: 1 });
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Migrations applied.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
