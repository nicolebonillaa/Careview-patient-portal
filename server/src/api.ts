import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { config } from "./config.js";
import { fhirSearch, FhirError } from "./fhirClient.js";
import {
  mapMedication,
  mapLab,
  mapAllergy,
  mapCondition,
  mapAppointment,
  type FhirMedicationRequest,
  type FhirObservation,
  type FhirAllergy,
  type FhirCondition,
  type FhirAppointment,
} from "./mappers.js";
import { requireRole } from "./authz.js";
import { audit, listAudit } from "./audit.js";
import { prisma } from "./db.js";
import { RefreshError, withTokenRefresh } from "./refresh.js";

// One table of everything we can read about a patient. Patients and clinicians
// both use it, so the FHIR queries live in exactly one place.
type Reader = {
  type: string;
  read: (token: string, patientId: string, base?: string) => Promise<unknown[]>;
};

const READERS: Record<string, Reader> = {
  medications: {
    type: "MedicationRequest",
    read: async (t, p, b) =>
      (await fhirSearch<FhirMedicationRequest>(t, "MedicationRequest", { patient: p }, 5, b)).map(mapMedication),
  },
  labs: {
    type: "Observation",
    read: async (t, p, b) =>
      (await fhirSearch<FhirObservation>(t, "Observation", { patient: p, category: "laboratory" }, 5, b)).map(mapLab),
  },
  allergies: {
    type: "AllergyIntolerance",
    read: async (t, p, b) =>
      (await fhirSearch<FhirAllergy>(t, "AllergyIntolerance", { patient: p }, 5, b)).map(mapAllergy),
  },
  conditions: {
    type: "Condition",
    read: async (t, p, b) =>
      (await fhirSearch<FhirCondition>(t, "Condition", { patient: p, category: "problem-list-item" }, 5, b)).map(mapCondition),
  },
  appointments: {
    type: "Appointment",
    read: async (t, p, b) =>
      (await fhirSearch<FhirAppointment>(t, "Appointment", { patient: p }, 5, b)).map(mapAppointment),
  },
};

type FhirPatient = {
  resourceType: string;
  id?: string;
  gender?: string;
  birthDate?: string;
  name?: { text?: string; family?: string; given?: string[] }[];
};

function mapPatient(p: FhirPatient) {
  const n = p.name?.[0];
  return {
    id: p.id ?? "",
    name: n?.text ?? `${n?.given?.join(" ") ?? ""} ${n?.family ?? ""}`.trim(),
    birthDate: p.birthDate ?? null,
    gender: p.gender ?? null,
  };
}

function fhirFailure(err: unknown, reply: FastifyReply) {
  if (err instanceof FhirError) {
    return reply.code(502).send({ error: "FHIR request failed", status: err.status });
  }
  throw err;
}

const auditQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const searchQuery = z.object({
  name: z.string().trim().max(60).default(""),
});

const ID_PATTERN = /^[A-Za-z0-9.-]{1,64}$/;

export async function apiRoutes(app: FastifyInstance) {
  // ---------- Patients: their own data only (ID comes from the session) ----------
  for (const [key, reader] of Object.entries(READERS)) {
    app.get(`/api/${key}`, { preHandler: requireRole("patient") }, async (request, reply) => {
      const auth = request.auth;
      if (!auth || !auth.patientId) return reply.code(403).send({ error: "Forbidden" });
      const patientId = auth.patientId;

      try {
        const items = await withTokenRefresh(auth, (token) => reader.read(token, patientId));
        await audit(request, {
          userId: auth.userId,
          action: "patient.read",
          resourceType: reader.type,
          patientRef: patientId,
          status: "success",
        });
        return { [key]: items };
      } catch (err) {
        if (err instanceof RefreshError) {
          // The refresh token no longer works: end the session
          await audit(request, { userId: auth.userId, action: "auth.refresh_failed", status: "failure" });
          await prisma.session.deleteMany({ where: { id: auth.sessionId } });
          await request.session.destroy();
          return reply.code(401).send({ error: "Session expired" });
        }
        if (err instanceof FhirError) {
          await audit(request, {
            userId: auth.userId,
            action: "patient.read",
            resourceType: reader.type,
            patientRef: patientId,
            status: "failure",
          });
        }
        return fhirFailure(err, reply);
      }
    });
  }

  // ---------- Clinicians: demo HAPI server only, never Epic ----------
  app.get("/api/clinician/patients", { preHandler: requireRole("clinician") }, async (request, reply) => {
    const parsed = searchQuery.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid search" });
    const auth = request.auth;
    if (!auth) return reply.code(401).send({ error: "Not logged in" });

    const params: Record<string, string> = { _count: "20" };
    if (parsed.data.name) params.name = parsed.data.name;

    try {
      const patients = await fhirSearch<FhirPatient>(auth.accessToken, "Patient", params, 1, config.DEMO_FHIR_BASE);
      await audit(request, {
        userId: auth.userId,
        action: "clinician.search",
        resourceType: "Patient",
        status: "success",
      });
      return { patients: patients.map(mapPatient) };
    } catch (err) {
      return fhirFailure(err, reply);
    }
  });

  app.get<{ Params: { id: string } }>(
    "/api/clinician/patients/:id",
    { preHandler: requireRole("clinician") },
    async (request, reply) => {
      const { id } = request.params;
      const auth = request.auth;
      if (!auth) return reply.code(401).send({ error: "Not logged in" });
      if (!ID_PATTERN.test(id)) return reply.code(404).send({ error: "Not found" });

      try {
        const found = await fhirSearch<FhirPatient>(auth.accessToken, "Patient", { _id: id }, 1, config.DEMO_FHIR_BASE);
        const patient = found[0];
        if (!patient) return reply.code(404).send({ error: "Not found" });
        await audit(request, {
          userId: auth.userId,
          action: "clinician.view",
          resourceType: "Patient",
          patientRef: id,
          status: "success",
        });
        return mapPatient(patient);
      } catch (err) {
        return fhirFailure(err, reply);
      }
    },
  );

  app.get<{ Params: { id: string; resource: string } }>(
    "/api/clinician/patients/:id/:resource",
    { preHandler: requireRole("clinician") },
    async (request, reply) => {
      const { id, resource } = request.params;
      const auth = request.auth;
      if (!auth) return reply.code(401).send({ error: "Not logged in" });
      const reader = READERS[resource];
      if (!reader || !ID_PATTERN.test(id)) return reply.code(404).send({ error: "Not found" });

      try {
        const items = await reader.read(auth.accessToken, id, config.DEMO_FHIR_BASE);
        await audit(request, {
          userId: auth.userId,
          action: "clinician.view",
          resourceType: reader.type,
          patientRef: id,
          status: "success",
        });
        return { [resource]: items };
      } catch (err) {
        if (err instanceof FhirError) {
          await audit(request, {
            userId: auth.userId,
            action: "clinician.view",
            resourceType: reader.type,
            patientRef: id,
            status: "failure",
          });
        }
        return fhirFailure(err, reply);
      }
    },
  );

  // ---------- Admin: the audit log ----------
  app.get("/api/audit", { preHandler: requireRole("admin") }, async (request, reply) => {
    const parsed = auditQuery.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid page or pageSize" });
    return listAudit(parsed.data.page, parsed.data.pageSize);
  });
}