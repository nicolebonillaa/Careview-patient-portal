import { useState } from "react";

const WEEKDAYS = [
  ["S", "Sunday"], ["M", "Monday"], ["T", "Tuesday"], ["W", "Wednesday"],
  ["T", "Thursday"], ["F", "Friday"], ["S", "Saturday"],
] as const;

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export default function Calendar({ marked }: { marked: Date[] }) {
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const today = new Date();

  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const weekCount = Math.ceil((cursor.getDay() + daysInMonth) / 7);
  const weeks: Date[][] = [];
  for (let w = 0; w < weekCount; w++) {
    const row: Date[] = [];
    for (let d = 0; d < 7; d++) {
      row.push(new Date(cursor.getFullYear(), cursor.getMonth(), 1 - cursor.getDay() + w * 7 + d));
    }
    weeks.push(row);
  }

  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const label = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <section className="card cal" aria-label="Calendar">
      <div className="card__head">
        <h2 className="card__heading">{label}</h2>
        <div className="cal__nav">
          <button type="button" className="cal__btn" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
          <button type="button" className="cal__btn" aria-label="Next month" onClick={() => shift(1)}>›</button>
        </div>
      </div>

      <table className="cal__grid">
        <thead>
          <tr>
            {WEEKDAYS.map(([short, full], i) => (
              <th key={i} scope="col" abbr={full}>{short}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((row, wi) => (
            <tr key={wi}>
              {row.map((d) => {
                const out = d.getMonth() !== cursor.getMonth();
                const isToday = sameDay(d, today);
                const has = marked.some((m) => sameDay(m, d));
                const cls = ["cal__day", out && "is-out", isToday && "is-today", has && !isToday && "has-appt"]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <td key={d.toISOString()}>
                    <span className={cls} aria-current={isToday ? "date" : undefined}>
                      {d.getDate()}
                      {has && (
                        <>
                          <span className="cal__dot" aria-hidden="true" />
                          <span className="sr-only">, appointment</span>
                        </>
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="cal__legend">
        <span><span className="cal__key cal__key--today" /> Today</span>
        <span><span className="cal__key cal__key--appt" /> Appointment</span>
      </div>
    </section>
  );
}