import type { ReactNode } from "react";

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton__row" />
      ))}
    </div>
  );
}

export function ErrorBox({ onRetry, busy }: { onRetry: () => void; busy?: boolean }) {
  return (
    <div className="error-box" role="alert">
      <p>We couldn’t load this right now. Please try again.</p>
      <button type="button" className="btn btn--outline" onClick={onRetry} disabled={busy}>
        {busy ? "Retrying…" : "Try again"}
      </button>
    </div>
  );
}

type Q = {
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

export default function QueryState({ q, rows = 3, children }: { q: Q; rows?: number; children: ReactNode }) {
  if (q.isPending) return <Skeleton rows={rows} />;
  if (q.isError) return <ErrorBox onRetry={() => q.refetch()} busy={q.isFetching} />;
  return <>{children}</>;
}