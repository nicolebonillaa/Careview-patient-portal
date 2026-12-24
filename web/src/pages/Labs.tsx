import { useMemo } from "react";
import { useLabs } from "../hooks/useData";
import { formatDate } from "../lib/format";
import { groupLabs, labStatus, trendPoints, type LabGroup } from "../lib/labs";
import FlagBadge from "../components/FlagBadge";
import LabTrendChart from "../components/LabTrendChart";

function show(value: number | string | null, unit: string | null) {
  if (value === null) return "—";
  return `${value}${unit ? " " + unit : ""}`;
}

function LabCard({ group }: { group: LabGroup }) {
  const points = trendPoints(group);
  const { latest } = group;
  return (
    <section className="card lab">
      <div className="lab__head">
        <div>
          <h2 className="lab__name">{group.name}</h2>
          <p className="muted">Latest: {formatDate(latest.date)}</p>
        </div>
        <div className="lab__latest">
          <span className="big-text">{show(latest.value, latest.unit)}</span>
          <FlagBadge status={labStatus(latest)} />
        </div>
      </div>

      {points.length >= 2 && <LabTrendChart points={points} unit={latest.unit} name={group.name} />}

      <table className="table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Result</th>
            <th scope="col">Reference range</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {group.results.map((r) => (
            <tr key={r.id}>
              <td>{formatDate(r.date)}</td>
              <td><strong>{show(r.value, r.unit)}</strong></td>
              <td>{r.referenceRange ?? "—"}</td>
              <td><FlagBadge status={labStatus(r)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function Labs() {
  const q = useLabs();
  const groups = useMemo(() => groupLabs(q.data ?? []), [q.data]);

  return (
    <>
      <h1 className="page__title">Labs</h1>
      {q.isPending && <p className="muted">Loading…</p>}
      {q.isError && <p className="error">Could not load lab results. Please refresh.</p>}
      {q.data && groups.length === 0 && <p className="empty">No lab results on file</p>}
      <div className="labs-list">
        {groups.map((g) => (
          <LabCard key={g.name} group={g} />
        ))}
      </div>
    </>
  );
}