// Loads a fully synthetic demo patient into a local HAPI FHIR server so the app
// has enough data to show charts, flags, and every page. No real patient data.
// Run with: npm run seed:demo   (safe to run again; it overwrites the same records)

const BASE = process.env.DEMO_FHIR_BASE ?? "http://localhost:8090/fhir";
const PID = process.env.DEMO_PATIENT_ID ?? "demo-patient";
const subject = { reference: `Patient/${PID}` };

type Entry = { resource: Record<string, unknown> & { resourceType: string; id: string } };
const entries: Entry[] = [];
const add = (resource: Entry["resource"]) => entries.push({ resource });

const daysFromNow = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

add({
  resourceType: "Patient",
  id: PID,
  name: [{ text: "Alex Morgan", family: "Morgan", given: ["Alex"] }],
  gender: "female",
  birthDate: "1985-04-12",
});

// Labs: 8 quarterly results per test, about two years
type LabDef = { name: string; unit: string; low: number; high: number; values: number[] };
const labs: LabDef[] = [
  { name: "Hemoglobin A1C", unit: "%", low: 4, high: 5.6, values: [5.4, 5.6, 5.9, 6.1, 6.3, 6.0, 5.8, 5.7] },
  { name: "Glucose, Fasting", unit: "mg/dL", low: 70, high: 99, values: [92, 97, 104, 112, 118, 108, 101, 96] },
  { name: "Cholesterol, Total", unit: "mg/dL", low: 125, high: 200, values: [212, 205, 198, 194, 190, 186, 181, 178] },
  { name: "LDL Cholesterol", unit: "mg/dL", low: 0, high: 100, values: [138, 131, 124, 118, 110, 104, 98, 94] },
  { name: "HDL Cholesterol", unit: "mg/dL", low: 40, high: 90, values: [38, 40, 41, 43, 44, 46, 47, 49] },
  { name: "Triglycerides", unit: "mg/dL", low: 0, high: 150, values: [182, 171, 163, 158, 149, 142, 138, 131] },
  { name: "Creatinine", unit: "mg/dL", low: 0.6, high: 1.2, values: [0.8, 0.8, 0.9, 0.9, 1.0, 1.1, 1.2, 1.3] },
  { name: "eGFR", unit: "mL/min/1.73m2", low: 60, high: 120, values: [104, 103, 98, 96, 90, 84, 78, 72] },
  { name: "BUN", unit: "mg/dL", low: 7, high: 20, values: [14, 15, 15, 16, 17, 18, 19, 21] },
  { name: "ALT", unit: "U/L", low: 7, high: 56, values: [28, 30, 34, 41, 47, 52, 58, 61] },
  { name: "AST", unit: "U/L", low: 10, high: 40, values: [22, 24, 27, 31, 35, 38, 42, 44] },
];

labs.forEach((lab, li) => {
  lab.values.forEach((value, i) => {
    const daysAgo = (lab.values.length - 1 - i) * 91 + 14; // oldest first
    const code = value < lab.low ? "L" : value > lab.high ? "H" : "N";
    add({
      resourceType: "Observation",
      id: `demo-lab-${li}-${i}`,
      status: "final",
      category: [
        {
          coding: [
            {
              system: "http://terminology.hl7.org/CodeSystem/observation-category",
              code: "laboratory",
            },
          ],
        },
      ],
      code: { text: lab.name },
      subject,
      effectiveDateTime: daysFromNow(-daysAgo),
      valueQuantity: { value, unit: lab.unit },
      referenceRange: [{ low: { value: lab.low }, high: { value: lab.high } }],
      interpretation: [{ coding: [{ code }] }],
    });
  });
});

// Medications
const meds: [string, string, string][] = [
  ["Metformin 500 mg tablet", "Take 1 tablet by mouth twice daily with meals", "active"],
  ["Lisinopril 10 mg tablet", "Take 1 tablet by mouth once daily", "active"],
  ["Atorvastatin 20 mg tablet", "Take 1 tablet by mouth at bedtime", "active"],
  ["Amoxicillin 500 mg capsule", "Take 1 capsule by mouth three times daily for 10 days", "completed"],
];
meds.forEach(([name, dose, status], i) =>
  add({
    resourceType: "MedicationRequest",
    id: `demo-med-${i}`,
    status,
    intent: "order",
    medicationCodeableConcept: { text: name },
    subject,
    authoredOn: daysFromNow(-(i + 1) * 120),
    dosageInstruction: [{ text: dose }],
  }),
);

