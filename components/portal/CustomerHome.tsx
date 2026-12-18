"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { CarIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Initial, Loading, StandingChip, StatusBadge, dateLocale, shortDate } from "./dash-ui";
import IdentityCard from "./IdentityCard";
import { BookingLine } from "./BookingCards";
import { expireOverdue, isOverdue, shownStatus } from "@/lib/booking-state";

type Row = {
  id: string; date_from: string; date_to: string; total_days: number; total_price: number; status: string;
  cars: { make: string; model: string; year: number; images: string[] | null; agencies: { name: string } | null } | null;
};
const FILTERS = ["all", "pending", "confirmed", "active", "completed", "cancelled", "no_show"] as const;
const DAY = 86_400_000;
const PAST_SHOWN = 8;
/** The dot in front of each status. */
const DOT: Record<string, string> = { pending: "bg-warn", confirmed: "bg-volt", active: "bg-info", completed: "bg-go", cancelled: "bg-fg/40", no_show: "bg-danger" };

/** A renter's home: the next trip drawn as a route, how their identity check stands, a few numbers, and every booking they made. */
export default function CustomerHome() {
  const { user, renter, identity } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const m = t.me;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [allPast, setAllPast] = useState(false);
  const [today] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); });

  useEffect(() => {
    if (!user) return;
    expireOverdue()
      .then(() => sb.from("bookings").select("id, date_from, date_to, total_days, total_price, status, cars(make, model, year, images, agencies(name))").eq("customer_id", user.id).order("created_at", { ascending: false }))
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, [user]);

  if (!rows) return <Loading />;
  // A request past its pickup day is shown as expired, and counted with the cancelled ones (that is what it becomes)
  const kind = (r: Row) => (isOverdue(r.status, r.date_from, today) ? "cancelled" : r.status);
  const shown = filter === "all" ? rows : rows.filter((r) => kind(r) === filter);
  const ahead = shown.filter((r) => ["pending", "confirmed", "active"].includes(kind(r)));
  const over = shown.filter((r) => !ahead.includes(r));
  const countOf = (f: (typeof FILTERS)[number]) => (f === "all" ? rows.length : rows.filter((r) => kind(r) === f).length);

  // The trip to look forward to: the one in progress, else the soonest confirmed one, else the soonest request still waiting for the agency
  const soonest = (status: string) => rows.filter((r) => r.status === status && new Date(r.date_to).getTime() >= today && !isOverdue(r.status, r.date_from, today))
    .sort((a, b) => new Date(a.date_from).getTime() - new Date(b.date_from).getTime())[0];
  const trip = rows.find((r) => r.status === "active") ?? soonest("confirmed") ?? soonest("pending");
  const untilStart = (r: Row) => Math.round((new Date(r.date_from).setHours(0, 0, 0, 0) - today) / DAY);
  const startsIn = (r: Row) => { const n = untilStart(r); return n <= 0 ? m.todayLabel : n === 1 ? m.tomorrow : fill(m.inDays, { n }); };
  const completed = rows.filter((r) => kind(r) === "completed");
  const spent = completed.reduce((sum, r) => sum + r.total_price, 0);
  const photo = trip?.cars?.images?.[0];
  const upcoming = [...ahead].sort((x, y) => new Date(x.date_from).getTime() - new Date(y.date_from).getTime());
  const past = [...over].sort((x, y) => new Date(y.date_from).getTime() - new Date(x.date_from).getTime());

  /** One booking as a line: the car, the agency and the dates, how it stands and what it costs. */
  const line = (b: Row) => {
    const status = shownStatus(b.status, b.date_from, today);
    const duration = b.total_days === 1 ? t.common.day : fill(t.common.days, { n: b.total_days });
    return (
      <BookingLine
        href={`/${lang}/dashboard/bookings/${b.id}`}
        photo={b.cars?.images?.[0]}
        title={b.cars ? `${b.cars.make} ${b.cars.model} ${b.cars.year}` : "—"}
        subtitle={[b.cars?.agencies?.name, `${shortDate(b.date_from, lang)} → ${shortDate(b.date_to, lang)}`, duration].filter(Boolean).join(" · ")}
        price={b.total_price}
        lang={lang}
        status={status}
        statusLabel={status === "expired" ? t.bookings.expired : t.status[b.status as keyof typeof t.status]}
        note={b.status === "pending" ? m.waiting : b.status === "confirmed" ? startsIn(b) : b.status === "active" ? m.ongoing : undefined}
        noteTone={b.status === "pending" ? "warn" : b.status === "confirmed" ? "go" : "info"}
        muted={["completed", "cancelled", "expired", "no_show"].includes(status)}
      />
    );
  };
  const groups = [{ key: "ahead", title: m.upcomingTitle, list: upcoming }, { key: "past", title: m.pastTitle, list: allPast ? past : past.slice(0, PAST_SHOWN), total: past.length }].filter((g) => g.list.length > 0);

  return (
    <div className="space-y-6">
      {/* Who this is, and the way to the app */}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <Initial name={renter?.name} src={renter?.avatar_url} className="h-14 w-14 text-2xl sm:h-16 sm:w-16" />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-fg/50">{dict.nav.account}</p>
            <h1 className="font-display mt-0.5 text-balance text-3xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{renter?.name ?? user?.email}</h1>
            {identity?.status === "approved" ? (
              <div className="mt-2"><StandingChip tone="go" label={m.idApproved} /></div>
            ) : identity?.status === "pending" ? (
              <div className="mt-2"><StandingChip tone="warn" label={m.idPendingShort} /></div>
            ) : null}
          </div>
        </div>
        <Link href={`/${lang}#download`} className="on-volt rounded-full bg-volt px-6 py-3 font-bold text-white transition-colors hover:bg-volt-soft">{m.getApp}</Link>
      </header>

      {identity && (identity.status === "none" || identity.status === "rejected") ? <IdentityCard /> : null}

      {/* The next trip, drawn as its route, with the numbers of the renter beside it */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {trip ? (
          <Link href={`/${lang}/dashboard/bookings/${trip.id}`} className="group grid overflow-hidden rounded-3xl border border-fg/10 bg-night transition-shadow duration-500 hover:shadow-lg hover:shadow-black/5 sm:grid-cols-[13.5rem_minmax(0,1fr)]">
            <span className="relative isolate flex h-40 items-start border-0 hero-night p-3 sm:h-auto sm:min-h-52">
              {photo ? <Image src={photo} alt="" fill sizes="(min-width: 640px) 216px, 100vw" priority className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105" /> : <CarIcon className="absolute end-4 top-1/2 -z-10 h-10 w-10 -translate-y-1/2 text-white/30" />}
              <span className="flex rounded-full bg-night shadow-md sm:hidden"><StatusBadge status={trip.status} label={t.status[trip.status as keyof typeof t.status]} /></span>
            </span>
            <span className="flex min-w-0 flex-col justify-center gap-4 p-5 sm:p-6">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-fg/55">{trip.status === "pending" ? m.nextPending : m.nextTitle}</span>
                  <span className="font-display mt-1.5 block truncate text-3xl font-extrabold leading-none tracking-tight">{trip.cars ? `${trip.cars.make} ${trip.cars.model}` : "—"}</span>
                  <span className="mt-1.5 block truncate text-fg/60">{[trip.cars?.year, trip.cars?.agencies?.name].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="hidden shrink-0 sm:flex"><StatusBadge status={trip.status} label={t.status[trip.status as keyof typeof t.status]} /></span>
              </span>
              <span className="flex flex-wrap items-center gap-2.5">
                {[[trip.date_from, t.bookings.pickupDay], [trip.date_to, t.bookings.returnDay]].map(([iso, label], i) => (
                  <span key={label} className="flex items-center gap-2.5">
                    {i === 1 ? <span aria-hidden className="text-fg/40 rtl:rotate-180">→</span> : null}
                    <span className="rounded-2xl bg-fg/[0.06] px-3.5 py-2.5">
                      <span className="font-display block text-xl font-extrabold leading-none">{shortDate(iso, lang)}</span>
                      <span className="mt-1 block text-xs text-fg/55">{label} · {new Date(iso).toLocaleDateString(dateLocale(lang), { weekday: "short" })}</span>
                    </span>
                  </span>
                ))}
                {trip.status === "active" ? null : (
                  <span className={`ms-auto inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-bold ${untilStart(trip) <= 0 ? "on-volt bg-volt text-white" : "border border-fg/15 bg-fg/[0.05] text-fg"}`}>
                    {untilStart(trip) <= 0
                      ? <span aria-hidden className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-white/70 motion-reduce:hidden" /><span className="relative h-2 w-2 rounded-full bg-white" /></span>
                      : <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 text-fg/55" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>}
                    {startsIn(trip)}
                  </span>
                )}
              </span>
            </span>
          </Link>
        ) : (
          <div className="grid overflow-hidden rounded-3xl border border-fg/10 bg-night sm:grid-cols-[13.5rem_minmax(0,1fr)]">
            <span aria-hidden className="relative isolate flex h-32 items-center justify-center overflow-hidden border-0 hero-night sm:h-auto sm:min-h-52">
              <CarIcon className="h-16 w-16 text-white/85" />
              <span className="absolute inset-x-6 bottom-7 border-t-2 border-dashed border-white/30" />
            </span>
            <div className="flex min-w-0 flex-col justify-center gap-4 p-5 sm:p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-fg/55">{m.nextTitle}</p>
                <h2 className="font-display mt-1.5 text-3xl font-extrabold leading-none tracking-tight">{m.noTripTitle}</h2>
                <p className="mt-2 max-w-md text-fg/60">{m.noTripText}</p>
              </div>
              <Link href={`/${lang}/cars`} className="on-volt inline-flex h-11 items-center gap-2 self-start rounded-2xl bg-volt px-5 text-sm font-bold text-white transition-colors hover:bg-volt-soft">{m.browseCars} <span aria-hidden className="rtl:rotate-180">→</span></Link>
            </div>
          </div>
        )}
        {/* What the renter spent, in a card of its own, with the way to book again */}
        <section className="on-volt relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-3xl hero-night p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/70">{m.statSpent}</p>
            <p className="font-display mt-2 text-4xl font-extrabold leading-none tracking-tight [overflow-wrap:anywhere]">{formatPrice(spent, lang)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[[rows.length, m.statBookings], [completed.length, m.statCompleted]].map(([value, label]) => (
              <span key={label} className="rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-semibold"><span className="font-extrabold tabular-nums">{value}</span> {label}</span>
            ))}
          </div>
          {/* With no trip planned the card above already says "see the cars": the button is only here when there is a trip */}
          {trip ? (
            <Link href={`/${lang}/cars`} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-bold text-ink transition-transform hover:scale-[1.02]">{m.bookAnother} <span aria-hidden className="rtl:rotate-180">→</span></Link>
          ) : null}
        </section>
      </div>

      {/* My bookings: each status is a card with its number */}
      <section>
        <h2 className="font-display mb-4 text-2xl font-extrabold">{m.allBookings}</h2>
        {rows.length > 0 ? (
          <div role="group" aria-label={t.bookings.statusLabel} className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {FILTERS.filter((f) => f === "all" || f !== "no_show" || countOf(f) > 0).map((f) => (
              <button key={f} type="button" onClick={() => { setFilter(f); setAllPast(false); }} aria-pressed={filter === f} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${filter === f ? "bg-fg text-page" : "border border-fg/10 bg-night text-fg/75 hover:bg-fg/[0.06]"}`}>
                {f === "all" ? null : <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[f]}`} />}
                {f === "all" ? t.bookings.all : t.status[f]} <span className="opacity-60">{countOf(f)}</span>
              </button>
            ))}
          </div>
        ) : null}

        {shown.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-fg/15 p-10 text-center">
            <p className="font-semibold">{m.empty}</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-fg/55">{m.emptyHint}</p>
          </div>
        ) : (
          <div className="space-y-7">
            {groups.map((g) => (
              <div key={g.key}>
                <h3 className="mb-3 flex items-baseline gap-3 font-display text-lg font-extrabold">{g.title}<span className="text-sm font-semibold text-fg/45">{g.total ?? g.list.length}</span></h3>
                <ul className="rounded-3xl border border-fg/10 bg-night p-1">
                  {g.list.map((b) => (
                    <li key={b.id} className="relative not-last:after:absolute not-last:after:bottom-0 not-last:after:end-3 not-last:after:start-[5.75rem] not-last:after:h-px not-last:after:bg-fg/[0.08] not-last:after:content-['']">{line(b)}</li>
                  ))}
                </ul>
                {g.total && g.total > g.list.length ? (
                  <button type="button" onClick={() => setAllPast(true)} className="mx-auto mt-4 flex rounded-full border border-fg/15 px-6 py-2.5 text-sm font-semibold transition-colors hover:bg-fg/10">{fill(t.bookings.showAll, { n: g.total })}</button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
