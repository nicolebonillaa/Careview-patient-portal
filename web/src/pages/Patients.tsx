import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import QueryState from "../components/QueryState";
import { useMe } from "../hooks/useMe";
import { ageFromBirthDate, formatDate } from "../lib/format";

export default function Patients() {
  const me = useMe();
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState("");
  const q = useQuery({
    queryKey: ["clinician", "patients", submitted],
    queryFn: () => api.patients(submitted),
  });

  if (me.data && me.data.role !== "clinician") return <Navigate to="/" replace />;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(text.trim());
  }

  return (
    <>
      <h1 className="page__title">Patients</h1>
      <section className="card">
        <p className="muted small">Synthetic demo patients only.</p>
        <form className="search" onSubmit={onSubmit}>
          <label htmlFor="patient-search" className="sr-only">Search by name</label>
          <input
            id="patient-search"
            type="search"
            placeholder="Search by name"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn">Search</button>
        </form>

        <QueryState q={q} rows={3}>
          {q.data && (q.data.length === 0 ? (
            <p className="empty">No patients found</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Date of birth</th>
                  <th scope="col">Age</th>
                  <th scope="col">Sex</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/patients/${p.id}`}><strong>{p.name}</strong></Link></td>
                    <td>{formatDate(p.birthDate)}</td>
                    <td>{ageFromBirthDate(p.birthDate) ?? "—"}</td>
                    <td style={{ textTransform: "capitalize" }}>{p.gender ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </QueryState>
      </section>
    </>
  );
}