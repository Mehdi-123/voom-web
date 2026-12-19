"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { netOf } from "@/lib/commission";
import { BOOKING_SELECT, BookingRow } from "@/lib/portal-types";
import { useAuth } from "@/components/portal/AuthProvider";
import { useDash } from "@/components/portal/DashContext";
import { AlertIcon, CarIcon, CheckIcon, ChevronDownIcon, PlusIcon } from "@/components/Icons";
import AdminOverview from "@/components/portal/AdminOverview";
import CustomerHome from "@/components/portal/CustomerHome";
import { CARD_HOVER, Initial, Loading, StandingChip, dateLocale, shortDate, timeAgo } from "@/components/portal/dash-ui";
import { ErrorNote, GhostButton, PrimaryButton, Spinner } from "@/components/portal/ui";
import { LANES, isDone, laneLabels } from "@/components/portal/BookingsAgenda";
import { dayRole, dayStart, expireOverdue, isOverdue } from "@/lib/booking-state";
import ReviewNotice from "@/components/portal/ReviewNotice";
import { localizedCityName } from "@/lib/cities";

const REQUESTS_OPEN = "voom-requests-open";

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
  const [stamp] = useState(() => Date.now());
  // Whether the requests are unfolded: remembered between visits
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(REQUESTS_OPEN) !== "closed"; } catch { return true; } });
  const toggle = () => {
    setOpen(!open);
    try { localStorage.setItem(REQUESTS_OPEN, open ? "closed" : "open"); } catch { /* the choice is just not remembered */ }
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [declining, setDeclining] = useState<string | null>(null);
  const [accepting, setAccepting] = useState<string | null>(null);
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
    setAccepting(null);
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
    if (!declining && !accepting) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setDeclining(null); setAccepting(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [declining, accepting]);

  if (!agency || !bookings) return <Loading />;

  const now = new Date(today);
  const declined = bookings.find((b) => b.id === declining) ?? null;
  const accepted = bookings.find((b) => b.id === accepting) ?? null;
  // A request past its pickup day can no longer be answered
  // Oldest first, so the one that waited longest is answered first
  const pending = bookings.filter((b) => b.status === "pending" && !isOverdue(b.status, b.date_from, today)).sort((x, y) => new Date(x.created_at).getTime() - new Date(y.created_at).getTime());
  // Who is asking, in a sentence: the first few first names, then how many more
  const firstNames = pending.slice(0, 3).map((b) => (b.customer?.name ?? t.bookings.unknownCustomer).split(" ")[0]);
  const names = new Intl.ListFormat(dateLocale(lang), { style: "long", type: "conjunction" }).format(pending.length > 3 ? [...firstNames, fill(o.more, { n: pending.length - 3 })] : firstNames);
  const completed = bookings.filter((b) => b.status === "completed");
  const month = completed
    .filter((b) => { const d = new Date(b.created_at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
    .reduce((sum, b) => sum + netOf(b), 0);
  const key = (d: Date) => d.getFullYear() * 12 + d.getMonth();
  const monthSum = (k: number) => completed.filter((b) => key(new Date(b.created_at)) === k).reduce((sum, b) => sum + netOf(b), 0);
  const diff = month - monthSum(key(now) - 1);
  // The last six months, oldest first
  const monthly = Array.from({ length: 6 }, (_, i) => monthSum(key(now) - (5 - i)));
  const monthlyMax = Math.max(...monthly, 1);

  // Today at a glance: what waits for an answer, what still goes out, what still comes back, and the cars away right now
  const todays = bookings.flatMap((b) => { const role = dayRole(b.status, b.date_from, b.date_to, today, today); return role ? [{ b, role }] : []; });
  const left = (role: "pickup" | "return") => todays.filter((i) => i.role === role && !isDone(role, i.b.status)).length;
  const labels = laneLabels(t.bookings);
  // One line of context under each number
  const total = (role: "pickup" | "return") => todays.filter((i) => i.role === role).length;
  const progress = (role: "pickup" | "return", none: string, all: string, partly: string, waiting: string) => {
    const n = total(role), remaining = left(role);
    return n === 0 ? none : remaining === n ? waiting : remaining === 0 ? all : fill(partly, { n: n - remaining });
  };
  const nextBack = bookings.filter((b) => b.status === "active" && dayStart(b.date_to) >= today).sort((x, y) => dayStart(x.date_to) - dayStart(y.date_to))[0];
  const activeNow = bookings.filter((b) => b.status === "active").length;
  const tiles = [
    { label: labels.request, status: "pending", value: pending.length, dot: "bg-warn", note: pending.length === 0 ? o.nothingWaiting : fill(o.oldestSent, { when: timeAgo(pending[0].created_at, lang, stamp) }) },
    { label: labels.pickup, status: "confirmed", value: left("pickup"), dot: "bg-go", note: progress("pickup", o.noneToday, o.allHanded, o.handedOver, o.stillToHand) },
    { label: labels.return, status: "active", value: left("return"), dot: "bg-info", note: progress("return", o.noneToday, o.allBack, o.backAlready, o.stillOut) },
    { label: o.active, status: "active", value: activeNow, dot: "bg-white/60", note: nextBack ? fill(o.nextReturn, { date: shortDate(nextBack.date_to, lang) }) : o.noneOut },
  ];
  // The quiet card: what came in this week, what is booked ahead, and when the last request arrived
  const received = bookings.filter((b) => new Date(b.created_at).getTime() >= today - 6 * 86_400_000).length;
  const aheadConfirmed = bookings.filter((b) => b.status === "confirmed" && dayStart(b.date_to) >= today).length;
  const newest = bookings.reduce<string | null>((last, b) => (!last || b.created_at > last ? b.created_at : last), null);
  const calm: [string, string][] = [[String(received), o.statWeek], [String(aheadConfirmed), o.statConfirmed], [newest ? timeAgo(newest, lang, stamp) : o.statNever, o.statLast]];
  // How much of today's handing over and taking back is already done
  const handoversTotal = total("pickup") + total("return");
  const handoversDone = todays.filter((i) => (i.role === "pickup" || i.role === "return") && isDone(i.role, i.b.status)).length;
  const hour = new Date(stamp).getHours();
  const greeting = hour < 12 ? o.greetMorning : hour < 18 ? o.greetAfternoon : o.greetEvening;
  // The cars that leave and come back today, pickups first
  const handovers = ["pickup", "return"].flatMap((role) => todays.filter((i) => i.role === role));
  // What comes next after today: cars still to be picked up, and rentals still to come back, soonest first
  const next = [
    ...bookings.filter((b) => b.status === "confirmed" && dayStart(b.date_from) > today).map((b) => ({ b, role: "pickup" as const, at: b.date_from })),
    ...bookings.filter((b) => b.status === "active" && dayStart(b.date_to) > today).map((b) => ({ b, role: "return" as const, at: b.date_to })),
  ].sort((x, y) => dayStart(x.at) - dayStart(y.at)).slice(0, 6);

  return (
    <>
      {/* Who this is, and the way to add a car */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-fg/5 sm:h-16 sm:w-16">
            {agency.logo_url ? <Image src={agency.logo_url} alt="" fill sizes="64px" className="object-cover" /> : <Initial name={agency.name} className="h-full w-full !rounded-2xl text-3xl" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-fg/50">{o.eyebrow}</p>
            <h1 className="font-display mt-0.5 text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{agency.name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg/60">
              <span>{localizedCityName(agency.city, lang)}</span>
              <StandingChip tone={agency.approval_status === "approved" ? "go" : agency.approval_status === "pending" ? "warn" : "danger"} label={agency.approval_status === "approved" ? o.verifiedAgency : agency.approval_status === "pending" ? o.inReview : t.status[agency.approval_status]} />
            </p>
          </div>
        </div>
        <Link href={`/${lang}/dashboard/fleet/new`} className="inline-flex items-center gap-2 on-volt rounded-full bg-volt px-6 py-3 font-bold text-white transition-colors hover:bg-volt-soft"><PlusIcon className="h-5 w-5" /> {o.addCar}</Link>
      </header>

      {/* The day in four big numbers */}
      <section className="hero-night on-volt relative isolate mb-8 overflow-hidden rounded-[2rem] p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-1">
          <div>
            <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{greeting}</h2>
            <p className="mt-0.5 text-sm text-white/75">{new Date(today).toLocaleDateString(dateLocale(lang), { weekday: "long", day: "numeric", month: "long" })} · {handoversTotal === 0 ? o.handoversNone : fill(o.handoversCount, { n: handoversTotal })}</p>
          </div>
          {handoversTotal > 0 ? (
            <div className="w-full max-w-xs min-w-[14rem] sm:w-auto sm:flex-1">
              <p className="mb-2 flex justify-between gap-3 text-sm font-bold"><span>{o.handoversLabel}</span><span>{fill(o.handoversDone, { done: handoversDone, total: handoversTotal })}</span></p>
              <div role="progressbar" aria-label={o.handoversLabel} aria-valuemin={0} aria-valuemax={handoversTotal} aria-valuenow={handoversDone} className="h-2.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${(handoversDone / handoversTotal) * 100}%` }} /></div>
            </div>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((tile) => (
            <Link key={tile.label} href={`/${lang}/dashboard/bookings?status=${tile.status}`} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 transition-colors hover:bg-white/[0.1]">
              <p className="flex items-center gap-2 text-sm font-semibold text-white/80"><span aria-hidden className={`h-2 w-2 rounded-full ${tile.dot}`} />{tile.label}</p>
              <p className={`font-display mt-2 text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl ${tile.value === 0 ? "opacity-40" : ""}`}>{tile.value}</p>
              <p className="mt-1.5 text-xs text-white/70">{tile.note}</p>
            </Link>
          ))}
        </div>
      </section>

      {agency.approval_status === "pending" ? <ReviewNotice title={o.reviewTitle} text={o.reviewBanner} steps={o.reviewSteps} /> : null}

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          {/* Requests waiting: a slim bar with who is asking, and the requests unfold under it */}
          {pending.length === 0 ? (
            <section className="space-y-5 rounded-3xl border border-fg/10 bg-night p-5 sm:p-6">
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-go/15 text-go"><CheckIcon className="h-4 w-4" /></span>
                <div>
                  <p className="font-display text-xl font-extrabold leading-tight">{o.noneTitle}</p>
                  <p className="text-sm text-fg/60">{o.noneHint}</p>
                </div>
              </div>
              <dl className="grid gap-2.5 sm:grid-cols-3">
                {calm.map(([value, label]) => (
                  <div key={label} className="min-w-0 rounded-2xl bg-fg/[0.05] px-4 py-3">
                    <dd className="font-display truncate text-2xl font-extrabold leading-none tabular-nums first-letter:uppercase">{value}</dd>
                    <dt className="mt-1.5 text-xs text-fg/60">{label}</dt>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <section className="rounded-3xl border border-fg/10 bg-night">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
                <span aria-hidden className="flex shrink-0 ps-2.5">
                  {pending.slice(0, 4).map((b) => <Initial key={b.id} name={b.customer?.name} src={b.customer?.avatar_url} className="-ms-2.5 h-10 w-10 text-sm ring-2 ring-night" />)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-extrabold leading-tight">{pending.length === 1 ? o.waitingOne : fill(o.waitingCount, { n: pending.length })}</h2>
                  <p className="truncate text-sm text-fg/60">{names}</p>
                </div>
                <button type="button" onClick={toggle} aria-expanded={open} aria-label={open ? o.hide : o.review} title={open ? o.hide : o.review} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fg/[0.08] text-fg/70 transition-colors hover:bg-fg/15 hover:text-fg"><ChevronDownIcon className={`h-4 w-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} /></button>
              </div>
              {answerError ? <div className="px-4 pb-3 sm:px-5"><ErrorNote>{answerError}</ErrorNote></div> : null}
              {/* The requests slide open and shut; shut, they leave the tab order too */}
              <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className={`min-h-0 overflow-hidden transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-100 delay-100" : "opacity-0"}`} inert={!open}>
                  <div className="border-t border-fg/10 px-3 pb-3 pt-1.5 sm:px-4">
                    <ul className="max-h-[29rem] overflow-y-auto">
                      {pending.slice(0, 6).map((b) => (
                        <li key={b.id} className="relative flex flex-wrap items-center gap-x-3 gap-y-3 py-3 not-last:after:absolute not-last:after:bottom-0 not-last:after:end-0 not-last:after:start-[4.75rem] not-last:after:h-px not-last:after:bg-fg/[0.08] not-last:after:content-['']">
                          <Link href={`/${lang}/dashboard/bookings/${b.id}`} className="flex min-w-0 flex-1 basis-60 items-center gap-3 hover:text-volt-soft">
                            <span className="relative flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fg/10 text-fg/30">
                              {b.car?.images?.[0] ? <Image src={b.car.images[0]} alt="" fill sizes="64px" className="object-cover" /> : <CarIcon className="h-5 w-5" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-bold">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                              <span className="block truncate text-sm text-fg/55">{[b.car ? `${b.car.make} ${b.car.model}` : "", `${shortDate(b.date_from, lang)} → ${shortDate(b.date_to, lang)}`, formatPrice(b.total_price, lang)].filter(Boolean).join(" · ")}</span>
                              <span className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-warn"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warn" />{fill(o.sentAgo, { when: timeAgo(b.created_at, lang, stamp) })}</span>
                            </span>
                          </Link>
                          <div className="flex shrink-0 gap-2 max-sm:w-full">
                            <button type="button" onClick={() => setAccepting(b.id)} disabled={busy === b.id} aria-label={`${t.bookings.accept}: ${b.customer?.name ?? ""}`} className="on-volt flex h-9 items-center justify-center gap-1.5 rounded-full bg-volt px-4 text-sm font-bold text-white transition-colors hover:bg-volt-soft disabled:opacity-50 max-sm:flex-1">{busy === b.id ? <Spinner className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}{t.bookings.accept}</button>
                            <button type="button" onClick={() => setDeclining(b.id)} disabled={busy === b.id} aria-label={`${t.bookings.decline}: ${b.customer?.name ?? ""}`} className="on-volt flex h-9 items-center justify-center rounded-full bg-[#e5482a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#f0563a] disabled:opacity-50 max-sm:flex-1">{t.bookings.decline}</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {pending.length > 6 ? <Link href={`/${lang}/dashboard/bookings`} className="mt-1 block py-2 text-center text-sm font-semibold text-volt-soft hover:underline">{t.common.seeAll}</Link> : null}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Who comes and who goes today, as the cars themselves */}
          {handovers.length > 0 ? (
            <section>
              <h2 className="font-display mb-4 text-2xl font-extrabold">{o.today}</h2>
              <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                {handovers.map(({ b, role }) => {
                  const lane = LANES.find((l) => l.role === role)!;
                  const finished = isDone(role, b.status);
                  return (
                    <li key={b.id}>
                      <Link href={`/${lang}/dashboard/bookings/${b.id}`} className={`group relative isolate flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-volt-deep to-volt-mid p-4 text-white ${finished ? "opacity-60" : ""}`}>
                        {b.car?.images?.[0] ? <Image src={b.car.images[0]} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 640px) 35vw, 100vw" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105" /> : null}
                        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/15 to-black/10" />
                        <span className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-ink"><span aria-hidden className={`h-2 w-2 rounded-full ${lane.dot}`} />{role === "pickup" ? o.pickupLabel : o.returnLabel}</span>
                          {finished ? <span className="flex h-7 w-7 items-center justify-center rounded-full bg-go text-white"><CheckIcon className="h-4 w-4" /></span> : null}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-display text-lg font-extrabold leading-tight">{b.car ? `${b.car.make} ${b.car.model}` : "—"}</span>
                          <span className="block truncate text-sm text-white/80">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        {/* The money and the fleet */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          {/* The month: the amount, the last six months as bars, this one in purple */}
          <Link href={`/${lang}/dashboard/earnings`} className={`group block rounded-3xl border border-fg/10 bg-night p-5 ${CARD_HOVER}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{o.month}</h2>
              <span aria-hidden className="text-fg/40 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5">→</span>
            </div>
            <p className="font-display mt-3 whitespace-nowrap text-3xl font-extrabold leading-none tracking-tight">{formatPrice(month, lang)}</p>
            <p className="mt-1 text-xs text-fg/50">{t.earnings.afterCommission}</p>
            {diff === 0 ? null : <p className={`mt-2.5 text-sm font-semibold ${diff > 0 ? "text-go" : "text-danger"}`}>{diff > 0 ? "↑" : "↓"} {fill(t.earnings.vs, { diff: `${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff), lang)}` })}</p>}
            <div aria-hidden className="mt-5 flex h-14 items-end gap-1.5">
              {monthly.map((v, i) => <span key={i} className={`flex-1 rounded-md ${i === monthly.length - 1 ? "bg-volt" : "bg-fg/10"}`} style={{ height: `${Math.max(8, (v / monthlyMax) * 100)}%` }} />)}
            </div>
          </Link>


          {/* What comes next, soonest first, under the month */}
          <section className="rounded-3xl border border-fg/10 bg-night p-5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold">{o.upcomingTitle}</h2>
              <Link href={`/${lang}/dashboard/bookings`} className="shrink-0 whitespace-nowrap text-sm font-semibold text-volt-soft hover:underline">{t.common.seeAll}</Link>
            </div>
            {next.length === 0 ? (
              <p className="py-4 text-center text-sm text-fg/55">{o.noUpcoming}</p>
            ) : (
              <ul>
                {next.slice(0, 5).map(({ b, role, at }, i) => {
                  const lane = LANES.find((l) => l.role === role)!;
                  const newDay = i === 0 || dayStart(next[i - 1].at) !== dayStart(at);
                  const date = new Date(at);
                  return (
                    <li key={`${b.id}-${role}`}>
                      <Link href={`/${lang}/dashboard/bookings/${b.id}`} className={`flex items-center gap-3.5 py-2 transition-colors hover:text-volt-soft ${newDay && i > 0 ? "mt-1.5 border-t border-fg/10 pt-3.5" : ""}`}>
                        <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl ${newDay ? "bg-fg/[0.06]" : "invisible"}`}>
                          <span className="text-[10px] font-bold uppercase leading-none tracking-wider text-fg/55">{date.toLocaleDateString(dateLocale(lang), { weekday: "short" })}</span>
                          <span className="font-display mt-0.5 text-xl font-extrabold leading-none tabular-nums">{date.getDate()}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{b.customer?.name ?? t.bookings.unknownCustomer}</span>
                          <span className="block truncate text-sm text-fg/55">{b.car ? `${b.car.make} ${b.car.model}` : ""}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${lane.chip} ${lane.tone}`}>{role === "pickup" ? o.pickupLabel : o.returnLabel}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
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
      {accepted ? (
        <div role="dialog" aria-modal="true" aria-labelledby="accept-title" className="scrim menu-in fixed inset-0 z-[60] flex items-center justify-center px-5" onClick={() => setAccepting(null)}>
          <div className="w-full max-w-sm rounded-[2rem] border border-fg/10 bg-night p-8 text-center text-fg shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-go/15 text-go"><CheckIcon className="h-7 w-7" /></span>
            <h2 id="accept-title" className="font-display mt-5 text-2xl font-extrabold">{t.bookings.confirmAccept}</h2>
            <p className="mt-2 font-semibold text-fg/70">{accepted.customer?.name ?? t.bookings.unknownCustomer}</p>
            <p className="text-sm text-fg/55">{accepted.car ? `${accepted.car.make} ${accepted.car.model}` : ""} · {shortDate(accepted.date_from, lang)} → {shortDate(accepted.date_to, lang)}</p>
            <div className="mt-7 flex flex-col gap-3">
              <PrimaryButton type="button" loading={busy === accepted.id} onClick={() => answer(accepted, true)}>{t.bookings.accept}</PrimaryButton>
              <GhostButton type="button" onClick={() => setAccepting(null)} className="w-full">{t.common.cancel}</GhostButton>
            </div>
          </div>
        </div>
      ) : null}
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
