import { useState } from "react";
import { Navigate } from "react-router";
import QueryState from "../components/QueryState";
import StatusBadge from "../components/StatusBadge";
import { useAudit } from "../hooks/useData";
import { useMe } from "../hooks/useMe";

export default function Audit() {
  const me = useMe();
  const [page, setPage] = useState(1);
  const q = useAudit(page);

  if (me.data && me.data.role !== "admin") return <Navigate to="/" replace />;

  const totalPages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.pageSize)) : 1;

  return (
    <>
      <h1 className="page__title">Audit log</h1>
      <section className="card">
        <QueryState q={q} rows={6}>
          {q.data && (
            <>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">User</th>
                    <th scope="col">Action</th>
                    <th scope="col">Resource</th>
                    <th scope="col">Patient</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.items.map((r) => (
                    <tr key={r.id}>
                      <td>{new Date(r.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })}</td>
                      <td>{r.user ? (r.user.displayName ? `${r.user.displayName} (${r.user.role})` : r.user.role) : "—"}</td>
                      <td><strong>{r.action}</strong></td>
                      <td>{r.resourceType ?? "—"}</td>
                      <td className="mono">{r.patientRef ?? "—"}</td>
                      <td><StatusBadge value={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pager">
                <span className="muted small">
                  Page {q.data.page} of {totalPages} · {q.data.total} events
                </span>
                <div className="pager__btns">
                  <button type="button" className="btn btn--outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </button>
                  <button type="button" className="btn btn--outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </QueryState>
      </section>
    </>
  );
}