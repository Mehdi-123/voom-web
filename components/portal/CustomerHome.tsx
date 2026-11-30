"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { CarIcon, CheckIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Initial, Loading, dateLocale } from "./dash-ui";
import IdentityCard from "./IdentityCard";
import { TripCard, TripTile } from "./BookingCards";
import { expireOverdue, isOverdue, shownStatus } from "@/lib/booking-state";

type Row = {
  id: string; date_from: string; date_to: string; total_days: number; total_price: number; status: string;
  cars: { make: string; model: string; year: number; images: string[] | null; agencies: { name: string } | null } | null;
};
const FILTERS = ["all", "pending", "confirmed", "active", "completed", "cancelled", "no_show"] as const;
const DAY = 86_400_000;

/** A renter's home: the next trip, how their identity check stands, a few numbers, and every booking they made. */
export default function CustomerHome() {
  const { user, renter, identity } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const m = t.me;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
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
  const locale = dateLocale(lang);
  // The countdown as a big number when it is a few days away, a word when it is close: days to the pickup, or to the return once the rental is under way
  const daysLeft = !trip ? 0 : Math.round(((trip.status === "active" ? new Date(trip.date_to) : new Date(trip.date_from)).setHours(0, 0, 0, 0) - today) / DAY);
  const countdown = daysLeft >= 2 ? <><span className="text-4xl sm:text-6xl">{daysLeft}</span> <span className="text-sm font-bold">{m.daysToGo}</span></> : daysLeft === 1 ? m.tomorrow : m.todayLabel;
  const completed = rows.filter((r) => kind(r) === "completed");
  const spent = completed.reduce((sum, r) => sum + r.total_price, 0);
  const figures: [string, string][] = [[m.statBookings, String(rows.length)], [m.statCompleted, String(completed.length)], [m.statSpent, formatPrice(spent, lang)]];
  const photo = trip?.cars?.images?.[0];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-5">
          <Initial name={renter?.name} src={renter?.avatar_url} className="h-16 w-16 text-3xl sm:h-20 sm:w-20" />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-fg/50">{dict.nav.account}</p>
            <h1 className="font-display mt-1 text-balance text-3xl font-extrabold uppercase leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{renter?.name ?? user?.email}</h1>
            {identity?.status === "approved" ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-go/15 px-3 py-1 text-xs font-bold text-go"><CheckIcon className="h-3.5 w-3.5" /> {m.idApproved}</p>
            ) : identity?.status === "pending" ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-warn/15 px-3 py-1 text-xs font-bold text-warn"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warn" /> {m.idPendingShort}</p>
            ) : null}
          </div>
        </div>
        <Link href={`/${lang}#download`} className="on-volt rounded-full bg-volt px-6 py-3 font-bold text-white transition-colors hover:bg-volt-soft">{m.getApp}</Link>
      </div>

      {identity && (identity.status === "none" || identity.status === "rejected") ? <div className="mb-4"><IdentityCard /></div> : null}

      {/* The next trip, as a boarding pass over the car */}
      {trip ? (
        <Link href={`/${lang}/dashboard/bookings/${trip.id}`} className="on-volt group relative isolate flex min-h-[27rem] flex-col justify-between gap-10 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-volt-deep to-volt-mid p-6 shadow-2xl shadow-volt/20 sm:min-h-[32rem] sm:p-10">
          {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1536px) 1400px, 100vw" priority className="-z-10 object-cover transition-transform duration-1000 group-hover:scale-105" /> : null}
          <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-black/35" />
          <span className="text-xs font-bold uppercase tracking-wider text-white/80">{trip.status === "pending" ? m.nextPending : m.nextTitle}</span>
          <div>
            <h2 className="font-display text-balance text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">{trip.cars ? `${trip.cars.make} ${trip.cars.model}` : "—"}</h2>
            <p className="mt-3 text-lg text-white/80">{trip.cars?.agencies?.name}</p>
            <dl className="mt-8 grid grid-cols-3 divide-x divide-white/20 rounded-3xl bg-white/12 backdrop-blur-xl rtl:divide-x-reverse">
              {[[t.bookings.pickupDay, trip.date_from], [t.bookings.returnDay, trip.date_to]].map(([label, iso]) => (
                <div key={label} className="min-w-0 px-4 py-4 sm:px-6">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-white/70">{label}</dt>
                  <dd className="mt-1"><span className="font-display text-4xl font-extrabold leading-none sm:text-5xl">{new Date(iso).getDate()}</span> <span className="text-sm font-semibold capitalize text-white/80">{new Date(iso).toLocaleDateString(locale, { month: "short" })}</span></dd>
                </div>
              ))}
              <div className="min-w-0 bg-white px-4 py-4 text-ink sm:px-6 [border-radius:0_1.5rem_1.5rem_0] rtl:[border-radius:1.5rem_0_0_1.5rem]">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-ink/60">{t.status[trip.status as keyof typeof t.status]}</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold leading-tight sm:text-4xl">{countdown}</dd>
              </div>
            </dl>
          </div>
        </Link>
      ) : (
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-fg/10 bg-night p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt/15 text-volt-soft"><CarIcon className="h-6 w-6" /></span>
            <div>
              <h2 className="font-bold leading-tight">{m.noTripTitle}</h2>
              <p className="mt-1 text-sm text-fg/60">{m.noTripText}</p>
            </div>
          </div>
          <Link href={`/${lang}/cars`} className="self-start rounded-full border border-fg/15 px-5 py-2.5 text-sm font-bold transition-colors hover:bg-fg/10 sm:self-auto">{m.browseCars}</Link>
        </div>
      )}

      {/* The figures, big and bare */}
      <dl className="mt-10 flex flex-wrap gap-x-14 gap-y-6">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-bold uppercase tracking-wider text-fg/55">{label}</dt>
            <dd className="font-display mt-1.5 whitespace-nowrap text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="font-display mb-4 mt-10 text-2xl font-extrabold">{m.allBookings}</h2>
      {rows.length > 0 ? (
        <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4">
          {FILTERS.filter((f) => f === "all" || countOf(f) > 0).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${filter === f ? "bg-fg text-page" : "glass text-fg/75 hover:bg-fg/10"}`}>
              {f === "all" ? t.bookings.all : t.status[f]} <span className="ms-1 opacity-60">{countOf(f)}</span>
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
        // Everything still ahead first, as photo cards, then what is over, as quiet lines
        <div className="space-y-10">
          {ahead.length > 0 ? (
            <section>
              {filter === "all" ? <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-fg/55">{m.upcomingTitle}</h3> : null}
              <div className="grid gap-5 lg:grid-cols-2">
                {ahead.map((b) => {
                  const status = shownStatus(b.status, b.date_from, today);
                  return (
                    <TripCard
                      key={b.id}
                      href={`/${lang}/dashboard/bookings/${b.id}`}
                      photo={b.cars?.images?.[0]}
                      title={b.cars ? `${b.cars.make} ${b.cars.model} ${b.cars.year}` : "—"}
                      subtitle={b.cars?.agencies?.name ?? ""}
                      dates={{ from: b.date_from, to: b.date_to, days: b.total_days, dayLabel: t.common.day, daysLabel: t.common.days }}
                      price={b.total_price}
                      lang={lang}
                      status={status}
                      statusLabel={t.status[b.status as keyof typeof t.status]}
                      when={b.status === "confirmed" ? startsIn(b) : b.status === "active" ? m.ongoing : undefined}
                      note={b.status === "pending" ? m.waiting : undefined}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}
          {over.length > 0 ? (
            <section>
              {filter === "all" ? <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-fg/55">{m.pastTitle}</h3> : null}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {over.map((b) => {
                  const status = shownStatus(b.status, b.date_from, today);
                  return (
                    <TripTile
                      key={b.id}
                      href={`/${lang}/dashboard/bookings/${b.id}`}
                      photo={b.cars?.images?.[0]}
                      title={b.cars ? `${b.cars.make} ${b.cars.model}` : "—"}
                      from={b.date_from}
                      to={b.date_to}
                      price={b.total_price}
                      lang={lang}
                      status={status}
                      statusLabel={status === "expired" ? t.bookings.expired : t.status[b.status as keyof typeof t.status]}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
