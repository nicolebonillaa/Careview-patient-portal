import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import type { FhirMedicationRequest, FhirObservation } from "../src/mappers.js";
import { prisma } from "../src/db.js";
import { bundle, fixture } from "./fixtures.js";
import { loginAs, resetDb } from "./helpers.js";
import { server } from "./msw.js";

const DEMO = "http://demo.test/fhir";
let app: FastifyInstance;

const get = (url: string, cookie?: string) =>
  app.inject({ method: "GET", url, headers: cookie ? { cookie } : {} });

beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(async () => {
  await resetDb();
});

describe("authentication", () => {
  it.each(["/auth/me", "/api/labs", "/api/medications", "/api/audit", "/api/clinician/patients"])(
    "returns 401 with no session: %s",
    async (url) => {
      expect((await get(url)).statusCode).toBe(401);
    },
  );
});

describe("roles", () => {
  it("returns 403 when a patient calls the admin audit route, and logs it", async () => {
    const cookie = await loginAs(app, "patient");
    expect((await get("/api/audit", cookie)).statusCode).toBe(403);

    const denied = await prisma.auditLog.findMany({ where: { action: "access.denied" } });
    expect(denied).toHaveLength(1);
    expect(denied[0]).toMatchObject({ resourceType: "/api/audit", status: "denied" });
  });

  it("returns 403 when a patient calls a clinician route", async () => {
    const cookie = await loginAs(app, "patient");
    expect((await get("/api/clinician/patients", cookie)).statusCode).toBe(403);
  });

  it("returns 403 when an admin or a clinician reads patient data", async () => {
    const admin = await loginAs(app, "admin");
    expect((await get("/api/medications", admin)).statusCode).toBe(403);
    await resetDb();
    const clinician = await loginAs(app, "clinician");
    expect((await get("/api/labs", clinician)).statusCode).toBe(403);
  });

  it("lets an admin read the audit log", async () => {
    const cookie = await loginAs(app, "admin");
    const res = await get("/api/audit", cookie);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ page: 1, pageSize: 25 });
  });
});

describe("patient data", () => {
  it("never uses a patient ID supplied by the client (IDOR)", async () => {
    const asked: (string | null)[] = [];
    const mine = { ...fixture<FhirObservation>("observation-a1c.json"), id: "obs-mine" };
    const theirs = { ...mine, id: "obs-theirs", valueQuantity: { value: 99, unit: "%" } };
    server.use(
      http.get(`${DEMO}/Observation`, ({ request }) => {
        const patient = new URL(request.url).searchParams.get("patient");
        asked.push(patient);
        return HttpResponse.json(bundle([patient === "patient-a" ? mine : theirs]));
      }),
    );

    const cookie = await loginAs(app, "patient");
    const attempts = ["/api/labs", "/api/labs?patient=patient-b", "/api/labs?patient=Patient/patient-b"];
    for (const url of attempts) {
      const res = await app.inject({
        method: "GET",
        url,
        headers: { cookie, "x-patient-id": "patient-b" },
      });
      expect(res.statusCode).toBe(200);
      const ids = res.json<{ labs: { id: string }[] }>().labs.map((l) => l.id);
      expect(ids).toEqual(["obs-mine"]);
    }
    // The FHIR server was only ever asked about the logged-in patient
    expect(asked).toEqual(["patient-a", "patient-a", "patient-a"]);
  });

  it("writes an audit row for each read", async () => {
    const med = fixture<FhirMedicationRequest>("medication.json");
    server.use(http.get(`${DEMO}/MedicationRequest`, () => HttpResponse.json(bundle([med]))));

    const cookie = await loginAs(app, "patient");
    expect((await get("/api/medications", cookie)).statusCode).toBe(200);

    const rows = await prisma.auditLog.findMany({ where: { action: "patient.read" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      resourceType: "MedicationRequest",
      patientRef: "patient-a",
      status: "success",
    });
  });

  it("returns 502 and logs a failure when the FHIR server errors", async () => {
    server.use(http.get(`${DEMO}/Observation`, () => new HttpResponse(null, { status: 500 })));

    const cookie = await loginAs(app, "patient");
    expect((await get("/api/labs", cookie)).statusCode).toBe(502);

    const rows = await prisma.auditLog.findMany({ where: { action: "patient.read" } });
    expect(rows[0]).toMatchObject({ status: "failure" });
  });
});

describe("logout and CSRF", () => {
  it("blocks a logout that lacks our origin and header", async () => {
    const cookie = await loginAs(app, "patient");
    const res = await app.inject({ method: "POST", url: "/auth/logout", headers: { cookie } });
    expect(res.statusCode).toBe(403);
    expect(await prisma.auditLog.count({ where: { action: "csrf.blocked" } })).toBe(1);
  });

  it("logs out for real and the old cookie stops working", async () => {
    const cookie = await loginAs(app, "patient");
    const res = await app.inject({
      method: "POST",
      url: "/auth/logout",
      headers: { cookie, origin: "http://localhost:5173", "x-requested-with": "careview" },
    });
    expect(res.statusCode).toBe(200);
    expect((await get("/api/labs", cookie)).statusCode).toBe(401);
    expect(await prisma.auditLog.count({ where: { action: "auth.logout" } })).toBe(1);
  });
});