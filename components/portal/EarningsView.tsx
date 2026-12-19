"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { netOf } from "@/lib/commission";
import { CarIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Empty, Loading, dateLocale } from "./dash-ui";

type Row = {
  id: string; car_id: string; total_price: number; service_fee: number; created_at: string;
  car: { make: string; model: string; images: string[] | null } | null; customer: { name: string | null } | null;
};
type Period = "month" | "year" | "all";

const monthKey = (d: Date) => d.getFullYear() * 12 + d.getMonth();
const RECENT = 6;
const BEST_CARS = 4;
/** The colour of each car's slice, then the grey of the rest. */
const SLICES = ["text-volt", "text-info", "text-go", "text-warn"];
const RADIUS = 58;
const CIRCLE = 2 * Math.PI * RADIUS;

/** What the agency earned from completed bookings: the money of a period, which cars bring it in, and every payment. */
export default function EarningsView() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash.earnings;
  const locale = dateLocale(lang);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [now] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>("year");
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!agency) return;
    sb.from("bookings").select("id, car_id, total_price, service_fee, created_at, car:cars!car_id(make, model, images), customer:profiles!customer_id(name)").eq("agency_id", agency.id).eq("status", "completed").order("created_at", { ascending: false })
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, [agency]);

  if (!rows) return <Loading />;

  const current = monthKey(now);
  const sumFor = (key: number) => rows.filter((r) => monthKey(new Date(r.created_at)) === key).reduce((sum, r) => sum + netOf(r), 0);
  const thisMonth = sumFor(current);
  const diff = thisMonth - sumFor(current - 1);

  // Everything below follows the period chosen
  const inPeriod = rows.filter((r) => { const k = monthKey(new Date(r.created_at)); return period === "all" || (period === "month" ? k === current : k > current - 12); });
  const total = inPeriod.reduce((sum, r) => sum + netOf(r), 0);
  const heading = period === "month" ? dict.dash.earnings.thisMonth : period === "year" ? t.last12 : t.periodAll;

  // The cars that bring in the most, and the share of each
  const byCar = new Map<string, { car: Row["car"]; sum: number; trips: number }>();
  for (const r of inPeriod) {
    const entry = byCar.get(r.car_id) ?? { car: r.car, sum: 0, trips: 0 };
    entry.sum += netOf(r);
    entry.trips += 1;
    byCar.set(r.car_id, entry);
  }
  const ranked = [...byCar.values()].sort((a, b) => b.sum - a.sum);
  const best = ranked.slice(0, BEST_CARS);
  const rest = ranked.slice(BEST_CARS).reduce((sum, c) => sum + c.sum, 0);
  const slices = [...best.map((c) => ({ label: c.car ? `${c.car.make} ${c.car.model}` : "—", sum: c.sum })), ...(rest > 0 ? [{ label: t.otherCars, sum: rest }] : [])];
  let offset = 0;

  const shown = all ? inPeriod : inPeriod.slice(0, RECENT);
  const periods: [Period, string][] = [["month", t.periodMonth], ["year", t.period12], ["all", t.periodAll]];
  const card = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";

  return (
    <>
      {/* The money of the period, and the period to look at */}
      <section className={`${card} mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4`}>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-fg/55">{t.title} · {heading}</p>
          <p className="mt-1 text-xs text-fg/50">{t.afterCommission}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="font-display text-4xl font-extrabold leading-none tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{formatPrice(total, lang)}</p>
            {period === "month" && diff !== 0 ? <span className={`rounded-full px-3 py-1 text-xs font-bold ${diff > 0 ? "bg-go/15 text-go" : "bg-danger/15 text-danger"}`}>{diff > 0 ? "↑" : "↓"} {fill(t.vs, { diff: `${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff), lang)}` })}</span> : null}
          </div>
          {period !== "month" && thisMonth > 0 ? <p className="mt-2 text-sm text-fg/60">{dict.dash.earnings.thisMonth}: <span className="font-semibold text-fg">{formatPrice(thisMonth, lang)}</span>{diff !== 0 ? <span className={diff > 0 ? "text-go" : "text-danger"}> · {diff > 0 ? "↑" : "↓"} {fill(t.vs, { diff: `${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff), lang)}` })}</span> : null}</p> : null}
        </div>
        <div role="group" aria-label={t.title} className="flex gap-1.5 rounded-full bg-fg/[0.07] p-1">
          {periods.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={period === key} onClick={() => { setPeriod(key); setAll(false); }} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${period === key ? "bg-fg text-page" : "text-fg/70 hover:text-fg"}`}>{label}</button>
          ))}
        </div>
      </section>

      {inPeriod.length === 0 ? <Empty>{t.none}</Empty> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <section className={card}>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-fg/60">{t.topCars}</h2>
              <ol className="space-y-1">
                {best.map(({ car, sum, trips }, i) => {
                  const first = i === 0;
                  return (
                    <li key={`${car?.make}${car?.model}${i}`} className={`flex items-center rounded-2xl ${first ? "gap-3.5 bg-volt/[0.09] p-3" : "gap-3.5 p-2.5"}`}>
                      <span className={`shrink-0 text-center font-display font-extrabold leading-none ${first ? "w-7 text-4xl text-volt-soft sm:w-9 sm:text-5xl" : "w-6 text-2xl text-fg/40"}`}>{i + 1}</span>
                      <span className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-fg/10 text-fg/30 ${first ? "h-12 w-16 rounded-xl sm:h-14 sm:w-20" : "h-11 w-14 rounded-xl"}`}>
                        {car?.images?.[0] ? <Image src={car.images[0]} alt="" fill sizes="112px" className="object-cover" /> : <CarIcon className="h-5 w-5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className={`min-w-0 truncate font-bold ${first ? "sm:text-lg" : ""}`}>{car ? `${car.make} ${car.model}` : "—"}</span>
                          <span className={`font-display shrink-0 font-extrabold ${first ? "sm:text-xl" : ""}`}>{formatPrice(sum, lang)}</span>
                        </span>
                        <span className={`block text-fg/55 ${first ? "text-[13px]" : "text-xs"}`}>{fill(t.rentals, { n: trips })}</span>
                        <span className={`block overflow-hidden rounded-full bg-fg/10 ${first ? "mt-2 h-1.5" : "mt-1.5 h-1.5"}`}><span className="block h-full rounded-full bg-volt" style={{ width: `${Math.max(6, (sum / best[0].sum) * 100)}%` }} /></span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className={card}>
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-fg/60">{t.share}</h2>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                <div className="relative h-36 w-36 shrink-0">
                  <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90" role="img" aria-label={t.share}>
                    {slices.map((s, i) => {
                      const length = (s.sum / total) * CIRCLE;
                      const circle = <circle key={s.label} cx="75" cy="75" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="20" strokeDasharray={`${Math.max(0, length - (slices.length > 1 ? 3 : 0))} ${CIRCLE}`} strokeDashoffset={-offset} className={SLICES[i] ?? "text-fg/30"} />;
                      offset += length;
                      return circle;
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-display text-2xl font-extrabold leading-none">{byCar.size}</span>
                    <span className="mt-1 text-[11px] text-fg/55">{t.carsWord}</span>
                  </div>
                </div>
                <ul className="min-w-0 flex-1 basis-40 space-y-2.5 text-sm">
                  {slices.map((s, i) => (
                    <li key={s.label} className="flex items-center gap-2.5">
                      <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full bg-current ${SLICES[i] ?? "text-fg/30"}`} />
                      <span className="min-w-0 flex-1 truncate">{s.label}</span>
                      <span className="font-bold tabular-nums">{Math.round((s.sum / total) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section className={card}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{t.recent}</h2>
              {!all && inPeriod.length > RECENT ? <button type="button" onClick={() => setAll(true)} className="shrink-0 whitespace-nowrap text-sm font-semibold text-volt-soft hover:underline">{fill(t.showAll, { n: inPeriod.length })}</button> : null}
            </div>
            <ul>
              {shown.map((r) => {
                const date = new Date(r.created_at);
                return (
                  <li key={r.id}>
                    <Link href={`/${lang}/dashboard/bookings/${r.id}`} className="flex items-center gap-4 rounded-2xl p-2.5 transition-colors hover:bg-fg/[0.05]">
                      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-fg/[0.06]">
                        <span className="text-[10px] font-bold uppercase leading-none tracking-wider text-fg/55">{date.toLocaleDateString(locale, { month: "short" })}</span>
                        <span className="font-display mt-1 text-xl font-extrabold leading-none tabular-nums">{date.getDate()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.car ? `${r.car.make} ${r.car.model}` : "—"}</span>
                        <span className="block truncate text-sm text-fg/55">{r.customer?.name ?? dict.dash.bookings.unknownCustomer}</span>
                      </span>
                      <span className="font-display shrink-0 font-extrabold text-go">+{formatPrice(netOf(r), lang)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
