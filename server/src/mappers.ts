export type FhirMedicationRequest = {
  resourceType: string;
  id?: string;
  status?: string;
  authoredOn?: string;
  medicationCodeableConcept?: {
    text?: string;
    coding?: { display?: string }[];
  };
  medicationReference?: { display?: string };
  dosageInstruction?: { text?: string }[];
};

export function mapMedication(r: FhirMedicationRequest) {
  return {
    id: r.id ?? "",
    name:
      r.medicationCodeableConcept?.text ??
      r.medicationCodeableConcept?.coding?.[0]?.display ??
      r.medicationReference?.display ??
      "Unknown medication",
    dosage: r.dosageInstruction?.[0]?.text ?? null,
    status: r.status ?? "unknown",
    startDate: r.authoredOn ?? null,
  };
}

export type FhirObservation = {
  resourceType: string;
  id?: string;
  status?: string;
  code?: { text?: string; coding?: { display?: string }[] };
  effectiveDateTime?: string;
  issued?: string;
  valueQuantity?: { value?: number; unit?: string; code?: string };
  valueString?: string;
  referenceRange?: {
    text?: string;
    low?: { value?: number };
    high?: { value?: number };
  }[];
  interpretation?: { coding?: { code?: string }[] }[];
};

export function mapLab(o: FhirObservation) {
  const range = o.referenceRange?.[0];
  const low = range?.low?.value;
  const high = range?.high?.value;

  return {
    id: o.id ?? "",
    name: o.code?.text ?? o.code?.coding?.[0]?.display ?? "Unknown test",
    value: o.valueQuantity?.value ?? o.valueString ?? null,
    unit: o.valueQuantity?.unit ?? o.valueQuantity?.code ?? null,
    referenceRange:
      range?.text ??
      (low !== undefined && high !== undefined ? `${low}-${high}` : null),
    flag: o.interpretation?.[0]?.coding?.[0]?.code ?? null,
    date: o.effectiveDateTime ?? o.issued ?? null,
  };
}

export type FhirAllergy = {
  resourceType: string;
  id?: string;
  clinicalStatus?: { coding?: { code?: string }[] };
  criticality?: string;
  code?: { text?: string; coding?: { display?: string }[] };
  reaction?: {
    severity?: string;
    manifestation?: { text?: string; coding?: { display?: string }[] }[];
  }[];
  recordedDate?: string;
};

export function mapAllergy(a: FhirAllergy) {
  const reactions = (a.reaction ?? []).flatMap((r) =>
    (r.manifestation ?? [])
      .map((m) => m.text ?? m.coding?.[0]?.display)
      .filter((x): x is string => !!x),
  );

  return {
    id: a.id ?? "",
    substance: a.code?.text ?? a.code?.coding?.[0]?.display ?? "Unknown",
    reactions,
    severity: a.reaction?.[0]?.severity ?? a.criticality ?? null,
    status: a.clinicalStatus?.coding?.[0]?.code ?? null,
    recorded: a.recordedDate ?? null,
  };
}

export type FhirCondition = {
  resourceType: string;
  id?: string;
  code?: { text?: string; coding?: { display?: string }[] };
  clinicalStatus?: { coding?: { code?: string }[] };
  onsetDateTime?: string;
  recordedDate?: string;
};

export function mapCondition(c: FhirCondition) {
  return {
    id: c.id ?? "",
    name: c.code?.text ?? c.code?.coding?.[0]?.display ?? "Unknown condition",
    status: c.clinicalStatus?.coding?.[0]?.code ?? null,
    onset: c.onsetDateTime ?? c.recordedDate ?? null,
  };
}

export type FhirAppointment = {
  resourceType: string;
  id?: string;
  status?: string;
  start?: string;
  end?: string;
  description?: string;
  serviceType?: { text?: string; coding?: { display?: string }[] }[];
  participant?: { actor?: { display?: string } }[];
};

export function mapAppointment(a: FhirAppointment) {
  return {
    id: a.id ?? "",
    status: a.status ?? "unknown",
    start: a.start ?? null,
    end: a.end ?? null,
    description:
      a.description ??
      a.serviceType?.[0]?.text ??
      a.serviceType?.[0]?.coding?.[0]?.display ??
      null,
    with: (a.participant ?? [])
      .map((p) => p.actor?.display)
      .filter((x): x is string => !!x),
  };
}