import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { fhirSearch, FhirError } from "./fhirClient.js";
import {
  mapMedication,
  mapLab,
  mapAllergy,
  mapCondition,
  mapAppointment,
} from "./mappers.js";
import { requireRole } from "./authz.js";
import { audit, listAudit } from "./audit.js";

// Registers one read-only route that searches FHIR for the logged-in patient
function registerList<T extends { resourceType: string }, R>(
  app: FastifyInstance,
  path: string,
  key: string,
  resourceType: string,
  mapper: (item: T) => R,
  extraParams: Record<string, string> = {},
) {
  app.get(path, { preHandler: requireRole("patient") }, async (request, reply) => {
    const auth = request.auth;
    if (!auth || !auth.patientId) return reply.code(403).send({ error: "Forbidden" });
    const patientId = auth.patientId;

    try {
      const items = await fhirSearch<T>(auth.accessToken, resourceType, {
        patient: patientId,
        ...extraParams,
      });
      await audit(request, {
        userId: auth.userId,
        action: "patient.read",
        resourceType,
        patientRef: patientId,
        status: "success",
      });
      return { [key]: items.map(mapper) };
    } catch (err) {
      if (err instanceof FhirError) {
        await audit(request, {
          userId: auth.userId,
          action: "patient.read",
          resourceType,
          patientRef: patientId,
          status: "failure",
        });
        return reply.code(502).send({ error: "FHIR request failed", status: err.status });
      }
      throw err;
    }
  });
}

const auditQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function apiRoutes(app: FastifyInstance) {
  registerList(app, "/api/medications", "medications", "MedicationRequest", mapMedication);
  registerList(app, "/api/labs", "labs", "Observation", mapLab, { category: "laboratory" });
  registerList(app, "/api/allergies", "allergies", "AllergyIntolerance", mapAllergy);
  registerList(app, "/api/conditions", "conditions", "Condition", mapCondition, { category: "problem-list-item" });
  registerList(app, "/api/appointments", "appointments", "Appointment", mapAppointment);

  // Admin only: the audit log, newest first, paginated
  app.get("/api/audit", { preHandler: requireRole("admin") }, async (request, reply) => {
    const parsed = auditQuery.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid page or pageSize" });
    return listAudit(parsed.data.page, parsed.data.pageSize);
  });
}