import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useLabs } from "../hooks/useData";
import { formatDate } from "../lib/format";
import { CATEGORIES, categoryOf, groupLabs, labStatus, showValue, trendPoints, type Category } from "../lib/labs";
import FlagBadge from "./FlagBadge";
import LabTrendChart from "./LabTrendChart";
import QueryState from "./QueryState";

const DAY = 86_400_000;
const RANGES = [
  ["W", 7 * DAY],
  ["M", 30 * DAY],
  ["6M", 182 * DAY],
  ["Y", 365 * DAY],
  ["All", Infinity],
] as const;
type RangeKey = (typeof RANGES)[number][0];

const ICONS: Record<Category, string> = {
  All: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  Heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  Kidney: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  "Blood sugar": '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  Liver: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/>',
};

function Icon({ name }: { name: Category }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
  );
}

export default function LabSummaryCard() {
  const q = useLabs();
  const groups = useMemo(() => groupLabs(q.data ?? []), [q.data]);
  const [picked, setPicked] = useState<Category | null>(null);
  const [testName, setTestName] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("All");

  const active: Category =
    picked ?? (groups.some((g) => categoryOf(g.name) === "Blood sugar") ? "Blood sugar" : "All");
  const visible = groups.filter((g) => active === "All" || categoryOf(g.name) === active);
  const featured =
    visible.find((g) => g.name === testName) ??
    visible.find((g) => trendPoints(g).length > 0) ??
    visible[0];

  const windowMs = RANGES.find((r) => r[0] === range)?.[1] ?? Infinity;
  const cutoff = Date.now() - windowMs;
  const points = featured ? trendPoints(featured).filter((p) => p.t >= cutoff) : [];
  const latest = featured?.latest;

  return (
    <section className="card">
      <div className="card__head">
        <h2 className="card__heading">Lab trends</h2>
        <Link className="link-more" to="/labs">View all labs ›</Link>
      </div>

      <QueryState q={q} rows={4}>
        {groups.length === 0 ? (
          <p className="empty">No lab results on file</p>
        ) : (
          <>
            <div className="tabs" role="group" aria-label="Lab category">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" className="tab" aria-pressed={active === c} onClick={() => setPicked(c)}>
                  <Icon name={c} />
                  {c}
                </button>
              ))}
            </div>

            {!featured || !latest ? (
              <p className="empty">No results in this category</p>
            ) : (
              <>
                <div className="labvalue">
                  <div>
                    <p className="muted">{featured.name} · Latest</p>
                    <p className="labvalue__row">
                      {typeof latest.value === "number" ? (
                        <>
                          <span className="labvalue__num">{latest.value}</span>
                          {latest.unit && <span className="labvalue__unit">{latest.unit}</span>}
                        </>
                      ) : (
                        <span className="labvalue__text">{showValue(latest.value, latest.unit)}</span>
                      )}
                      <FlagBadge status={labStatus(latest)} />
                    </p>
                    <p className="muted small">{formatDate(latest.date)}</p>
                  </div>

                  <div className="toggle" role="group" aria-label="Time range">
                    {RANGES.map(([k]) => (
                      <button key={k} type="button" className={"toggle__btn" + (range === k ? " is-on" : "")} aria-pressed={range === k} onClick={() => setRange(k)}>
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                {visible.length > 1 && (
                  <label className="field">
                    Test
                    <select value={featured.name} onChange={(e) => setTestName(e.target.value)}>
                      {visible.map((g) => (
                        <option key={g.name} value={g.name}>{g.name}</option>
                      ))}
                    </select>
                  </label>
                )}

                {points.length >= 2 ? (
                  <LabTrendChart points={points} unit={latest.unit} name={featured.name} />
                ) : (
                  <p className="muted chart-empty">Not enough results in this period to show a trend.</p>
                )}

                <h3 className="subhead">Recent results</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Test</th>
                      <th scope="col">Result</th>
                      <th scope="col">Reference range</th>
                      <th scope="col">Date</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.slice(0, 5).map((g) => (
                      <tr key={g.name}>
                        <td><strong>{g.name}</strong></td>
                        <td>{showValue(g.latest.value, g.latest.unit)}</td>
                        <td>{g.latest.referenceRange ?? "—"}</td>
                        <td>{formatDate(g.latest.date)}</td>
                        <td><FlagBadge status={labStatus(g.latest)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </QueryState>
    </section>
  );
}