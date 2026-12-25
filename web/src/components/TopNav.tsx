import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMe } from "../hooks/useMe";

const patientLinks = [
  { to: "/summary", label: "Summary" },
  { to: "/medications", label: "Medications" },
  { to: "/labs", label: "Labs" },
  { to: "/allergies", label: "Allergies" },
  { to: "/appointments", label: "Appointments" },
];

const adminLinks = [{ to: "/audit", label: "Audit log" }];
const clinicianLinks = [{ to: "/patients", label: "Patients" }];

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export default function TopNav() {
  const { data } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const name = data?.name ?? "";
  const links =
    data?.role === "admin" ? adminLinks : data?.role === "clinician" ? clinicianLinks : patientLinks;
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    await fetch("/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-Requested-With": "careview" },
    });
    qc.clear();
    navigate("/login", { replace: true });
  }

  return (
    <header className="topnav">
      <div className="topnav__inner">
        <span className="topnav__brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
          CareView
        </span>
        <nav aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => "topnav__link" + (isActive ? " is-active" : "")}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="topnav__spacer" />
        <div className="menu" ref={wrapRef}>
          <button
            type="button"
            className="menu__btn"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="avatar" aria-hidden="true">{initials(name)}</span>
            <span>{name}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {open && (
            <div className="menu__panel" role="menu">
              <button type="button" role="menuitem" className="menu__item" onClick={logout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}