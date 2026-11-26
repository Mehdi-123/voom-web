"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { BOOKING_SELECT, BookingRow } from "@/lib/portal-types";
import { useAuth } from "@/components/portal/AuthProvider";
import { useDash } from "@/components/portal/DashContext";
import { AlertIcon, ArrowIcon, CarIcon, CheckIcon, PlusIcon } from "@/components/Icons";
import AdminOverview from "@/components/portal/AdminOverview";
import CustomerHome from "@/components/portal/CustomerHome";
import { CARD_HOVER, Initial, Loading, StatusBadge, longDate, shortDate } from "@/components/portal/dash-ui";
import { DateRange } from "@/components/portal/BookingCards";
import { ErrorNote, GhostButton, PrimaryButton } from "@/components/portal/ui";
import { expireOverdue, isOverdue } from "@/lib/booking-state";
import ReviewNotice from "@/components/portal/ReviewNotice";

export default function DashboardHome() {
  const { role } = useAuth();
  return role === "admin" ? <AdminOverview /> : role === "customer" ? <CustomerHome /> : <AgencyOverview />;
}

function AgencyOverview() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const o = t.overview;
  const [bookings, setBookings] = useState<BookingRow[] | null>(null);
  const [fleet, setFleet] = useState<{ total: number; visible: number; photos: string[] } | null>(null);
  const [today] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const [busy, setBusy] = useState<string | null>(null);
  const [declining, setDeclining] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!agency) return;
    await expireOverdue();
    const { data } = await sb.from("bookings").select(BOOKING_SELECT).eq("agency_id", agency.id).order("created_at", { ascending: false });
    setBookings((data ?? []) as unknown as BookingRow[]);
  }, [agency]);

  /** Accepts or declines a request from the overview, without opening it. */
  async function answer(b: BookingRow, accept: boolean) {
    setBusy(b.id);
    setAnswerError(null);
    const { error } = accept
      ? await sb.rpc("set_booking_status", { p_booking_id: b.id, p_new_status: "confirmed" })
      : await sb.rpc("cancel_booking", { p_booking_id: b.id, p_reason: "agency_declined" });
    setBusy(null);
    setDeclining(null);
    if (error) { setAnswerError(`${t.bookings.actionFailed} ${error.message}`); return; }
    await load();
  }

  useEffect(() => {
    if (!agency) return;
    // fetch on mount: the state is set after the request resolves
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    sb.from("cars").select("id, is_available, images").eq("agency_id", agency.id)
      .then(({ data }) => setFleet({ total: data?.length ?? 0, visible: data?.filter((c) => c.is_available).length ?? 0, photos: (data ?? []).flatMap((c) => (c.images?.[0] ? [c.images[0] as string] : [])).slice(0, 4) }));
  }, [agency, load]);

  // Escape closes the dialog
  useEffect(() => {
    if (!declining) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDeclining(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [declining]);

  if (!agency || !bookings) return <Loading />;

  const now = new Date(today);
  const declined = bookings.find((b) => b.id === declining) ?? null;
  // A request past its pickup day can no longer be answered
  const pending = bookings.filter((b) => b.status === "pending" && !isOverdue(b.status, b.date_from, today));
  const completed = bookings.filter((b) => b.status === "completed");
  const month = completed
    .filter((b) => { const d = new Date(b.created_at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
    .reduce((sum, b) => sum + b.total_price, 0);
  const total = completed.reduce((sum, b) => sum + b.total_price, 0);
  const key = (d: Date) => d.getFullYear() * 12 + d.getMonth();
  const monthSum = (k: number) => completed.filter((b) => key(new Date(b.created_at)) === k).reduce((sum, b) => sum + b.total_price, 0);
  const months = Array.from({ length: 6 }, (_, i) => {
    const k = key(now) - (5 - i);
    return { k, value: monthSum(k), label: new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-MA", { month: "short" }) };
  });
  const peak = Math.max(...months.map((m) => m.value), 1);
  const diff = months[5].value - months[4].value;

  // Next handovers: confirmed bookings still to be picked up, and rentals in progress still to come back
  const upcoming = [
    ...bookings.filter((b) => b.status === "confirmed" && new Date(b.date_from).getTime() >= today).map((b) => ({ b, kind: "pickup" as const, at: b.date_from })),
    ...bookings.filter((b) => b.status === "active").map((b) => ({ b, kind: "return" as const, at: b.date_to })),
  ].sort((x, y) => new Date(x.at).getTime() - new Date(y.at).getTime()).slice(0, 6);
  // One heading per day, with what happens that day under it
  const dayLabel = (at: string) => {
    const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - today) / 86_400_000);
    return days <= 0 ? o.today : days === 1 ? o.tomorrow : longDate(at, lang);
  };
  const timeline = upcoming.reduce<{ label: string; items: typeof upcoming }[]>((days, item) => {
    const label = dayLabel(item.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.items.push(item); else days.push({ label, items: [item] });
    return days;
  }, []);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-5">
          <span className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-fg/5 sm:h-20 sm:w-20">
            {agency.logo_url ? <Image src={agency.logo_url} alt="" fill sizes="80px" className="object-cover" /> : <Initial name={agency.name} className="h-full w-full !rounded-2xl text-3xl" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-fg/50">{o.eyebrow}</p>
            <h1 className="font-display mt-1 text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{agency.name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg/60">
              <span>{agency.city}</span>
              <StatusBadge status={agency.approval_status} label={t.status[agency.approval_status]} />
            </p>
          </div>
        </div>
        <Link href={`/${lang}/dashboard/fleet/new`} className="inline-flex items-center gap-2 on-volt rounded-full bg-volt px-6 py-3 font-bold text-white shadow-lg shadow-volt/30 transition-colors hover:bg-volt-soft"><PlusIcon className="h-5 w-5" /> {o.addCar}</Link>
      </div>

      {agency.approval_status === "pending" ? <ReviewNotice title={o.reviewTitle} text={o.reviewBanner} steps={o.reviewSteps} /> : null}

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-12">
          {/* What needs an answer: one list, one line per request */}
          <section>
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="font-display flex items-center gap-3 text-2xl font-extrabold">
                {o.needsAnswer}
                {pending.length > 0 ? <span className="rounded-full bg-warn px-2.5 py-0.5 text-sm font-bold text-white">{pending.length}</span> : null}
              </h2>
              <Link href={`/${lang}/dashboard/bookings`} className="text-sm font-semibold text-volt-soft hover:underline">{t.common.seeAll}</Link>
            </div>
            {answerError ? <div className="mb-4"><ErrorNote>{answerError}</ErrorNote></div> : null}
            {pending.length === 0 ? (
              <div className="flex items-center gap-4 rounded-3xl border border-fg/10 bg-night p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-go/15 text-go"><CheckIcon className="h-5 w-5" /></span>
                <p className="font-semibold text-fg/70">{o.none}</p>
              </div>
            ) : (
              <ul className="divide-y divide-fg/10 overflow-hidden rounded-3xl border border-warn/40 bg-night">
                {pending.slice(0, 5).map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:p-5">
                    <Initial name={b.customer?.name} src={b.customer?.avatar_url} className="h-12 w-12 text-lg" />
                    <Link href={`/${lang}/dashboard/bookings/${b.id}`} className="min-w-[12rem] flex-1 hover:text-volt-soft">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-bold">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                        <span className="font-display shrink-0 text-lg font-extrabold">{formatPrice(b.total_price, lang)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-fg/55">{b.car ? `${b.car.make} ${b.car.model}` : ""}</span>
                      <span className="mt-1.5 block"><DateRange from={b.date_from} to={b.date_to} days={b.total_days} lang={lang} dayLabel={t.common.day} daysLabel={t.common.days} /></span>
                    </Link>
                    <div className="flex w-full gap-2 sm:w-auto">
                      <PrimaryButton type="button" loading={busy === b.id} onClick={() => answer(b, true)} className="!h-10 !flex-1 !px-6 !text-sm sm:!w-auto">{t.bookings.accept}</PrimaryButton>
                      <PrimaryButton type="button" danger onClick={() => setDeclining(b.id)} className="!h-10 !flex-1 !px-5 !text-sm sm:!w-auto sm:!flex-none">{t.bookings.decline}</PrimaryButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* The days ahead, as a timeline */}
          <section>
            <h2 className="font-display mb-5 text-2xl font-extrabold">{o.upcomingTitle}</h2>
            {timeline.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-fg/15 p-8 text-center text-sm text-fg/55">{o.noUpcoming}</p>
            ) : (
              <ol className="ms-2 border-s border-fg/15">
                {timeline.map((day) => (
                  <li key={day.label} className="relative pb-7 ps-7 last:pb-0">
                    <span aria-hidden className="absolute -start-[6px] top-1 h-3 w-3 rounded-full bg-volt ring-4 ring-page" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-fg/60">{day.label}</h3>
                    <ul className="mt-3 space-y-2">
                      {day.items.map(({ b, kind }) => (
                        <li key={`${b.id}-${kind}`}>
                          <Link href={`/${lang}/dashboard/bookings/${b.id}`} className={`flex items-center gap-4 rounded-2xl border border-fg/10 bg-night px-4 py-3 ${CARD_HOVER}`}>
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${kind === "pickup" ? "bg-go/15 text-go" : "bg-warn/15 text-warn"}`}>
                              <ArrowIcon className={`h-4 w-4 ${kind === "pickup" ? "-rotate-45" : "rotate-[135deg]"} rtl:scale-x-[-1]`} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                              <span className="block truncate text-sm text-fg/55">{b.car ? `${b.car.make} ${b.car.model}` : ""}</span>
                            </span>
                            <span className={`shrink-0 text-xs font-bold ${kind === "pickup" ? "text-go" : "text-warn"}`}>{kind === "pickup" ? o.pickupLabel : o.returnLabel}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* The money and the fleet: the one coloured block of the page, and a quiet card under it */}
        <aside className="space-y-6">
          <section className="on-volt overflow-hidden rounded-[2rem] bg-gradient-to-br from-volt-deep to-volt-mid p-6 shadow-xl shadow-volt/15 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-white/70">{o.month}</p>
              <Link href={`/${lang}/dashboard/earnings`} className="text-xs font-bold text-white/80 hover:text-white">{t.common.seeAll} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link>
            </div>
            <p className="font-display mt-2 whitespace-nowrap text-[clamp(2rem,3.4vw,2.75rem)] font-extrabold leading-none tracking-tight">{formatPrice(month, lang)}</p>
            {diff === 0 ? null : <p className="mt-2 text-xs font-bold text-white/80">{fill(t.earnings.vs, { diff: `${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff), lang)}` })}</p>}

            <div className="mt-6 flex h-28 items-end gap-2.5" aria-hidden>
              {months.map((m, i) => (
                <div key={m.k} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={formatPrice(m.value, lang)}>
                  <span className={`w-full rounded-t-md ${i === 5 ? "bg-white" : "bg-white/30"}`} style={{ height: `${Math.max(m.value > 0 ? 8 : 3, (m.value / peak) * 100)}%` }} />
                  <span className="text-[10px] font-semibold capitalize text-white/70">{m.label}</span>
                </div>
              ))}
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/20 pt-5">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-white/70">{o.active}</dt>
                <dd className="font-display mt-1 text-2xl font-extrabold leading-none">{bookings.filter((b) => b.status === "active").length}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-white/70">{o.total}</dt>
                <dd className="font-display mt-1 whitespace-nowrap text-2xl font-extrabold leading-none">{formatPrice(total, lang)}</dd>
              </div>
            </dl>
          </section>

          <Link href={`/${lang}/dashboard/fleet`} className={`group block rounded-3xl border border-fg/10 bg-night p-5 ${CARD_HOVER}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">{t.nav.fleet}</h2>
              <span aria-hidden className="text-fg/40 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5">→</span>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <span className="flex ps-3">
                {fleet?.photos.length ? fleet.photos.map((src) => (
                  <span key={src} className="relative -ms-3 h-12 w-12 overflow-hidden rounded-full bg-fg/10 ring-2 ring-night">
                    <Image src={src} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                )) : (
                  <span className="-ms-3 flex h-12 w-12 items-center justify-center rounded-full bg-volt/15 text-volt-soft ring-2 ring-night"><CarIcon className="h-5 w-5" /></span>
                )}
              </span>
              <span className="text-sm text-fg/60">{fleet ? `${fill(o.fleetCount, { n: fleet.total })} · ${fill(o.carsVisible, { n: fleet.visible })}` : "…"}</span>
            </div>
          </Link>
        </aside>
      </div>
      {declined ? (
        <div role="dialog" aria-modal="true" aria-labelledby="decline-title" className="scrim menu-in fixed inset-0 z-[60] flex items-center justify-center px-5" onClick={() => setDeclining(null)}>
          <div className="w-full max-w-sm rounded-[2rem] border border-fg/10 bg-night p-8 text-center text-fg shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger"><AlertIcon className="h-7 w-7" /></span>
            <h2 id="decline-title" className="font-display mt-5 text-2xl font-extrabold">{t.bookings.confirmDecline}</h2>
            <p className="mt-2 font-semibold text-fg/70">{declined.customer?.name ?? t.bookings.unknownCustomer}</p>
            <p className="text-sm text-fg/55">{declined.car ? `${declined.car.make} ${declined.car.model}` : ""} · {shortDate(declined.date_from, lang)} → {shortDate(declined.date_to, lang)}</p>
            <div className="mt-7 flex flex-col gap-3">
              <PrimaryButton type="button" danger loading={busy === declined.id} onClick={() => answer(declined, false)}>{t.bookings.decline}</PrimaryButton>
              <GhostButton type="button" onClick={() => setDeclining(null)} className="w-full">{t.common.cancel}</GhostButton>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
