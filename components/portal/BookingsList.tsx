"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { BOOKING_SELECT, BookingRow, BookingStatus } from "@/lib/portal-types";
import { useAuth } from "@/components/portal/AuthProvider";
import { useDash } from "@/components/portal/DashContext";
import Image from "next/image";
import Link from "next/link";
import { CarIcon } from "@/components/Icons";
import { Empty, Loading, StatusBadge, dateLocale, longDate, shortDate } from "@/components/portal/dash-ui";
import { BookingLine } from "@/components/portal/BookingCards";
import { DayPanel, LANES, LaneIcon, MonthCalendar } from "@/components/portal/BookingsAgenda";
import { dayStart, expireOverdue, isOverdue, shownStatus, startOfToday, todayRole } from "@/lib/booking-state";
import { formatPrice } from "@/lib/i18n";
import { fill } from "@/lib/i18n";

const FILTERS: ("all" | BookingStatus)[] = ["all", "pending", "confirmed", "active", "completed", "cancelled", "no_show"];
/** The dot in front of each status chip. */
const DOT: Record<string, string> = { pending: "bg-warn", confirmed: "bg-volt", active: "bg-info", completed: "bg-go", cancelled: "bg-fg/40", no_show: "bg-danger" };
const VIEW_KEY = "voom-bookings-view";
const PAST_SHOWN = 8;
type PlanStep = { b: BookingRow; role: "request" | "pickup" | "return"; day: number };
type View = "calendar" | "list";

const firstOfMonth = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };

