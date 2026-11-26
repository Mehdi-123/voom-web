"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase-browser";
import { BOOKING_SELECT, BookingRow, BookingStatus } from "@/lib/portal-types";
import { useAuth } from "@/components/portal/AuthProvider";
import { useDash } from "@/components/portal/DashContext";
import { Empty, Loading, PageHeader } from "@/components/portal/dash-ui";
import { BookingCard } from "@/components/portal/BookingCards";
import { expireOverdue, isOverdue, shownStatus, startOfToday, todayRole } from "@/lib/booking-state";
import { fill } from "@/lib/i18n";

const FILTERS: ("all" | BookingStatus)[] = ["all", "pending", "confirmed", "active", "completed", "cancelled", "no_show"];

export default function BookingsList() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const [bookings, setBookings] = useState<BookingRow[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const [today] = useState(startOfToday);

  useEffect(() => {
    if (!agency) return;
    expireOverdue()
      .then(() => sb.from("bookings").select(BOOKING_SELECT).eq("agency_id", agency.id).order("created_at", { ascending: false }))
      .then(({ data }) => setBookings((data ?? []) as unknown as BookingRow[]));
  }, [agency]);

  if (!bookings) return <Loading />;
  // A request past its pickup day is shown as expired, and counted with the cancelled ones (that is what it becomes)
  const kind = (b: BookingRow): BookingStatus => (isOverdue(b.status, b.date_from, today) ? "cancelled" : b.status);
  const needle = query.trim().toLowerCase();
  const role = (b: BookingRow) => todayRole(b.status, b.date_from, b.date_to, today);
  const matches = (b: BookingRow, f: (typeof FILTERS)[number]) => f === "all" || kind(b) === f;
  const shown = bookings
    .filter((b) => matches(b, filter))
    .filter((b) => !needle || `${b.customer?.name ?? ""} ${b.car?.make ?? ""} ${b.car?.model ?? ""}`.toLowerCase().includes(needle));
  // Within today: requests to answer, pickups, returns, then rentals still going
  const order = { request: 0, pickup: 1, return: 2, ongoing: 3 } as const;
  const countOf = (f: (typeof FILTERS)[number]) => bookings.filter((b) => matches(b, f)).length;
  const todayNote = { request: t.bookings.requestToday, pickup: t.bookings.pickupToday, return: t.bookings.returnToday, ongoing: t.bookings.ongoingToday };

  const card = (b: BookingRow) => {
    const status = shownStatus(b.status, b.date_from, today);
    return (
      <BookingCard
        key={b.id}
        href={`/${lang}/dashboard/bookings/${b.id}`}
        photo={b.car?.images?.[0]}
        title={b.customer?.name ?? t.bookings.unknownCustomer}
        subtitle={b.car ? `${b.car.make} ${b.car.model} ${b.car.year}` : ""}
        dates={{ from: b.date_from, to: b.date_to, days: b.total_days, dayLabel: t.common.day, daysLabel: t.common.days }}
        price={b.total_price}
        lang={lang}
        status={status}
        statusLabel={status === "expired" ? t.bookings.expired : t.status[b.status]}
        attention={status === "pending"}
        note={role(b) && role(b) !== "ongoing" ? todayNote[role(b)!] : status === "pending" ? t.bookings.sayPending : undefined}
        noteTone={role(b) && role(b) !== "request" ? "go" : "warn"}
        muted={status === "completed" || status === "cancelled" || status === "expired" || status === "no_show"}
      />
    );
  };
  const sorted = (list: BookingRow[]) => [...list].sort((x, y) => order[role(x) ?? "ongoing"] - order[role(y) ?? "ongoing"]);
  const todays = sorted(shown.filter((b) => role(b) !== null));
  const groups: { title?: string; list: BookingRow[] }[] = todays.length > 0
    ? [{ title: t.overview.today, list: todays }, { title: t.bookings.others, list: shown.filter((b) => !todays.includes(b)) }].filter((g) => g.list.length > 0)
    : [{ list: shown }];

  return (
    <>
      <PageHeader title={t.bookings.title} subtitle={fill(t.bookings.count, { n: bookings.length })} />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.bookings.search} aria-label={t.bookings.search} className="mb-4 h-12 w-full rounded-2xl border border-fg/15 bg-fg/5 px-5 text-base outline-none placeholder:text-fg/40 focus:border-volt sm:max-w-md" />
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4">
        {FILTERS.map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${filter === f ? "bg-fg text-page" : "glass text-fg/75 hover:bg-fg/10"}`}>
            {f === "all" ? t.bookings.all : t.status[f]} <span className="ms-1 opacity-60">{countOf(f)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Empty>{bookings.length === 0 ? t.bookings.empty : t.bookings.noMatch}</Empty>
      ) : (
        // Whatever the status chosen, what happens today comes first, under its own heading
        groups.map((g) => (
          <section key={g.title ?? "all"} className="mb-8">
            {g.title ? <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fg/55">{g.title}<span className="rounded-full bg-fg/10 px-2 py-0.5 text-[11px] text-fg/70">{g.list.length}</span></h2> : null}
            <div className="space-y-3">{g.list.map((b) => card(b))}</div>
          </section>
        ))
      )}
    </>
  );
}
