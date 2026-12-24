import { useState } from "react";
import { useMedications } from "../hooks/useData";
import { formatDate } from "../lib/format";

type Filter = "active" | "all";

export default function Medications() {
  const [filter, setFilter] = useState<Filter>("active");
  const q = useMedications();

  const all = q.data ?? [];
  const rows = filter === "active" ? all.filter((m) => m.status === "active") : all;

  return (
    <>
      <div className="page__head">
        <h1 className="page__title">Medications</h1>
        <div className="toggle" role="group" aria-label="Filter medications">
          {(["active", "all"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={"toggle__btn" + (filter === f ? " is-on" : "")}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === "active" ? "Active" : "All"}
            </button>
          ))}
        </div>
      </div>

      {q.isPending && <p className="muted">Loading…</p>}
      {q.isError && <p className="error">Could not load medications. Please refresh.</p>}

      {q.data && all.length === 0 && <p className="empty">No medications on file</p>}
      {q.data && all.length > 0 && rows.length === 0 && (
        <p className="empty">No active medications. Switch to All to see past ones.</p>
      )}

      {rows.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Medication</th>
              <th scope="col">Dose instructions</th>
              <th scope="col">Status</th>
              <th scope="col">Start date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.name}</strong></td>
                <td>{m.dosage ?? "—"}</td>
                <td><span className={"badge" + (m.status === "active" ? " badge--active" : "")}>{m.status}</span></td>
                <td>{formatDate(m.startDate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}