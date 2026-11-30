"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { CarIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import AreaChart from "./AreaChart";
import { useDash } from "./DashContext";
import { Empty, Loading, dateLocale } from "./dash-ui";

type Row = {
  id: string; car_id: string; total_price: number; created_at: string; date_from: string; date_to: string;
  car: { make: string; model: string; images: string[] | null } | null; customer: { name: string | null } | null;
};

const monthKey = (d: Date) => d.getFullYear() * 12 + d.getMonth();
const RECENT = 8;
const BEST_CARS = 5;

/** What the agency earned from completed bookings: this month up front, the year as a curve, the cars that earn most, and every payment by month. */
export default function EarningsView() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash.earnings;
  const locale = dateLocale(lang);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [now] = useState(() => new Date());
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!agency) return;
    sb.from("bookings").select("id, car_id, total_price, created_at, date_from, date_to, car:cars!car_id(make, model, images), customer:profiles!customer_id(name)").eq("agency_id", agency.id).eq("status", "completed").order("created_at", { ascending: false })
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, [agency]);

  if (!rows) return <Loading />;

  const total = rows.reduce((sum, r) => sum + r.total_price, 0);
  const sumFor = (key: number) => rows.filter((r) => monthKey(new Date(r.created_at)) === key).reduce((sum, r) => sum + r.total_price, 0);
  const current = monthKey(now);
  const thisMonth = sumFor(current);
  const lastMonth = sumFor(current - 1);
  const avg = rows.length ? Math.round(total / rows.length) : 0;
  const diff = thisMonth - lastMonth;
  const monthName = (key: number, style: "short" | "long") => new Date(Math.floor(key / 12), key % 12, 1).toLocaleDateString(locale, style === "short" ? { month: "short" } : { month: "long", year: "numeric" });
  const months = Array.from({ length: 12 }, (_, i) => { const key = current - (11 - i); return { key, label: monthName(key, "short"), value: sumFor(key) }; });

  // The cars that bring in the most
  const byCar = new Map<string, { car: Row["car"]; sum: number; trips: number }>();
  for (const r of rows) {
    const entry = byCar.get(r.car_id) ?? { car: r.car, sum: 0, trips: 0 };
    entry.sum += r.total_price;
    entry.trips += 1;
    byCar.set(r.car_id, entry);
  }
  const best = [...byCar.values()].sort((a, b) => b.sum - a.sum).slice(0, BEST_CARS);

  // The latest payments, a heading per month with what that month brought
  const shown = all ? rows : rows.slice(0, RECENT);
  const groups = shown.reduce<{ key: number; list: Row[] }[]>((acc, r) => {
    const key = monthKey(new Date(r.created_at));
    const last = acc[acc.length - 1];
    if (last?.key === key) last.list.push(r); else acc.push({ key, list: [r] });
    return acc;
  }, []);

  const facts = [[t.allTime, formatPrice(total, lang)], [t.avg, formatPrice(avg, lang)], [t.trips, String(rows.length)], [t.lastMonth, formatPrice(lastMonth, lang)]];
  const card = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";

  return (
    <>
      {/* The cover: this month, the totals, and the year as a curve */}
      <section className="on-volt relative isolate mb-8 grid gap-x-8 gap-y-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-volt-deep to-volt-mid p-5 shadow-xl shadow-volt/15 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <span aria-hidden className="glow-blob absolute -end-24 -top-24 -z-10 h-80 w-80" />
        <div className="lg:col-start-1 lg:row-start-1">
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">{t.title} · {t.thisMonth}</p>
          <p className="font-display mt-2 text-4xl font-extrabold leading-none tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{formatPrice(thisMonth, lang)}</p>
          {diff === 0 ? null : (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              <span aria-hidden>{diff > 0 ? "↑" : "↓"}</span>{fill(t.vs, { diff: `${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff), lang)}` })}
            </p>
          )}
        </div>
        <AreaChart className="text-white lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center" height={300} values={months.map((m) => m.value)} labels={months.map((m) => m.label)} format={(v) => formatPrice(v, lang)} summary={t.months} />
        <dl className="grid grid-cols-2 gap-3 lg:col-start-1 lg:row-start-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-4 backdrop-blur-md">
              <dt className="text-xs font-semibold text-white/75">{label}</dt>
              <dd className="font-display mt-1.5 text-xl font-extrabold leading-none tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {rows.length === 0 ? <Empty>{t.none}</Empty> : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className={card}>
            <h2 className="font-display mb-3 text-xl font-extrabold">{t.topCars}</h2>
            <ol className="divide-y divide-fg/10">
              {best.map(({ car, sum, trips }, i) => (
                <li key={`${car?.make}${car?.model}${i}`} className="flex items-center gap-4 py-3.5">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-fg/10">
                    {car?.images?.[0] ? <Image src={car.images[0]} alt="" fill sizes="48px" className="object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-fg/30"><CarIcon className="h-5 w-5" /></span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{car ? `${car.make} ${car.model}` : "—"}</span>
                      <span className="font-display shrink-0 font-extrabold text-go">{formatPrice(sum, lang)}</span>
                    </span>
                    <span className="block text-sm text-fg/55">{fill(t.rentals, { n: trips })}</span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-fg/10"><span className="block h-full rounded-full bg-gradient-to-r from-volt-mid to-volt" style={{ width: `${Math.max(6, (sum / best[0].sum) * 100)}%` }} /></span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className={card}>
            <div className="mb-1 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold">{t.recent}</h2>
              {!all && rows.length > RECENT ? <button type="button" onClick={() => setAll(true)} className="shrink-0 whitespace-nowrap text-sm font-semibold text-volt-soft hover:underline">{fill(t.showAll, { n: rows.length })}</button> : null}
            </div>
            {groups.map((g) => (
              <div key={g.key}>
                <p className="mt-5 flex items-baseline justify-between gap-4 border-b border-fg/10 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg/55">{monthName(g.key, "long")}</span>
                  <span className="font-display text-sm font-extrabold text-go">+{formatPrice(sumFor(g.key), lang)}</span>
                </p>
                <ul>
                  {g.list.map((r) => {
                    const date = new Date(r.date_to);
                    return (
                      <li key={r.id}>
                        <Link href={`/${lang}/dashboard/bookings/${r.id}`} className="flex items-center gap-4 py-2.5 transition-colors hover:text-volt-soft">
                          <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-fg/[0.06]">
                            <span className="text-[10px] font-bold uppercase leading-none tracking-wider text-fg/55">{date.toLocaleDateString(locale, { month: "short" })}</span>
                            <span className="font-display mt-1 text-xl font-extrabold leading-none tabular-nums">{date.getDate()}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{r.car ? `${r.car.make} ${r.car.model}` : "—"}</span>
                            <span className="block truncate text-sm text-fg/55">{r.customer?.name ?? dict.dash.bookings.unknownCustomer}</span>
                          </span>
                          <span className="font-display shrink-0 font-extrabold text-go">+{formatPrice(r.total_price, lang)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
