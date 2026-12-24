import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; value: number };

export default function LabTrendChart({ points, unit, name }: { points: Point[]; unit: string | null; name: string }) {
  const first = points[0];
  const last = points[points.length - 1];
  const summary = first && last ? `${name} trend: ${first.value} on ${first.label} to ${last.value} on ${last.label}` : name;

  return (
    <div role="img" aria-label={summary} className="chart">
      <ResponsiveContainer width="100%" height={190}>
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#e8eef4" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5b6780" }} tickLine={false} axisLine={false} />
          <YAxis width={48} domain={["auto", "auto"]} tick={{ fontSize: 12, fill: "#5b6780" }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [`${v} ${unit ?? ""}`.trim(), name]} />
          <Line type="monotone" dataKey="value" stroke="#2f6f9f" strokeWidth={3} dot={{ r: 4, fill: "#fff", stroke: "#2f6f9f", strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}