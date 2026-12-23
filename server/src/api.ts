import type { FastifyInstance, FastifyReply } from "fastify";
import { getAuthContext } from "./session.js";
import { fhirSearch, FhirError } from "./fhirClient.js";
import {
  mapMedication,
  mapLab,
  mapAllergy,
  mapCondition,
  mapAppointment,
} from "./mappers.js";

function handleError(err: unknown, reply: FastifyReply) {
  if (err instanceof FhirError) {
    return reply
      .code(502)
      .send({ error: "FHIR request failed", status: err.status });
  }
  throw err;
}

// Registers one read-only route that searches FHIR for the logged-in patient
function registerList<T extends { resourceType: string }, R>(
  app: FastifyInstance,
  path: string,
  key: string,
  resourceType: string,
  mapper: (item: T) => R,
  extraParams: Record<string, string> = {},
) {
  app.get(path, async (request, reply) => {
    const auth = await getAuthContext(request);
    if (!auth) return reply.code(401).send({ error: "Not logged in" });

    try {
      const items = await fhirSearch<T>(auth.accessToken, resourceType, {
        patient: auth.patientId,
        ...extraParams,
      });
      return { [key]: items.map(mapper) };
    } catch (err) {
      return handleError(err, reply);
    }
  });
}

export async function apiRoutes(app: FastifyInstance) {
  registerList(app, "/api/medications", "medications", "MedicationRequest", mapMedication);
  registerList(app, "/api/labs", "labs", "Observation", mapLab, { category: "laboratory" });
  registerList(app, "/api/allergies", "allergies", "AllergyIntolerance", mapAllergy);
  registerList(app, "/api/conditions", "conditions", "Condition", mapCondition, { category: "problem-list-item" });
  registerList(app, "/api/appointments", "appointments", "Appointment", mapAppointment);
}