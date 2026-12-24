import type { Lab } from "../api/types";
import { formatDate } from "./format";

export type LabStatus = "normal" | "abnormal" | "unknown";
export type LabGroup = { name: string; latest: Lab; results: Lab[] };

const ABNORMAL = new Set(["H", "L", "HH", "LL", "A", "AA", "<", ">"]);

const time = (d: string | null) => (d ? new Date(d).getTime() : 0);

export function labStatus(l: Lab): LabStatus {
  const flag = l.flag?.toUpperCase();
  if (flag && ABNORMAL.has(flag)) return "abnormal";
  if (flag === "N") return "normal";

  const m = l.referenceRange
    ? /^\s*(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\s*$/.exec(l.referenceRange)
    : null;
  if (typeof l.value === "number" && m) {
    return l.value < Number(m[1]) || l.value > Number(m[2]) ? "abnormal" : "normal";
  }
  return "unknown";
}

export function groupLabs(labs: Lab[]): LabGroup[] {
  const byName = new Map<string, Lab[]>();
  for (const l of labs) {
    const list = byName.get(l.name) ?? [];
    list.push(l);
    byName.set(l.name, list);
  }
  const groups: LabGroup[] = [];
  for (const [name, list] of byName) {
    const results = [...list].sort((a, b) => time(b.date) - time(a.date));
    const latest = results[0];
    if (latest) groups.push({ name, latest, results });
  }
  return groups.sort((a, b) => time(b.latest.date) - time(a.latest.date));
}

export function trendPoints(g: LabGroup) {
  return g.results
    .filter((r) => typeof r.value === "number" && r.date)
    .map((r) => ({ t: time(r.date), label: formatDate(r.date), value: r.value as number }))
    .sort((a, b) => a.t - b.t);
}

export const CATEGORIES = ["All", "Heart", "Kidney", "Blood sugar", "Liver"] as const;
export type Category = (typeof CATEGORIES)[number];

const RULES: [Exclude<Category, "All">, RegExp][] = [
  ["Blood sugar", /a1c|glucose/i],
  ["Heart", /cholesterol|ldl|hdl|triglycerid|troponin|bnp|lipid/i],
  ["Kidney", /creatinine|\bbun\b|urea|egfr|gfr|microalbumin/i],
  ["Liver", /\balt\b|\bast\b|bilirubin|alkaline|albumin|liver|hepatic/i],
];

export function categoryOf(name: string): Exclude<Category, "All"> | null {
  for (const [cat, re] of RULES) if (re.test(name)) return cat;
  return null;
}

export function showValue(value: number | string | null, unit: string | null) {
  if (value === null) return "—";
  return `${value}${unit ? " " + unit : ""}`;
}