import type {
  Me,
  Medication,
  Lab,
  Allergy,
  Condition,
  Appointment,
  AuditPage,
  PatientSummary,
} from "./types";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // response had no JSON body
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export const api = {
  me: () => get<Me>("/auth/me"),
  medications: () =>
    get<{ medications: Medication[] }>("/api/medications").then(
      (r) => r.medications,
    ),
  labs: () => get<{ labs: Lab[] }>("/api/labs").then((r) => r.labs),
  allergies: () =>
    get<{ allergies: Allergy[] }>("/api/allergies").then((r) => r.allergies),
  conditions: () =>
    get<{ conditions: Condition[] }>("/api/conditions").then(
      (r) => r.conditions,
    ),
  appointments: () =>
    get<{ appointments: Appointment[] }>("/api/appointments").then(
      (r) => r.appointments,
    ),
  audit: (page: number) => get<AuditPage>(`/api/audit?page=${page}`),
  patients: (name: string) =>
    get<{ patients: PatientSummary[] }>(
      `/api/clinician/patients?name=${encodeURIComponent(name)}`,
    ).then((r) => r.patients),
  patient: (id: string) =>
    get<PatientSummary>(`/api/clinician/patients/${encodeURIComponent(id)}`),
  patientRecords: <T>(id: string, resource: string) =>
    get<Record<string, T[]>>(
      `/api/clinician/patients/${encodeURIComponent(id)}/${resource}`,
    ).then((r) => r[resource] ?? []),
};