import type { ReactNode } from "react";
import { Link } from "react-router";
import { useMe } from "../hooks/useMe";
import { useAllergies, useAppointments, useConditions, useMedications } from "../hooks/useData";
import { formatDateTime, formatTime, sameName } from "../lib/format";
import QueryState from "../components/QueryState";
import Calendar from "../components/Calendar";
import LabSummaryCard from "../components/LabSummaryCard";

const INACTIVE_CONDITION = new Set(["resolved", "inactive", "remission"]);
const SKIPPED_APPT = new Set(["cancelled", "noshow", "entered-in-error"]);
const PLACEHOLDER = /^(not on file|no known allergies?)$/i;

function CardHead({ title, to }: { title: string; to?: string }) {
  return (
    <div className="card__head">
      <h2 className="card__heading">{title}</h2>
      {to && <Link className="link-more" to={to}>View all ›</Link>}
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="card">{children}</section>;
}

function apptLabel(status: string) {
  if (status === "booked") return "Scheduled";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function Summary() {
  const me = useMe();
  const meds = useMedications();
  const appts = useAppointments();
  const conditions = useConditions();
  const allergies = useAllergies();

  const patientName = me.data?.name ?? "";

  const activeMeds = (meds.data ?? []).filter((m) => m.status === "active");
  const activeConditions = (conditions.data ?? []).filter((c) => !INACTIVE_CONDITION.has(c.status ?? ""));
  const realAllergies = (allergies.data ?? []).filter((a) => !PLACEHOLDER.test(a.substance.trim()));

  const now = Date.now();
  const startMs = (s: string | null) => (s ? new Date(s).getTime() : 0);
  const upcoming = (appts.data ?? [])
    .filter((a) => startMs(a.start) > now && !SKIPPED_APPT.has(a.status))
    .sort((a, b) => startMs(a.start) - startMs(b.start));
  const marked = upcoming.map((a) => new Date(a.start ?? ""));

  const updatedMs = Math.max(meds.dataUpdatedAt, appts.dataUpdatedAt, conditions.dataUpdatedAt, allergies.dataUpdatedAt);

  return (
    <>
      <div className="page__head">
        <div>
          <h1 className="page__title">Summary</h1>
        </div>
        {updatedMs > 0 && (
          <p className="muted small">Updated {formatDateTime(new Date(updatedMs).toISOString())}</p>
        )}
      </div>

      <div className="summary-layout">
        <div className="stack">
          {<LabSummaryCard />}

          <Panel>
            <CardHead title="Active medications" to="/medications" />
            <QueryState q={meds} rows={3}>
              {activeMeds.length === 0 ? (
                <p className="empty">No active medications</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Medication</th>
                      <th scope="col">Directions</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeMeds.slice(0, 5).map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.name}</strong></td>
                        <td>{m.dosage ?? "—"}</td>
                        <td><span className="badge badge--active">{m.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </QueryState>
          </Panel>
        </div>

        <div className="stack">
          <Calendar marked={marked} />

          <Panel>
            <CardHead title="Upcoming appointments" to="/appointments" />
            <QueryState q={appts} rows={2}>
              {upcoming.length === 0 ? (
                <p className="muted">No upcoming appointments</p>
              ) : (
                <ul className="appt-list">
                  {upcoming.slice(0, 3).map((a) => {
                    const d = new Date(a.start ?? "");
                    const who = a.with.filter((w) => !sameName(w, patientName)).join(", ");
                    return (
                      <li key={a.id} className="appt">
                        <div className="appt__date">
                          <span className="appt__month">
                            {d.toLocaleDateString("en-US", { month: "short" }).toUpperCase()}
                          </span>
                          <span className="appt__day">{d.getDate()}</span>
                        </div>
                        <div>
                          <p className="appt__title">{a.description ?? "Appointment"}</p>
                          <p className="muted small">
                            {formatTime(a.start)}
                            {who && ` · ${who}`}
                          </p>
                          <span className="appt__status">{apptLabel(a.status)}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </QueryState>
          </Panel>

          <Panel>
            <CardHead title="Conditions and allergies" />
            <h3 className="subhead">Conditions</h3>
            <QueryState q={conditions} rows={1}>
              {activeConditions.length === 0 ? (
                <p className="muted">No active conditions on file</p>
              ) : (
                <ul className="plain-list">
                  {activeConditions.map((c) => (
                    <li key={c.id}>
                      <span>{c.name}</span>
                      {c.status && <span className="muted tag">{c.status}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
            <h3 className="subhead">Allergies</h3>
            <QueryState q={allergies} rows={1}>
              {realAllergies.length === 0 ? (
                <p className="muted">No known allergies on file</p>
              ) : (
                <ul className="plain-list">
                  {realAllergies.map((a) => (
                    <li key={a.id}>
                      <span>{a.substance}</span>
                      {a.severity && <span className="muted tag">{a.severity}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
          </Panel>
        </div>
      </div>
    </>
  );
}