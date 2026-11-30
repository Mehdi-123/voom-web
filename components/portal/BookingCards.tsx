"use client";

import { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatPrice, type Locale } from "@/lib/i18n";
import { CalendarIcon, CarIcon } from "@/components/Icons";
import { StatusBadge, dateLocale, shortDate } from "./dash-ui";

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

/** One booking as a line in a list: the car, who it is with and when, how it stands and what it costs. */
export function BookingLine({ href, photo, title, subtitle, price, lang, status, statusLabel, note, noteTone = "warn", muted }: {
  href: string; photo?: string | null; title: string; subtitle?: string; price: number; lang: Locale; status: string; statusLabel: string;
  note?: string; noteTone?: "warn" | "go" | "info"; /** Over and done: shown quieter. */ muted?: boolean;
}) {
  const tone = { warn: "text-warn", go: "text-go", info: "text-info" }[noteTone];
  return (
    <Link href={href} className={`flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-fg/[0.04] ${muted ? "opacity-70 hover:opacity-100" : ""}`}>
      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-fg/10 text-fg/30">
        {photo ? <Image src={photo} alt="" fill sizes="64px" className="object-cover" /> : <span className="absolute inset-0 flex items-center justify-center"><CarIcon className="h-5 w-5" /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        {subtitle ? <span className="block truncate text-sm text-fg/55">{subtitle}</span> : null}
        {note ? <span className={`mt-0.5 block text-xs font-bold ${tone}`}>{note}</span> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge status={status} label={statusLabel} />
        <span className="font-display font-extrabold leading-none">{formatPrice(price, lang)}</span>
      </span>
    </Link>
  );
}

/** A booking as a photo with everything written over it: the car, when it starts, the dates and the price. For bookings still ahead. */
export function TripCard({ href, photo, title, subtitle, dates, price, lang, status, statusLabel, when, note }: {
  href: string; photo?: string | null; title: string; subtitle?: string; dates: Dates & { dayLabel: string; daysLabel: string };
  price: number; lang: Locale; status: string; statusLabel: string; /** How soon it starts, shown over the photo. */ when?: string; /** What the renter is waiting for. */ note?: string;
}) {
  return (
    <Link href={href} className="on-volt group relative isolate flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br from-volt-deep to-volt-mid p-5 shadow-lg shadow-black/10 transition-shadow duration-700 hover:shadow-2xl hover:shadow-black/20 sm:p-6">
      {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105" /> : <CarIcon className="absolute end-6 top-1/3 -z-10 h-12 w-12 text-white/25" />}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/15 to-black/25" />
      <span className="flex items-start justify-between gap-3">
        <span className="flex rounded-full bg-night shadow-md"><StatusBadge status={status} label={statusLabel} /></span>
        {when ? <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink shadow-md">{when}</span> : null}
      </span>
      <span className="flex flex-col gap-3">
        <span className="min-w-0">
          <span className="block truncate font-display text-2xl font-extrabold leading-tight sm:text-3xl">{title}</span>
          {subtitle ? <span className="mt-0.5 block truncate text-sm text-white/75">{subtitle}</span> : null}
          {note ? <span className="mt-1.5 block text-xs font-bold text-warn">{note}</span> : null}
        </span>
        <span className="flex items-end justify-between gap-3">
          <DateRange from={dates.from} to={dates.to} days={dates.days} lang={lang} dayLabel={dates.dayLabel} daysLabel={dates.daysLabel} />
          <span className="font-display shrink-0 text-2xl font-extrabold leading-none sm:text-3xl">{formatPrice(price, lang)}</span>
        </span>
      </span>
    </Link>
  );
}

/** A booking that is over, as a small photo that wakes up on hover. */
export function TripTile({ href, photo, title, from, to, price, lang, status, statusLabel }: {
  href: string; photo?: string | null; title: string; from: string; to: string; price: number; lang: Locale; status: string; statusLabel: string;
}) {
  return (
    <Link href={href} className="on-volt group relative isolate flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-volt-deep to-volt-mid p-3.5">
      {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1024px) 22vw, 45vw" className="-z-10 object-cover grayscale transition duration-500 group-hover:scale-105 group-hover:grayscale-0" /> : <CarIcon className="absolute end-4 top-1/3 -z-10 h-8 w-8 text-white/25" />}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-black/30" />
      <span className="flex"><span className="flex rounded-full bg-night shadow-md"><StatusBadge status={status} label={statusLabel} /></span></span>
      <span className="min-w-0">
        <span className="block truncate font-bold leading-tight">{title}</span>
        <span className="mt-0.5 flex items-baseline justify-between gap-2 text-xs text-white/75">
          <span className="truncate">{shortDate(from, lang)} → {shortDate(to, lang)}</span>
          <span className="font-display shrink-0 text-sm font-extrabold text-white">{formatPrice(price, lang)}</span>
        </span>
      </span>
    </Link>
  );
}

/** One end of the route: its label, the day in big type, and the month and weekday. */
function RouteStop({ label, iso, lang, end }: { label: string; iso: string; lang: Locale; end?: boolean }) {
  const date = new Date(iso);
  return (
    <div className={end ? "text-end" : ""}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">{label}</p>
      <p className={`mt-1 flex flex-col gap-1.5 leading-none sm:flex-row sm:items-baseline sm:gap-2 ${end ? "items-end sm:justify-end" : "items-start"}`}>
        <span className="font-display text-5xl font-extrabold tabular-nums sm:text-6xl">{date.getDate()}</span>
        <span className="text-sm font-semibold capitalize text-white/85">{date.toLocaleDateString(dateLocale(lang), { month: "short", weekday: "short" })}</span>
      </p>
    </div>
  );
}

/** The top of a booking page: the car, its status, and the rental drawn as a route from the pickup day to the return day. */
export function BookingCover({ photo, title, subtitle, reference, status, statusLabel, from, to, duration, labels, lang }: {
  photo?: string | null; title: string; subtitle?: string; reference: string; status: string; statusLabel: string;
  from: string; to: string; duration: string; labels: { pickup: string; return: string }; lang: Locale;
}) {
  return (
    <section className="on-volt relative isolate flex flex-col justify-between gap-7 overflow-hidden rounded-[2rem] bg-gradient-to-br from-volt-deep to-volt-mid p-5 shadow-xl shadow-volt/15 sm:p-7">
      {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1536px) 900px, 100vw" priority className="-z-20 scale-110 object-cover blur-[5px]" /> : null}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-volt-deep/95 via-volt-deep/80 to-volt-mid/60" />
      <span aria-hidden className="glow-blob absolute -end-24 -top-24 -z-10 h-72 w-72" />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">{reference}</p>
          <h1 className="font-display mt-1 text-balance text-3xl font-extrabold leading-none tracking-tight sm:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-2 text-white/75">{subtitle}</p> : null}
        </div>
        <span className="flex shrink-0 rounded-full bg-night shadow-md"><StatusBadge status={status} label={statusLabel} /></span>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 sm:gap-5">
        <RouteStop label={labels.pickup} iso={from} lang={lang} />
        <div aria-hidden className="flex items-center gap-2">
          <span className="h-0 flex-1 border-t-2 border-dashed border-white/40" />
          <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-md"><CarIcon className="h-4 w-4" />{duration}</span>
          <span className="h-0 flex-1 border-t-2 border-dashed border-white/40" />
        </div>
        <RouteStop label={labels.return} iso={to} lang={lang} end />
      </div>
    </section>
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
    <section className="flex flex-col rounded-3xl border border-fg/10 bg-night p-6">
      <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{title}</h2>
      <p className="font-display mt-2 text-4xl font-extrabold tracking-tight">{formatPrice(total, lang)}</p>
      <dl className="mt-4 space-y-2 border-t border-fg/10 pt-4 text-sm">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4"><dt className="text-fg/60">{label}</dt><dd className="font-semibold tabular-nums">{formatPrice(value, lang)}</dd></div>
        ))}
      </dl>
      <div className="mt-auto pt-4"><p className="rounded-2xl bg-fg/5 px-4 py-3 text-xs leading-relaxed text-fg/65">{note}</p></div>
    </section>
  );
}
