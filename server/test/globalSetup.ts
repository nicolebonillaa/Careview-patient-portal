import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import pg from "pg";
import { TEST_ENV } from "./env.js";

export default async function setup() {
  // Create the test database if it doesn't exist yet
  const admin = new pg.Client({
    connectionString: "postgresql://careview:careview@localhost:5432/postgres",
  });
  await admin.connect();
  const found = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'careview_test'");
  if (!found.rowCount) await admin.query("CREATE DATABASE careview_test");
  await admin.end();

  // Apply the migrations to it
  const configFlag = existsSync("prisma.config.ts") ? "" : "--config prisma7.config.ts";
  execSync(`npx prisma migrate deploy ${configFlag}`, {
    env: { ...process.env, ...TEST_ENV },
    stdio: "inherit",
  });
}