import type { FastifyInstance } from "fastify";
import { config } from "../src/config.js";
import { prisma } from "../src/db.js";

export async function resetDb() {
  if (!config.DATABASE_URL.endsWith("_test")) {
    throw new Error("Refusing to wipe a database that isn't the test database");
  }
  await prisma.$executeRawUnsafe(
    "TRUNCATE TABLE audit_log, sessions, users RESTART IDENTITY CASCADE",
  );
}

// Logs in through the real demo login routes and returns the session cookie
export async function loginAs(app: FastifyInstance, kind: "patient" | "admin" | "clinician") {
  let url = "/auth/demo-login";
  if (kind !== "patient") {
    await prisma.user.create({ data: { role: kind, displayName: `Test ${kind}` } });
    url = `/auth/dev-login/${kind}`;
  }
  const res = await app.inject({ method: "GET", url });
  const raw = res.headers["set-cookie"];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const cookie = list.map((c) => c.split(";")[0]).join("; ");
  if (!cookie) throw new Error(`Login as ${kind} gave no cookie (status ${res.statusCode})`);
  return cookie;
}