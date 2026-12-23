import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { neon } from "@neondatabase/serverless";
import { SCHEMA_STATEMENTS } from "../api/_lib/schema.ts";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(resolve(".env.local"));
loadEnvFile(resolve(".env"));

const dbUrl = process.env.DATABASE_URL?.trim();
if (!dbUrl) {
  console.error("Error: DATABASE_URL is missing. Set it in .env.local or environment.");
  process.exit(1);
}

const sql = neon(dbUrl);

async function main() {
  for (let i = 0; i < SCHEMA_STATEMENTS.length; i += 1) {
    const stmt = SCHEMA_STATEMENTS[i];
    await sql.query(stmt);
  }
  const tables = await sql`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;
  console.log(
    `Applied ${SCHEMA_STATEMENTS.length} schema statements. Public tables:`,
    tables.map((t) => t.tablename).join(", ")
  );
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
