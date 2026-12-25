import type { ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Allergy, Appointment, Condition, Lab, Medication } from "../api/types";
import FlagBadge from "../components/FlagBadge";
import QueryState from "../components/QueryState";
import StatusBadge from "../components/StatusBadge";
import { useMe } from "../hooks/useMe";
import { ageFromBirthDate, formatDate, formatDateTime } from "../lib/format";
import { groupLabs, labStatus } from "../lib/labs";

function Records<T>({
  id,
  resource,
  title,
  render,
}: {
  id: string;
  resource: string;
  title: string;
  render: (items: T[]) => ReactNode;
}) {
  const q = useQuery({
    queryKey: ["clinician", id, resource],
    queryFn: () => api.patientRecords<T>(id, resource),
  });
  return (
    <section className="card">
      <div className="card__head">
        <h2 className="card__heading">{title}</h2>
      </div>
      <QueryState q={q} rows={3}>
        {q.data && (q.data.length === 0 ? <p className="empty">None on file</p> : render(q.data))}
      </QueryState>
    </section>
  );
}

export default function PatientDetail() {
  const { id = "" } = useParams();
  const me = useMe();
  const patient = useQuery({
    queryKey: ["clinician", "patient", id],
    queryFn: () => api.patient(id),
  });

  if (me.data && me.data.role !== "clinician") return <Navigate to="/" replace />;

  const p = patient.data;
  const age = ageFromBirthDate(p?.birthDate);

  return (
    <>
      <p className="small"><Link to="/patients">‹ All patients</Link></p>
      <h1 className="page__title">{p?.name ?? "Patient"}</h1>
      {p && (
        <p className="muted" style={{ marginTop: -16, marginBottom: 24 }}>
          {age !== null ? `Age ${age}` : "Age unknown"}
          {p.gender ? ` · ${p.gender}` : ""}
          {p.birthDate ? ` · Born ${formatDate(p.birthDate)}` : ""}
        </p>
      )}

      <QueryState q={patient} rows={2}>
        <div className="stack">
          <Records<Lab> id={id} resource="labs" title="Latest labs" render={(items) => (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Result</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {groupLabs(items).map((g) => (
                  <tr key={g.name}>
                    <td><strong>{g.name}</strong></td>
                    <td>{g.latest.value ?? "—"}{g.latest.unit ? ` ${g.latest.unit}` : ""}</td>
                    <td>{formatDate(g.latest.date)}</td>
                    <td><FlagBadge status={labStatus(g.latest)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )} />

          <Records<Medication> id={id} resource="medications" title="Medications" render={(items) => (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Medication</th>
                  <th scope="col">Directions</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.dosage ?? "—"}</td>
                    <td><StatusBadge value={m.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )} />

          <Records<Condition> id={id} resource="conditions" title="Conditions" render={(items) => (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Condition</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td><StatusBadge value={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )} />

          <Records<Allergy> id={id} resource="allergies" title="Allergies" render={(items) => (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Substance</th>
                  <th scope="col">Reaction</th>
                  <th scope="col">Severity</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.substance}</strong></td>
                    <td>{a.reactions.join(", ") || "—"}</td>
                    <td><StatusBadge value={a.severity} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )} />

          <Records<Appointment> id={id} resource="appointments" title="Appointments" render={(items) => (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Appointment</th>
                  <th scope="col">With</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td>{a.start ? formatDateTime(a.start) : "—"}</td>
                    <td><strong>{a.description ?? "—"}</strong></td>
                    <td>{a.with.join(", ") || "—"}</td>
                    <td><StatusBadge value={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )} />
        </div>
      </QueryState>
    </>
  );
}