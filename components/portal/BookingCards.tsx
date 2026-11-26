"use client";

import { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatPrice, type Locale } from "@/lib/i18n";
import { CalendarIcon, CarIcon } from "@/components/Icons";
import { CARD_HOVER, StatusBadge, shortDate } from "./dash-ui";

type Dates = { from: string; to: string; days: number };

/** "10 Nov → 12 Nov · 2 days", with the calendar icon. */
export function DateRange({ from, to, days, lang, dayLabel, daysLabel }: Dates & { lang: Locale; dayLabel: string; daysLabel: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-fg/70">
      <CalendarIcon className="h-4 w-4 shrink-0 text-fg/45" />
      <span className="font-semibold text-fg">{shortDate(from, lang)} <span aria-hidden className="inline-block text-fg/40 rtl:rotate-180">→</span> {shortDate(to, lang)}</span>
      <span className="text-fg/50">· {days === 1 ? dayLabel : daysLabel.replace("{n}", String(days))}</span>
    </span>
  );
}

/** One booking in a list, the same for the agency and the renter: the car, who it is with, the dates, the price and where it stands. */
export function BookingCard({ href, photo, title, subtitle, dates, price, lang, status, statusLabel, note, noteTone = "warn", attention, muted }: {
  href: string; photo?: string | null; title: string; subtitle?: string; dates: Dates & { dayLabel: string; daysLabel: string };
  price: number; lang: Locale; status: string; statusLabel: string; note?: string; noteTone?: "warn" | "go"; /** A request waiting for an answer. */ attention?: boolean; /** Over and done: shown quieter. */ muted?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group flex items-stretch gap-4 rounded-3xl border bg-night p-3 ${CARD_HOVER} sm:gap-5 sm:p-4 ${attention ? "border-warn/40" : "border-fg/10"} ${muted ? "opacity-75 hover:opacity-100" : ""}`}
    >
      <span className="relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl bg-fg/5 sm:h-28 sm:w-40">
        {photo ? <Image src={photo} alt="" fill sizes="160px" className="object-cover transition-transform duration-500 group-hover:scale-105" /> : <span className="absolute inset-0 flex items-center justify-center text-fg/25"><CarIcon className="h-8 w-8" /></span>}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-2 py-0.5">
        <span className="min-w-0">
          <span className="block truncate text-lg font-extrabold leading-tight">{title}</span>
          {subtitle ? <span className="mt-0.5 block truncate text-sm text-fg/55">{subtitle}</span> : null}
        </span>
        <DateRange from={dates.from} to={dates.to} days={dates.days} lang={lang} dayLabel={dates.dayLabel} daysLabel={dates.daysLabel} />
        {note ? <span className={`text-xs font-bold ${noteTone === "go" ? "text-go" : "text-warn"}`}>{note}</span> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end justify-between gap-2 py-0.5 text-end">
        <StatusBadge status={status} label={statusLabel} />
        <span className="font-display text-xl font-extrabold leading-none sm:text-2xl">{formatPrice(price, lang)}</span>
      </span>
    </Link>
  );
}

/** The top of a booking page: the car's photo with its name over it, the status, and the key facts under it. */
export function BookingHero({ photo, title, subtitle, status, statusLabel, facts }: {
  photo?: string | null; title: string; subtitle?: string; status: string; statusLabel: string; facts: { label: string; value: ReactNode }[];
}) {
  return (
    <div className="overflow-hidden rounded-[2rem] border border-fg/10 bg-night">
      <div className="relative isolate flex h-48 items-end bg-gradient-to-br from-volt-deep to-volt-mid p-6 text-white sm:h-60 sm:p-8">
        {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1024px) 70vw, 100vw" priority className="-z-10 object-cover" /> : null}
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        <span className="absolute end-5 top-5 flex rounded-full bg-night shadow-md"><StatusBadge status={status} label={statusLabel} /></span>
        <div className="min-w-0">
          <h1 className="font-display truncate text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-1 truncate text-white/75">{subtitle}</p> : null}
        </div>
      </div>
      <dl className="grid grid-cols-2 divide-fg/10 sm:grid-cols-4 sm:divide-x rtl:sm:divide-x-reverse">
        {facts.map((f, i) => (
          <div key={f.label} className={`px-5 py-4 sm:px-6 ${i % 2 === 1 ? "border-s border-fg/10 sm:border-s-0" : ""} ${i >= 2 ? "border-t border-fg/10 sm:border-t-0" : ""}`}>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-fg/50">{f.label}</dt>
            <dd className="mt-1 font-bold">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The money: the total, how it is made up, and where it is paid. */
export function PaymentCard({ title, total, lines, note, lang }: { title: string; total: number; lines: [string, number][]; note: string; lang: Locale }) {
  return (
    <section className="rounded-3xl border border-fg/10 bg-night p-6">
      <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{title}</h2>
      <p className="font-display mt-2 text-4xl font-extrabold tracking-tight">{formatPrice(total, lang)}</p>
      <dl className="mt-4 space-y-2 border-t border-fg/10 pt-4 text-sm">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4"><dt className="text-fg/60">{label}</dt><dd className="font-semibold tabular-nums">{formatPrice(value, lang)}</dd></div>
        ))}
      </dl>
      <p className="mt-4 rounded-2xl bg-fg/5 px-4 py-3 text-xs leading-relaxed text-fg/65">{note}</p>
    </section>
  );
}
