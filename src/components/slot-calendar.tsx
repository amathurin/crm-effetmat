"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DaySlots, Slot } from "@/lib/availability";

const WEEKDAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const SHORT_DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

type Ym = { y: number; m: number }; // m : 0-11

function parse(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m: m - 1, d };
}
function key(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function cmp(a: Ym, b: Ym) {
  return a.y * 12 + a.m - (b.y * 12 + b.m);
}

/**
 * Sélecteur style « agenda » : grille mensuelle (jours disponibles en
 * surbrillance) + liste des heures du jour choisi.
 */
export function SlotCalendar({
  days,
  aside,
  today,
  onPick,
}: {
  days: DaySlots[];
  /** Colonne de gauche (prestation, durée, adresse…). */
  aside?: React.ReactNode;
  /** yyyy-MM-dd (fuseau du studio) pour marquer aujourd'hui. */
  today?: string;
  onPick: (slot: Slot, day: DaySlots) => void;
}) {
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const first = parse(days[0].date);
  const last = parse(days[days.length - 1].date);

  const [selectedDate, setSelectedDate] = useState(days[0].date);
  const [month, setMonth] = useState<Ym>({ y: first.y, m: first.m });

  const canPrev = cmp(month, first) > 0;
  const canNext = cmp(month, last) < 0;
  const go = (delta: number) => {
    const n = new Date(Date.UTC(month.y, month.m + delta, 1));
    const next = { y: n.getUTCFullYear(), m: n.getUTCMonth() };
    setMonth(next);
    // Sélectionne le premier jour disponible du mois affiché.
    const firstOfMonth = days.find((d) => {
      const p = parse(d.date);
      return p.y === next.y && p.m === next.m;
    });
    if (firstOfMonth) setSelectedDate(firstOfMonth.date);
  };

  // Grille : semaines commençant le lundi.
  const cells = useMemo(() => {
    const dim = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
    const lead = (new Date(Date.UTC(month.y, month.m, 1)).getUTCDay() + 6) % 7;
    const out: (number | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= dim; d++) out.push(d);
    return out;
  }, [month]);

  const selected = byDate.get(selectedDate) ?? null;
  const sel = parse(selectedDate);
  const selWeekday = new Date(Date.UTC(sel.y, sel.m, sel.d)).getUTCDay();

  return (
    <div className="bk-cal grid overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
      {aside ? (
        <div className="border-b border-border p-6 md:border-r md:border-b-0">{aside}</div>
      ) : null}

      <div className={`p-5 sm:p-6 ${aside ? "" : "md:col-span-2"}`}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-base font-semibold text-text">
            {MONTHS[month.m]} <span className="font-normal text-text-muted">{month.y}</span>
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={!canPrev}
              aria-label="Mois précédent"
              className="grid size-9 place-items-center rounded-md text-text hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={!canNext}
              aria-label="Mois suivant"
              className="grid size-9 place-items-center rounded-md text-text hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w) => (
            <span key={w} className="pb-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
              {w}
            </span>
          ))}
          {cells.map((d, i) => {
            if (d == null) return <span key={`e${i}`} />;
            const k = key(month.y, month.m, d);
            const available = byDate.has(k);
            const isSel = k === selectedDate;
            return (
              <button
                key={k}
                type="button"
                disabled={!available}
                onClick={() => setSelectedDate(k)}
                aria-pressed={isSel}
                aria-label={available ? byDate.get(k)!.label : undefined}
                className={[
                  "relative grid aspect-square place-items-center rounded-md text-sm transition-colors",
                  isSel
                    ? "bg-primary font-semibold text-primary-foreground"
                    : available
                      ? "bg-surface-muted font-semibold text-text hover:ring-2 hover:ring-primary"
                      : "text-text-muted/60",
                ].join(" ")}
              >
                {d}
                {k === today ? (
                  <span
                    className={`absolute bottom-1.5 size-1 rounded-full ${isSel ? "bg-primary-foreground" : "bg-primary"}`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border p-5 sm:p-6 md:border-t-0 md:border-l">
        <p className="mb-4 text-base font-semibold text-text">
          {SHORT_DAYS[selWeekday]} <span className="font-normal text-text-muted">{sel.d}</span>
        </p>
        {selected ? (
          <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
            {selected.slots.map((slot) => (
              <button
                key={slot.start}
                type="button"
                onClick={() => onPick(slot, selected)}
                className="flex items-center justify-center gap-2 rounded-md border border-border bg-surface py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
              >
                <span className="size-2 rounded-full bg-success" />
                {slot.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">Aucune disponibilité ce jour-là.</p>
        )}
      </div>
    </div>
  );
}
