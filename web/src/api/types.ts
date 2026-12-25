export type Me = {
  name: string;
  birthDate: string | null;
  role: "patient" | "clinician" | "admin";
};

export type Medication = {
  id: string;
  name: string;
  dosage: string | null;
  status: string;
  startDate: string | null;
};

export type Lab = {
  id: string;
  name: string;
  value: number | string | null;
  unit: string | null;
  referenceRange: string | null;
  flag: string | null;
  date: string | null;
};

export type Allergy = {
  id: string;
  substance: string;
  reactions: string[];
  severity: string | null;
  status: string | null;
  recorded: string | null;
};

export type Condition = {
  id: string;
  name: string;
  status: string | null;
  onset: string | null;
};

export type Appointment = {
  id: string;
  status: string;
  start: string | null;
  end: string | null;
  description: string | null;
  with: string[];
};

export type AuditRow = {
  id: string;
  createdAt: string;
  action: string;
  resourceType: string | null;
  patientRef: string | null;
  status: string;
  ip: string | null;
  user: { displayName: string | null; role: string } | null;
};

export type AuditPage = {
  total: number;
  page: number;
  pageSize: number;
  items: AuditRow[];
};

export type PatientSummary = {
  id: string;
  name: string;
  birthDate: string | null;
  gender: string | null;
};