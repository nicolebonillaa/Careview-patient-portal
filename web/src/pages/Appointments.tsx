import type { Appointment } from "../api/types";
import { useAppointments } from "../hooks/useData";
import { useMe } from "../hooks/useMe";
import { formatDate, formatTime, sameName } from "../lib/format";
import QueryState from "../components/QueryState";
import StatusBadge from "../components/StatusBadge";

const SKIPPED = new Set(["cancelled", "noshow", "entered-in-error"]);
const startMs = (a: Appointment) => (a.start ? new Date(a.start).getTime() : 0);

function ApptTable({ rows, empty, me }: { rows: Appointment[]; empty: string; me: string }) {
  if (rows.length === 0) return <p className="empty">{empty}</p>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Time</th>
          <th scope="col">Appointment</th>
          <th scope="col">With</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id}>
            <td>{formatDate(a.start)}</td>
            <td>{formatTime(a.start)}</td>
            <td><strong>{a.description ?? "Appointment"}</strong></td>
            <td>{a.with.filter((w) => !sameName(w, me)).join(", ") || "—"}</td>
            <td><StatusBadge value={a.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Appointments() {
  const q = useAppointments();
  const me = useMe().data?.name ?? "";
  const all = q.data ?? [];
  const now = Date.now();

  const upcoming = all
    .filter((a) => startMs(a) > now && !SKIPPED.has(a.status))
    .sort((a, b) => startMs(a) - startMs(b));
  const past = all
    .filter((a) => !upcoming.includes(a))
    .sort((a, b) => startMs(b) - startMs(a));

  return (
    <>
      <h1 className="page__title">Appointments</h1>
      <QueryState q={q} rows={4}>
        <h2 className="section-title">Upcoming</h2>
        <ApptTable rows={upcoming} empty="No upcoming appointments" me={me} />
        <h2 className="section-title">Past</h2>
        <ApptTable rows={past} empty="No past appointments" me={me} />
      </QueryState>
    </>
  );
}