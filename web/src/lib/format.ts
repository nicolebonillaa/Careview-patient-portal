function toDate(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
}

export function formatDate(s: string | null | undefined): string {
  if (!s) return "—";
  const d = toDate(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = toDate(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function ageFromBirthDate(s: string | null | undefined): number | null {
  if (!s) return null;
  const b = toDate(s);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

export function formatTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

const nameTokens = (s: string) =>
  s.toLowerCase().replace(/,/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");

/** "Lopez, Camila Maria" and "Camila Maria Lopez" count as the same person */
export const sameName = (a: string, b: string) => nameTokens(a) === nameTokens(b);