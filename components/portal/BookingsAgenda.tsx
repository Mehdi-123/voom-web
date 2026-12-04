"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowIcon, CalendarIcon, CarIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";
import { fill, formatPrice } from "@/lib/i18n";
import { dayRole, type DayRole } from "@/lib/booking-state";
import type { BookingRow } from "@/lib/portal-types";
import { useDash } from "./DashContext";
import { StatusBadge, dateLocale, shortDate } from "./dash-ui";

const nextDay = (ms: number) => { const d = new Date(ms); d.setDate(d.getDate() + 1); return d.getTime(); };

/** The three things an agency does on a given day, each with its colour and arrow. */
export const LANES = [
  { role: "request", tone: "text-warn", chip: "bg-warn/15", dot: "bg-warn", arrow: "" },
  { role: "pickup", tone: "text-go", chip: "bg-go/15", dot: "bg-go", arrow: "-rotate-45" },
  { role: "return", tone: "text-info", chip: "bg-info/15", dot: "bg-info", arrow: "rotate-[135deg]" },
  { role: "closed", tone: "text-fg/65", chip: "bg-fg/10", dot: "bg-fg/40", arrow: "" },
] as const;

export const laneLabels = (b: { boardRequests: string; boardPickups: string; boardReturns: string; boardClosed: string }) => ({ request: b.boardRequests, pickup: b.boardPickups, return: b.boardReturns, closed: b.boardClosed });

/** Whether the step of that lane is already behind it: a car handed over, a car back. A request is never done. */
export const isDone = (role: DayRole, status: string) => (role === "pickup" ? status === "active" || status === "completed" : role === "return" && status === "completed");

