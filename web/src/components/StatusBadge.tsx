const TONES: Record<string, string> = {
  // allergy severity
  mild: "amber",
  low: "amber",
  moderate: "orange",
  severe: "red",
  high: "red",
  // appointment status
  booked: "blue",
  scheduled: "blue",
  pending: "amber",
  proposed: "amber",
  arrived: "green",
  fulfilled: "green",
  "checked-in": "green",
  noshow: "red",
  cancelled: "grey",
  // anything else (e.g. medications)
  active: "green",
  completed: "grey",
};

export default function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="muted">—</span>;
  const tone = TONES[value.toLowerCase()] ?? "grey";
  return <span className={`badge badge--${tone}`}>{value}</span>;
}