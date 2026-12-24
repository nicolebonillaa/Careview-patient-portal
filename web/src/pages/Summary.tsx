import type { ReactNode } from "react";
import { useMe } from "../hooks/useMe";
import { useAppointments, useConditions, useMedications } from "../hooks/useData";
import { ageFromBirthDate, formatDateTime } from "../lib/format";

const INACTIVE_CONDITION = new Set(["resolved", "inactive", "remission"]);
const SKIPPED_APPT = new Set(["cancelled", "noshow", "entered-in-error"]);

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="card__title">{title}</h2>
      {children}
    </section>
  );
}

function Msg({ q }: { q: { isPending: boolean; isError: boolean } }) {
  if (q.isPending) return <p className="muted">Loading…</p>;
  if (q.isError) return <p className="error">Could not load this. Please refresh.</p>;
  return null;
}

export default function Summary() {
  const me = useMe();
  const conditions = useConditions();
  const meds = useMedications();
  const appts = useAppointments();

  const activeConditions = (conditions.data ?? []).filter(
    (c) => !INACTIVE_CONDITION.has(c.status ?? ""),
  );
  const activeMeds = (meds.data ?? []).filter((m) => m.status === "active");
  const now = Date.now();
  const next = (appts.data ?? [])
    .filter((a) => a.start && new Date(a.start).getTime() > now && !SKIPPED_APPT.has(a.status))
    .sort((a, b) => new Date(a.start ?? 0).getTime() - new Date(b.start ?? 0).getTime())[0];

  const age = ageFromBirthDate(me.data?.birthDate);

  return (
    <>
      <h1 className="page__title">Summary</h1>
      <div className="summary-grid">
        <Card title="Patient">
          <p className="big-text">{me.data?.name}</p>
          <p className="muted">{age !== null ? `${age} years old` : "Age not available"}</p>
        </Card>

        <Card title="Active medications">
          <Msg q={meds} />
          {meds.data && (
            <>
              <p className="big-number">{activeMeds.length}</p>
              <p className="muted">{activeMeds.length === 0 ? "No active medications" : "currently prescribed"}</p>
            </>
          )}
        </Card>

        <Card title="Next appointment">
          <Msg q={appts} />
          {appts.data &&
            (next ? (
              <>
                <p className="big-text">{next.description ?? "Appointment"}</p>
                <p className="muted">{formatDateTime(next.start)}</p>
              </>
            ) : (
              <p className="muted">No upcoming appointments</p>
            ))}
        </Card>

        <Card title="Active conditions">
          <Msg q={conditions} />
          {conditions.data &&
            (activeConditions.length === 0 ? (
              <p className="muted">No active conditions on file</p>
            ) : (
              <ul className="list">
                {activeConditions.map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ul>
            ))}
        </Card>
      </div>
    </>
  );
}