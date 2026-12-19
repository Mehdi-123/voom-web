"use client";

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
    <Link href={href} className={`group flex items-center gap-4 rounded-2xl px-3 py-3 ${muted ? "opacity-70 transition-opacity hover:opacity-100" : ""}`}>
      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-fg/10 text-fg/30">
        {photo ? <Image src={photo} alt="" fill sizes="64px" className="object-cover transition-transform duration-300 group-hover:scale-110" /> : <span className="absolute inset-0 flex items-center justify-center"><CarIcon className="h-5 w-5" /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold transition-colors group-hover:text-volt-soft max-sm:line-clamp-2 sm:truncate">{title}</span>
        {subtitle ? <span className="block text-sm text-fg/55 max-sm:line-clamp-2 sm:truncate">{subtitle}</span> : null}
        {note ? <span className={`mt-0.5 block text-xs font-bold ${tone}`}>{note}</span> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge status={status} label={statusLabel} />
        <span className="font-display font-extrabold leading-none">{formatPrice(price, lang)}</span>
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
    <section className="on-volt relative isolate flex flex-col justify-between gap-7 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#140b38] to-volt-deep p-5 shadow-xl shadow-volt/10 sm:p-7">
      {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1536px) 900px, 100vw" priority className="-z-20 scale-110 object-cover blur-[5px]" /> : null}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-[#140b38]/95 via-[#140b38]/85 to-volt-deep/75" />
      <span aria-hidden className="glow-blob absolute -end-24 -top-24 -z-10 h-72 w-72" />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">{reference}</p>
          <h1 className="font-display mt-1 text-balance text-3xl font-extrabold leading-none tracking-tight sm:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-2 text-white/75">{subtitle}</p> : null}
        </div>
        <span className="pill-light flex shrink-0 rounded-full bg-night shadow-md"><StatusBadge status={status} label={statusLabel} /></span>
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

/** The money: the total, how it is made up, and where it is paid. */
export function PaymentCard({ title, total, lines, receive, note, lang }: { title: string; total: number; lines: [string, number][]; /** What the agency is left with once the commission is taken: a label and an amount */ receive?: [string, number]; note: string; lang: Locale }) {
  return (
    <section className="flex flex-col rounded-3xl border border-fg/10 bg-night p-6">
      <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{title}</h2>
      <p className="font-display mt-2 text-4xl font-extrabold tracking-tight">{formatPrice(total, lang)}</p>
      <dl className="mt-4 space-y-2 border-t border-fg/10 pt-4 text-sm">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4"><dt className="text-fg/60">{label}</dt><dd className="font-semibold tabular-nums">{value < 0 ? "− " + formatPrice(-value, lang) : formatPrice(value, lang)}</dd></div>
        ))}
        {receive ? <div className="flex justify-between gap-4 border-t border-fg/10 pt-3 text-base"><dt className="font-bold">{receive[0]}</dt><dd className="font-display text-lg font-extrabold tabular-nums text-go">{formatPrice(receive[1], lang)}</dd></div> : null}
      </dl>
      <div className="mt-auto pt-4"><p className="rounded-2xl bg-fg/5 px-4 py-3 text-xs leading-relaxed text-fg/65">{note}</p></div>
    </section>
  );
}
