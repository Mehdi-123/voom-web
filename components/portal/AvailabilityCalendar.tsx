"use client";

import { ReactNode, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";

const LOCALE: Record<Locale, string> = { fr: "fr-MA", ar: "ar-MA", en: "en-GB" };
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parse = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };

type Props = {
  from: string;
  to: string;
  min: string;
  /** Days taken by Voom rentals */
  rentals: Set<string>;
  /** Days the agency blocked itself */
  blocked: Set<string>;
  lang: Locale;
  labels: { rental: string; blocked: string };
  onChange: (from: string, to: string) => void;
};

const arrowCls = "flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-fg/10 disabled:opacity-25 disabled:hover:bg-transparent";

/** One month, drawn like the calendar shown when renting a car: round days, solid ends, a soft band between them. */
function Month({ view, back, forward, ...p }: Props & { view: Date; back?: ReactNode; forward?: ReactNode }) {
  const locale = LOCALE[p.lang];
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // weeks start on Monday
  const count = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))];
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "narrow" }));
  const waitingEnd = !!p.from && !p.to;
  const taken = (k: string) => p.rentals.has(k) || p.blocked.has(k);
  const crosses = (a: string, b: string) => { for (let d = parse(a); iso(d) <= b; d.setDate(d.getDate() + 1)) if (taken(iso(d))) return true; return false; };

  const pick = (k: string) => {
    if (!waitingEnd || k < p.from || crosses(p.from, k)) p.onChange(k, "");
    else p.onChange(p.from, k);
  };

  return (
    <div className="w-full max-w-[20rem]">
      <div className="mb-3 flex h-9 items-center justify-between">
        {back ?? <span className="h-9 w-9" />}
        <span className="font-display text-base font-extrabold capitalize">{view.toLocaleDateString(locale, { month: "long", year: "numeric" })}</span>
        {forward ?? <span className="h-9 w-9" />}
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-bold uppercase text-fg/45">{weekdays.map((w, i) => <span key={i} className="py-1.5">{w}</span>)}</div>
      <div className="grid grid-cols-7">
        {cells.map((day, i) => {
          if (!day) return <span key={`gap-${i}`} />;
          const k = iso(day);
          const past = k < p.min;
          const rental = p.rentals.has(k);
          const mine = p.blocked.has(k);
          const end = k === p.from || k === p.to;
          const between = !!p.from && !!p.to && k > p.from && k < p.to;
          const cls = end ? "bg-volt font-bold text-white"
            : between ? "bg-volt/20 font-semibold text-volt-soft"
            : mine ? "border border-dashed border-fg/30 text-fg/45 line-through decoration-fg/40"
            : rental ? "text-fg/20 line-through"
            : past ? "text-fg/20"
            : k === p.min ? "font-bold ring-1 ring-volt/50 group-hover:bg-fg/10"
            : "group-hover:bg-fg/10";
          return (
            <button key={k} type="button" disabled={past || rental || mine} onClick={() => pick(k)} aria-pressed={end} className="group flex aspect-square items-center justify-center disabled:cursor-not-allowed">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm tabular-nums transition-colors ${cls}`}>{day.getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The car's next months at a glance: days rented through Voom (struck through, like any taken day), days blocked by the agency (dashed) and free days.
 * Two clicks on free days pick a block; a block cannot cross a taken day.
 */
export default function AvailabilityCalendar(props: Props) {
  const [view, setView] = useState(() => { const d = parse(props.min); d.setDate(1); return d; });
  const next = new Date(view.getFullYear(), view.getMonth() + 1, 1);
  const canBack = view > parse(props.min);
  const move = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
  const prevButton = <button type="button" disabled={!canBack} onClick={() => move(-1)} aria-label="‹" className={arrowCls}><ChevronLeftIcon className="h-5 w-5 rtl:rotate-180" /></button>;
  const nextButton = <button type="button" onClick={() => move(1)} aria-label="›" className={arrowCls}><ChevronRightIcon className="h-5 w-5 rtl:rotate-180" /></button>;

  return (
    <div className="@container">
      {/* Two months when there is room, one otherwise: the next arrow sits on the last month shown */}
      <div className="grid justify-items-center gap-x-10 @2xl:grid-cols-2">
        <Month view={view} {...props} back={prevButton} forward={<span className="block h-9 w-9"><span className="@2xl:hidden">{nextButton}</span></span>} />
        <div className="hidden w-full @2xl:flex @2xl:justify-center"><Month view={next} {...props} forward={nextButton} /></div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-fg/60">
        <span className="flex items-center gap-2"><span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full"><span className="h-px w-3 bg-fg/40" /></span>{props.labels.rental}</span>
        <span className="flex items-center gap-2"><span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-fg/40"><span className="h-px w-3 bg-fg/40" /></span>{props.labels.blocked}</span>
      </div>
    </div>
  );
}
