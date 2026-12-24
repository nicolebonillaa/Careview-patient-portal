import { useAllergies } from "../hooks/useData";
import QueryState from "../components/QueryState";

const PLACEHOLDER = /^(not on file|no known allergies?)$/i;

export default function Allergies() {
  const q = useAllergies();
  const rows = (q.data ?? []).filter((a) => !PLACEHOLDER.test(a.substance.trim()));

  return (
    <>
      <h1 className="page__title">Allergies</h1>
      <QueryState q={q} rows={3}>
        {rows.length === 0 ? (
          <p className="empty">No known allergies on file</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Substance</th>
                <th scope="col">Reaction</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.substance}</strong></td>
                  <td>{a.reactions.length > 0 ? a.reactions.join(", ") : "—"}</td>
                  <td>
                    {a.severity ? (
                      <span className={"badge" + (/severe|high/i.test(a.severity) ? " badge--severe" : "")}>
                        {a.severity}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryState>
    </>
  );
}