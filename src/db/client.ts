import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/postgres";

// Respect search_path via connection string options; keep ssl off by default
export const pool = new Pool({ connectionString });
// Ensure search_path even if options is stripped by driver env parsing
pool.query("set search_path to eoc, public;").catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.warn("⚠️ Unable to set search_path", msg);
});

export const db = drizzle(pool);