export default function BookingsList() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const [bookings, setBookings] = useState<BookingRow[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const [today] = useState(startOfToday);
  // The planner is the way in; the choice of the list is remembered
  const [view, setView] = useState<View>(() => { try { return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "calendar"; } catch { return "calendar"; } });
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [allPast, setAllPast] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  // The overview sends here with the status to look at: ?status=pending
  const wanted = useSearchParams().get("status");
  useEffect(() => {
    if (!wanted || !(FILTERS as string[]).includes(wanted)) return;
    // the address says what to show: the list, narrowed to that status
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilter(wanted as (typeof FILTERS)[number]);
    setView("list");
  }, [wanted]);

  useEffect(() => {
    if (!agency) return;
    expireOverdue()
      .then(() => sb.from("bookings").select(BOOKING_SELECT).eq("agency_id", agency.id).order("created_at", { ascending: false }))
      .then(({ data }) => setBookings((data ?? []) as unknown as BookingRow[]));
  }, [agency]);

  if (!bookings) return <Loading />;

  function chooseView(next: View) {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* the choice is just not remembered */ }
  }

  /** A day picked on the calendar: its month follows, and on a phone the day's list is brought into view. */
  function chooseDay(day: number) {
    setSelected(day);
    setMonth(firstOfMonth(day));
    if (window.matchMedia("(max-width: 1279px)").matches) panel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // A request past its pickup day is shown as expired, and counted with the cancelled ones (that is what it becomes)
  const kind = (b: BookingRow): BookingStatus => (isOverdue(b.status, b.date_from, today) ? "cancelled" : b.status);
  const needle = query.trim().toLowerCase();
  const matches = (b: BookingRow, f: (typeof FILTERS)[number]) => f === "all" || kind(b) === f;
  const shown = bookings
    .filter((b) => matches(b, filter))
    .filter((b) => !needle || `${b.customer?.name ?? ""} ${b.car?.make ?? ""} ${b.car?.model ?? ""}`.toLowerCase().includes(needle));
  // The cancelled and missed ones are not part of the day-to-day plan: they only appear on it when that is what is being looked at
  const closedFilter = filter === "cancelled" || filter === "no_show";
  const countOf = (f: (typeof FILTERS)[number]) => bookings.filter((b) => matches(b, f)).length;

  // The list reads like a plan: what happens on each day, from today on. A request is answered on its pickup day, a car goes out and comes back.
  const ahead: PlanStep[] = [];
  const late: PlanStep[] = [];
  const add = (step: PlanStep) => (step.day < today ? late : ahead).push(step);
  for (const b of shown) {
    const k = kind(b);
    if (k === "pending") ahead.push({ b, role: "request", day: dayStart(b.date_from) });
    else if (k === "confirmed") { add({ b, role: "pickup", day: dayStart(b.date_from) }); add({ b, role: "return", day: dayStart(b.date_to) }); }
    else if (k === "active") add({ b, role: "return", day: dayStart(b.date_to) });
  }
  const order = { request: 0, pickup: 1, return: 2 } as const;
  const byDay = new Map<number, PlanStep[]>();
  for (const step of ahead.sort((x, y) => x.day - y.day || order[x.role] - order[y.role])) byDay.set(step.day, [...(byDay.get(step.day) ?? []), step]);
  late.sort((x, y) => x.day - y.day);
  const tomorrow = new Date(today).setDate(new Date(today).getDate() + 1);
  const at = (iso: string) => new Date(iso).getTime();
  const past = shown.filter((b) => !["pending", "active", "confirmed"].includes(kind(b))).sort((x, y) => at(y.date_from) - at(x.date_from));

  const todayNote = { request: t.bookings.requestToday, pickup: t.bookings.pickupToday, return: t.bookings.returnToday } as const;
  const line = (b: BookingRow) => {
    const status = shownStatus(b.status, b.date_from, today);
    const role = todayRole(b.status, b.date_from, b.date_to, today);
    const duration = b.total_days === 1 ? t.common.day : fill(t.common.days, { n: b.total_days });
    return (
      <BookingLine
        href={`/${lang}/dashboard/bookings/${b.id}`}
        photo={b.car?.images?.[0]}
        title={b.customer?.name ?? t.bookings.unknownCustomer}
        subtitle={[b.car ? `${b.car.make} ${b.car.model}` : "", `${shortDate(b.date_from, lang)} → ${shortDate(b.date_to, lang)}`, duration].filter(Boolean).join(" · ")}
        price={b.total_price}
        lang={lang}
        status={status}
        statusLabel={status === "expired" ? t.bookings.expired : t.status[b.status]}
        note={role && role !== "ongoing" ? todayNote[role] : undefined}
        noteTone={role === "request" ? "warn" : "go"}
        muted={status === "completed" || status === "cancelled" || status === "expired" || status === "no_show"}
      />
    );
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{t.bookings.title}</h1>
        <p className="pb-1 text-fg/55">{fill(t.bookings.count, { n: bookings.length })}</p>
      </div>

      {/* One bar: how to look at the bookings, and what to look for */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t.bookings.viewLabel} className="flex rounded-full bg-fg/[0.07] p-1">
          {(["calendar", "list"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)} className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${view === v ? "bg-fg text-page" : "text-fg/70 hover:text-fg"}`}>{v === "list" ? t.bookings.viewList : t.bookings.viewCalendar}</button>
          ))}
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.bookings.search} aria-label={t.bookings.search} className="h-11 min-w-0 flex-1 basis-56 rounded-full border border-fg/15 bg-fg/5 px-5 text-base outline-none placeholder:text-fg/40 focus:border-volt sm:max-w-sm" />
      </div>
      {/* Each status is a card with its number: the filter is also the summary of the business */}
      <div role="group" aria-label={t.bookings.statusLabel} className="no-scrollbar -mx-4 mb-6 flex gap-2.5 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
        {FILTERS.map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={`rounded-2xl border p-3.5 text-start transition-colors max-sm:min-w-[7.5rem] max-sm:shrink-0 ${filter === f ? "border-volt bg-volt/10 ring-1 ring-volt" : "border-fg/10 bg-night hover:bg-fg/[0.04]"}`}>
            <span className="font-display block text-2xl font-extrabold leading-none tabular-nums">{countOf(f)}</span>
            <span className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-fg/65">
              {f === "all" ? null : <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[f]}`} />}
              <span className="truncate">{f === "all" ? t.bookings.all : t.status[f]}</span>
            </span>
          </button>
        ))}
      </div>

      {filter !== "all" || needle ? (
        <p className="-mt-2 mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg/60">
          {fill(t.bookings.showing, { n: shown.length, total: bookings.length })}
          <button type="button" onClick={() => { setFilter("all"); setQuery(""); }} className="font-semibold text-volt-soft hover:underline">{t.bookings.clearFilters}</button>
          {/* The calendar only shows one month: the list shows every booking that matches */}
          {view === "calendar" ? <button type="button" onClick={() => chooseView("list")} className="font-semibold text-volt-soft hover:underline">{t.bookings.seeAsList}</button> : null}
        </p>
      ) : null}

      {view === "calendar" ? (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <MonthCalendar month={month} onMonth={setMonth} selected={selected} onSelect={chooseDay} today={today} bookings={shown} withClosed={closedFilter} />
          <div ref={panel} className="scroll-mt-20 xl:sticky xl:top-8">
            <DayPanel day={selected} today={today} bookings={shown} onDay={chooseDay} withClosed={closedFilter} />
          </div>
        </div>
      ) : shown.length === 0 ? (
        <Empty>{bookings.length === 0 ? t.bookings.empty : t.bookings.noMatch}</Empty>
      ) : (
        <div className="space-y-7">
          {late.length > 0 ? <PlanDay title={t.bookings.late} sub={t.bookings.lateHint} tone="late" steps={late} today={today} /> : null}
          {[...byDay.entries()].map(([day, steps]) => (
            <PlanDay
              key={day}
              title={day === today ? t.overview.today : day === tomorrow ? t.overview.tomorrow : longDate(new Date(day).toISOString(), lang)}
              sub={day === today || day === tomorrow ? new Date(day).toLocaleDateString(dateLocale(lang), { weekday: "long", day: "numeric", month: "long" }) : undefined}
              steps={steps}
              today={today}
            />
          ))}
          {past.length > 0 ? (
            <section>
              <h2 className="mb-3 flex items-baseline gap-3 font-display text-lg font-extrabold">{t.bookings.groupPast}<span className="text-sm font-semibold text-fg/45">{past.length}</span></h2>
              <ul className="rounded-3xl border border-fg/10 bg-night p-1">
                {(allPast ? past : past.slice(0, PAST_SHOWN)).map((b) => (
                  <li key={b.id} className="relative not-last:after:absolute not-last:after:bottom-0 not-last:after:end-3 not-last:after:start-[5.75rem] not-last:after:h-px not-last:after:bg-fg/[0.08] not-last:after:content-['']">{line(b)}</li>
                ))}
              </ul>
              {!allPast && past.length > PAST_SHOWN ? (
                <button type="button" onClick={() => setAllPast(true)} className="mx-auto mt-4 flex rounded-full border border-fg/15 px-6 py-2.5 text-sm font-semibold transition-colors hover:bg-fg/10">{fill(t.bookings.showAll, { n: past.length })}</button>
              ) : null}
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}

/** One day of the list: its heading, and a line for each thing that happens that day. */
function PlanDay({ title, sub, tone, steps, today }: { title: string; sub?: string; tone?: "late"; steps: PlanStep[]; today: number }) {
  const { lang, dict } = useDash();
  const t = dict.dash;
  const what = { request: t.bookings.boardRequests, pickup: t.overview.pickupLabel, return: t.overview.returnLabel };
  return (
    <section>
      <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 font-display text-lg font-extrabold">
        <span className={tone === "late" ? "text-warn" : ""}>{title}</span>
        {sub ? <span className="text-sm font-semibold text-fg/45">{sub}</span> : null}
      </h2>
      <ul className="rounded-3xl border border-fg/10 bg-night p-1">
        {steps.map(({ b, role }) => {
          const lane = LANES.find((l) => l.role === role)!;
          const status = shownStatus(b.status, b.date_from, today);
          return (
            <li key={`${b.id}-${role}`} className="relative not-last:after:absolute not-last:after:bottom-0 not-last:after:end-3 not-last:after:start-[9.25rem] not-last:after:h-px not-last:after:bg-fg/[0.08] not-last:after:content-['']">
              <Link href={`/${lang}/dashboard/bookings/${b.id}`} className="group flex items-center gap-3.5 rounded-2xl px-3 py-3">
                <LaneIcon lane={lane} className="h-9 w-9" />
                <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-fg/10 text-fg/30">
                  {b.car?.images?.[0] ? <Image src={b.car.images[0]} alt="" fill sizes="64px" className="object-cover transition-transform duration-300 group-hover:scale-110" /> : <span className="absolute inset-0 flex items-center justify-center"><CarIcon className="h-5 w-5" /></span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold transition-colors group-hover:text-volt-soft">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                  <span className="block truncate text-sm text-fg/55"><span className={`font-semibold ${lane.tone}`}>{what[role]}</span>{" · "}{[b.car ? `${b.car.make} ${b.car.model}` : "", `${shortDate(b.date_from, lang)} → ${shortDate(b.date_to, lang)}`].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusBadge status={status} label={status === "expired" ? t.bookings.expired : t.status[b.status]} />
                  <span className="font-display font-extrabold leading-none">{formatPrice(b.total_price, lang)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
