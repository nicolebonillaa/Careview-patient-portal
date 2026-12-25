import { describe, expect, it } from "vitest";
import {
  mapAllergy,
  mapAppointment,
  mapCondition,
  mapLab,
  mapMedication,
  type FhirAllergy,
  type FhirAppointment,
  type FhirCondition,
  type FhirMedicationRequest,
  type FhirObservation,
} from "../src/mappers.js";
import { fixture } from "./fixtures.js";

describe("mapLab", () => {
  it("maps a normal result", () => {
    const obs = fixture<FhirObservation>("observation-a1c.json");
    expect(mapLab(obs)).toEqual({
      id: obs.id,
      name: "Hemoglobin A1C",
      value: 5.7,
      unit: "%",
      referenceRange: "4-5.6",
      flag: "H",
      date: obs.effectiveDateTime,
    });
  });

  it("handles a record with almost nothing in it", () => {
    expect(mapLab({ resourceType: "Observation" })).toEqual({
      id: "",
      name: "Unknown test",
      value: null,
      unit: null,
      referenceRange: null,
      flag: null,
      date: null,
    });
  });

  it("uses text results, range text, and coding display names", () => {
    const lab = mapLab({
      resourceType: "Observation",
      code: { coding: [{ display: "Genotype" }] },
      valueString: "Positive",
      referenceRange: [{ text: "Negative" }],
    });
    expect(lab.name).toBe("Genotype");
    expect(lab.value).toBe("Positive");
    expect(lab.referenceRange).toBe("Negative");
  });

  it("falls back to the unit code when there is no unit name", () => {
    const lab = mapLab({
      resourceType: "Observation",
      valueQuantity: { value: 3, code: "mg" },
    });
    expect(lab.unit).toBe("mg");
  });
});

describe("mapMedication", () => {
  it("maps a normal prescription", () => {
    const med = fixture<FhirMedicationRequest>("medication.json");
    expect(mapMedication(med)).toEqual({
      id: med.id,
      name: "Metformin 500 mg tablet",
      dosage: "Take 1 tablet by mouth twice daily with meals",
      status: "active",
      startDate: med.authoredOn,
    });
  });

  it("handles missing fields", () => {
    expect(mapMedication({ resourceType: "MedicationRequest" })).toEqual({
      id: "",
      name: "Unknown medication",
      dosage: null,
      status: "unknown",
      startDate: null,
    });
  });

  it("reads the name from a medication reference", () => {
    const med = mapMedication({
      resourceType: "MedicationRequest",
      medicationReference: { display: "Lisinopril 10 mg" },
    });
    expect(med.name).toBe("Lisinopril 10 mg");
  });
});

describe("mapAllergy", () => {
  it("maps a normal allergy and prefers the reaction's severity", () => {
    const allergy = fixture<FhirAllergy>("allergy.json");
    expect(mapAllergy(allergy)).toEqual({
      id: allergy.id,
      substance: "Penicillin",
      reactions: ["Rash"],
      severity: "moderate",
      status: "active",
      recorded: allergy.recordedDate,
    });
  });

  it("handles missing fields", () => {
    expect(mapAllergy({ resourceType: "AllergyIntolerance" })).toEqual({
      id: "",
      substance: "Unknown",
      reactions: [],
      severity: null,
      status: null,
      recorded: null,
    });
  });

  it("falls back to criticality when no reaction has a severity", () => {
    const allergy = mapAllergy({ resourceType: "AllergyIntolerance", criticality: "high" });
    expect(allergy.severity).toBe("high");
  });
});

describe("mapCondition", () => {
  it("maps a normal condition", () => {
    const c = fixture<FhirCondition>("condition.json");
    expect(mapCondition(c)).toEqual({
      id: c.id,
      name: "Prediabetes",
      status: "active",
      onset: c.onsetDateTime,
    });
  });

  it("handles missing fields", () => {
    expect(mapCondition({ resourceType: "Condition" })).toEqual({
      id: "",
      name: "Unknown condition",
      status: null,
      onset: null,
    });
  });
});

describe("mapAppointment", () => {
  it("maps a normal appointment and drops participants with no name", () => {
    const appt = fixture<FhirAppointment>("appointment.json");
    expect(mapAppointment(appt)).toEqual({
      id: appt.id,
      status: "booked",
      start: appt.start,
      end: appt.end,
      description: "Primary care follow-up",
      with: ["Dr. Priya Shah"],
    });
  });

  it("handles missing fields", () => {
    expect(mapAppointment({ resourceType: "Appointment" })).toEqual({
      id: "",
      status: "unknown",
      start: null,
      end: null,
      description: null,
      with: [],
    });
  });
});