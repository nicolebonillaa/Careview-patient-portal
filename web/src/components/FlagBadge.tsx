import type { LabStatus } from "../lib/labs";

export default function FlagBadge({ status }: { status: LabStatus }) {
  if (status === "unknown") return <span className="muted">—</span>;
  const bad = status === "abnormal";
  return (
    <span className={"flag " + (bad ? "flag--abnormal" : "flag--normal")}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {bad ? (
          <>
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </>
        ) : (
          <path d="M20 6 9 17l-5-5" />
        )}
      </svg>
      {bad ? "Out of range" : "Normal"}
    </span>
  );
}