// Allergies
const allergies: [string, string, string, string][] = [
  ["Penicillin", "Rash", "moderate", "high"],
  ["Shellfish", "Hives", "mild", "low"],
];
allergies.forEach(([substance, reaction, severity, criticality], i) =>
  add({
    resourceType: "AllergyIntolerance",
    id: `demo-allergy-${i}`,
    clinicalStatus: { coding: [{ code: "active" }] },
    criticality,
    code: { text: substance },
    patient: subject,
    recordedDate: daysFromNow(-900),
    reaction: [{ manifestation: [{ text: reaction }], severity }],
  }),
);

// Conditions
["Prediabetes", "Essential hypertension", "Hyperlipidemia"].forEach((name, i) =>
  add({
    resourceType: "Condition",
    id: `demo-condition-${i}`,
    clinicalStatus: { coding: [{ code: "active" }] },
    category: [
      {
        coding: [
          {
            system: "http://terminology.hl7.org/CodeSystem/condition-category",
            code: "problem-list-item",
          },
        ],
      },
    ],
    code: { text: name },
    subject,
    onsetDateTime: daysFromNow(-(i + 1) * 300),
  }),
);

// Appointments: two upcoming, two past
const appts: [string, string, number, string][] = [
  ["Primary care follow-up", "Dr. Priya Shah", 9, "booked"],
  ["Diabetes education visit", "Maria Lopez, RD", 24, "booked"],
  ["Annual physical", "Dr. Priya Shah", -60, "fulfilled"],
  ["Lab draw", "Phlebotomy", -75, "fulfilled"],
];
appts.forEach(([desc, who, offset, status], i) => {
  const start = new Date(Date.now() + offset * 86_400_000);
  start.setHours(10, 30, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  add({
    resourceType: "Appointment",
    id: `demo-appt-${i}`,
    status,
    description: desc,
    start: start.toISOString(),
    end: end.toISOString(),
    participant: [
      { actor: { display: who }, status: "accepted" },
      { actor: subject, status: "accepted" },
    ],
  });
});

// Two more patients so clinician search has something to find
const extra: [string, string, string, string, string, number][] = [
  ["demo-patient-2", "Sam", "Rivera", "male", "1972-09-30", 7.4],
  ["demo-patient-3", "Jordan", "Lee", "female", "1993-01-18", 5.2],
];
extra.forEach(([id, given, family, gender, birthDate, a1c]) => {
  const ref = { reference: `Patient/${id}` };
  add({
    resourceType: "Patient",
    id,
    name: [{ text: `${given} ${family}`, family, given: [given] }],
    gender,
    birthDate,
  });
  add({
    resourceType: "Observation",
    id: `${id}-a1c`,
    status: "final",
    category: [
      {
        coding: [
          {
            system: "http://terminology.hl7.org/CodeSystem/observation-category",
            code: "laboratory",
          },
        ],
      },
    ],
    code: { text: "Hemoglobin A1C" },
    subject: ref,
    effectiveDateTime: daysFromNow(-30),
    valueQuantity: { value: a1c, unit: "%" },
    referenceRange: [{ low: { value: 4 }, high: { value: 5.6 } }],
    interpretation: [{ coding: [{ code: a1c > 5.6 ? "H" : "N" }] }],
  });
  add({
    resourceType: "MedicationRequest",
    id: `${id}-med`,
    status: "active",
    intent: "order",
    medicationCodeableConcept: { text: a1c > 5.6 ? "Metformin 1000 mg tablet" : "Vitamin D3 1000 IU" },
    subject: ref,
    authoredOn: daysFromNow(-90),
    dosageInstruction: [{ text: "Take 1 tablet by mouth daily" }],
  });
});

// Send everything in one transaction
const bundle = {
  resourceType: "Bundle",
  type: "transaction",
  entry: entries.map((e) => ({
    resource: e.resource,
    request: { method: "PUT", url: `${e.resource.resourceType}/${e.resource.id}` },
  })),
};

if (process.env.DRY_RUN) {
  console.log(`Would upload ${bundle.entry.length} resources to ${BASE}`);
} else {
  const res = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/fhir+json" },
    body: JSON.stringify(bundle),
  });
  if (!res.ok) {
    console.error(`Upload failed: ${res.status}`, await res.text());
    process.exit(1);
  }
  console.log(`Uploaded ${bundle.entry.length} resources for ${PID} to ${BASE}`);
}