/** The round icon of a lane: a question mark for a request, an arrow out for a pickup, an arrow back for a return. */
export function LaneIcon({ lane, className }: { lane: (typeof LANES)[number]; className: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${lane.chip} ${lane.tone} ${className}`}>
      {lane.role === "request" || lane.role === "closed" ? <span className="text-xs font-extrabold">{lane.role === "request" ? "?" : "×"}</span> : <ArrowIcon className={`h-3.5 w-3.5 ${lane.arrow} rtl:scale-x-[-1]`} />}
    </span>
  );
}

const shiftDay = (ms: number, by: number) => { const d = new Date(ms); d.setDate(d.getDate() + by); return d.getTime(); };

/** One day of the planner: its date, a count of what it holds, and the requests, pickups and returns of that day, each a line with the car. */
export function DayPanel({ day, today, bookings, onDay, withClosed }: { day: number; today: number; bookings: BookingRow[]; onDay: (day: number) => void; /** Also lay out the cancelled and missed ones, when that is what is being looked at. */ withClosed?: boolean }) {
  const { dict, lang } = useDash();
  const t = dict.dash;
  const items = bookings.flatMap((b) => { const role = dayRole(b.status, b.date_from, b.date_to, day, today, withClosed); return role ? [{ b, role }] : []; });
  const away = items.filter((i) => i.role === "ongoing").length;
  const labels = laneLabels(t.bookings);
  const hints = { request: t.bookings.hintRequests, pickup: t.bookings.hintPickups, return: t.bookings.hintReturns, closed: t.bookings.hintClosed };
  const lanes = LANES.map((l) => ({ ...l, list: items.filter((i) => i.role === l.role).sort((x, y) => Number(isDone(x.role, x.b.status)) - Number(isDone(y.role, y.b.status))) })).filter((l) => l.list.length > 0);
  const when = day === today ? t.overview.today : day === shiftDay(today, 1) ? t.overview.tomorrow : null;

  return (
    <section className="rounded-3xl border border-fg/10 bg-night p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-xs font-bold uppercase tracking-wider ${when ? "text-volt-soft" : "text-fg/45"}`}>{when ?? new Date(day).getFullYear()}</p>
          <h2 className="font-display mt-0.5 text-2xl font-extrabold capitalize leading-tight">{new Date(day).toLocaleDateString(dateLocale(lang), { weekday: "long", day: "numeric", month: "long" })}</h2>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={() => onDay(shiftDay(day, -1))} aria-label={t.bookings.prevDay} className="flex h-9 w-9 items-center justify-center rounded-full bg-fg/[0.07] transition-colors hover:bg-fg/15"><ChevronLeftIcon className="h-4 w-4 rtl:rotate-180" /></button>
          <button type="button" onClick={() => onDay(shiftDay(day, 1))} aria-label={t.bookings.nextDay} className="flex h-9 w-9 items-center justify-center rounded-full bg-fg/[0.07] transition-colors hover:bg-fg/15"><ChevronRightIcon className="h-4 w-4 rtl:rotate-180" /></button>
        </div>
      </div>

      {lanes.length === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-fg/15 px-4 py-9 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-fg/[0.06] text-fg/45"><CalendarIcon className="h-5 w-5" /></span>
          <p className="text-sm text-fg/60">{t.bookings.dayEmpty}</p>
          {away > 0 ? <p className="text-xs font-semibold text-fg/50">{fill(t.bookings.onTheRoad, { n: away })}</p> : null}
        </div>
      ) : (
        <>
          <div className="mt-5 space-y-5">
            {lanes.map((lane) => (
              <div key={lane.role}>
                <div className="mb-1.5 flex items-center gap-3">
                  <LaneIcon lane={lane} className="h-8 w-8" />
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 text-sm font-bold">
                      {labels[lane.role]}
                      <span className="rounded-full bg-fg/10 px-2 py-0.5 text-[11px] font-bold text-fg/70">{lane.list.length}</span>
                    </h3>
                    <p className="text-xs text-fg/50">{hints[lane.role]}</p>
                  </div>
                </div>
                <ul className="max-h-80 overflow-y-auto">
                  {lane.list.map(({ b }) => (
                    <li key={b.id}>
                      <Link href={`/${lang}/dashboard/bookings/${b.id}`} className="flex items-center gap-3 rounded-2xl px-1.5 py-2 transition-colors hover:bg-fg/[0.05]">
                        <span className="relative flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fg/10 text-fg/30">
                          {b.car?.images?.[0] ? <Image src={b.car.images[0]} alt="" fill sizes="56px" className="object-cover" /> : <CarIcon className="h-5 w-5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                          <span className="block truncate text-xs text-fg/55">{[b.car ? `${b.car.make} ${b.car.model}` : "", `${shortDate(b.date_from, lang)} → ${shortDate(b.date_to, lang)}`].filter(Boolean).join(" · ")}</span>
                        </span>
                        {/* What the booking is now, so a car already handed over or a rental already over is never a surprise */}
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          {lane.role === "request" ? null : <StatusBadge status={b.status} label={t.status[b.status]} />}
                          <span className="text-xs font-bold tabular-nums text-fg/60">{formatPrice(b.total_price, lang)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {away > 0 ? <p className="mt-5 border-t border-fg/10 pt-4 text-sm text-fg/55">{fill(t.bookings.onTheRoad, { n: away })}</p> : null}
        </>
      )}
    </section>
  );
}

/** A month of bookings: on each day, what goes out and comes back, and the darker the day, the more cars are away. */
export function MonthCalendar({ month, onMonth, selected, onSelect, today, bookings, withClosed }: {
  /** First day of the month shown. */ month: number; onMonth: (first: number) => void; selected: number; onSelect: (day: number) => void; today: number; bookings: BookingRow[]; /** Also mark the cancelled and missed ones, when that is what is being looked at. */ withClosed?: boolean;
}) {
  const { dict, lang } = useDash();
  const b = dict.dash.bookings;
  const labels = laneLabels(b);
  const locale = dateLocale(lang);
  const first = useMemo(() => new Date(month), [month]);
  // Weeks start on Monday
  const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - ((first.getDay() + 6) % 7)).getTime();
  const days = useMemo(() => {
    const list: number[] = [];
    for (let d = gridStart; list.length < 42; d = nextDay(d)) list.push(d);
    // The last row is dropped when it only holds the next month
    return new Date(list[35]).getMonth() === first.getMonth() ? list : list.slice(0, 35);
  }, [gridStart, first]);

  const stats = useMemo(() => {
    const map = new Map<number, Record<DayRole, number>>();
    for (const bk of bookings) {
      for (let d = Math.max(new Date(bk.date_from).setHours(0, 0, 0, 0), days[0]); d <= Math.min(new Date(bk.date_to).setHours(0, 0, 0, 0), days[days.length - 1]); d = nextDay(d)) {
        const role = dayRole(bk.status, bk.date_from, bk.date_to, d, today, withClosed);
        if (!role) continue;
        const row = map.get(d) ?? { request: 0, pickup: 0, return: 0, ongoing: 0, closed: 0 };
        row[role] += 1;
        map.set(d, row);
      }
    }
    return map;
  }, [bookings, days, today, withClosed]);

  // The more cars are out on a day, the deeper its purple
  const out = (d: number) => { const r = stats.get(d); return r ? r.pickup + r.return + r.ongoing + r.request + r.closed : 0; };
  const peak = Math.max(1, ...days.map(out));
  const tint = (n: number) => (n === 0 ? "" : n / peak > 0.7 ? "bg-volt/25" : n / peak > 0.35 ? "bg-volt/15" : "bg-volt/[0.08]");

  const lanesInPlay = LANES.filter((l) => (l.role === "closed") === !!withClosed);
  const weekday = (i: number, style: "narrow" | "short") => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: style });
  const step = (by: number) => onMonth(new Date(first.getFullYear(), first.getMonth() + by, 1).getTime());
  const isToday = new Date(today).getMonth() === first.getMonth() && new Date(today).getFullYear() === first.getFullYear();

  return (
    <section className="rounded-3xl border border-fg/10 bg-night p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold capitalize sm:text-xl">{first.toLocaleDateString(locale, { month: "long", year: "numeric" })}</h2>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => { onMonth(new Date(new Date(today).getFullYear(), new Date(today).getMonth(), 1).getTime()); onSelect(today); }} disabled={isToday && selected === today} className="me-1 rounded-full bg-fg/[0.07] px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-fg/15 disabled:opacity-40">{dict.dash.overview.today}</button>
          <button type="button" onClick={() => step(-1)} aria-label={b.prevMonth} className="flex h-8 w-8 items-center justify-center rounded-full bg-fg/[0.07] transition-colors hover:bg-fg/15"><ChevronLeftIcon className="h-4 w-4 rtl:rotate-180" /></button>
          <button type="button" onClick={() => step(1)} aria-label={b.nextMonth} className="flex h-8 w-8 items-center justify-center rounded-full bg-fg/[0.07] transition-colors hover:bg-fg/15"><ChevronRightIcon className="h-4 w-4 rtl:rotate-180" /></button>
        </div>
      </div>

      {/* What the marks on the days mean */}
      <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-fg/60">
        {lanesInPlay.map((l) => <span key={l.role} className="flex items-center gap-1.5"><LaneIcon lane={l} className="h-4 w-4 [&_svg]:h-2.5 [&_svg]:w-2.5 [&_span]:text-[9px]" />{labels[l.role]}</span>)}
        {withClosed ? null : <span className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-6 rounded bg-gradient-to-r from-volt/[0.08] to-volt/25" />{b.busyShort}</span>}
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-fg/45 sm:text-[11px]">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="pb-1"><span className="sm:hidden">{weekday(i, "narrow")}</span><span className="hidden sm:inline">{weekday(i, "short")}</span></span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = new Date(d).getMonth() === first.getMonth();
          const r = stats.get(d);
          // Days of the next or the previous month are only there to fill the week: nothing is drawn on them
          const marks = inMonth ? lanesInPlay.map((l) => ({ ...l, n: r?.[l.role] ?? 0 })).filter((m) => m.n > 0) : [];
          const active = d === selected;
          return (
            <button key={d} type="button" onClick={() => onSelect(d)} aria-pressed={active} className={`flex h-[3.4rem] flex-col items-center justify-start gap-0.5 rounded-xl px-0.5 pt-1 transition-colors sm:h-[3.75rem] ${inMonth ? tint(out(d)) : ""} ${active ? "ring-2 ring-volt" : "hover:bg-fg/[0.07]"} ${inMonth ? "" : "opacity-30"}`}>
              <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] font-bold tabular-nums ${d === today ? "on-volt bg-volt text-white" : ""}`}>{new Date(d).getDate()}</span>
              <span className="flex flex-wrap justify-center gap-0.5">
                {marks.map((m) => (
                  <span key={m.role} className={`flex items-center gap-px rounded px-1 py-px text-[10px] font-bold leading-none ${m.chip} ${m.tone}`}>
                    {m.role === "request" || m.role === "closed" ? <span>{m.role === "request" ? "?" : "×"}</span> : <ArrowIcon className={`h-2.5 w-2.5 ${m.arrow} rtl:scale-x-[-1]`} />}
                    <span className="tabular-nums">{m.n}</span>
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
