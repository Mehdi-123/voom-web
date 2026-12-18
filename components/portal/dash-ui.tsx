"use client";

import { KeyboardEvent as ReactKeyboardEvent, ReactNode, useState } from "react";
import { initials } from "@/lib/initials";
import Image from "next/image";
import { StarIcon } from "@/components/Icons";
import { Spinner } from "./ui";

/** What a clickable card does on hover: a large, soft shadow fades in slowly (the background never changes colour). */
export const CARD_HOVER = "transition-shadow duration-700 ease-out hover:shadow-xl hover:shadow-black/[0.06]";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-2 text-fg/60">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`glass rounded-3xl p-6 ${className}`}>{children}</div>;
}

export function Stat({ label, value, tone = "default", icon, hint }: { label: string; value: ReactNode; tone?: "default" | "accent" | "good"; icon?: ReactNode; hint?: ReactNode }) {
  const toneClass = tone === "accent" ? "on-volt bg-gradient-to-br from-volt-deep to-volt-mid border-transparent" : "glass";
  const chip = tone === "accent" ? "bg-white/15 text-white" : tone === "good" ? "bg-go/15 text-go" : "bg-volt/15 text-volt-soft";
  return (
    <div className={`@container min-w-0 rounded-3xl border border-white/10 p-6 ${toneClass}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-fg/60">{label}</p>
        {icon ? <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${chip}`}>{icon}</span> : null}
      </div>
      <p className={`font-display mt-3 whitespace-nowrap text-[clamp(1.4rem,13cqw,2.25rem)] font-extrabold leading-tight tracking-tight ${tone === "good" ? "text-go" : ""}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs font-semibold text-fg/55">{hint}</p> : null}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warn/15 text-warn",
  confirmed: "bg-volt/20 text-volt-soft",
  active: "bg-info/15 text-info",
  completed: "bg-go/15 text-go",
  approved: "bg-go/15 text-go",
  cancelled: "bg-fg/10 text-fg/60",
  expired: "bg-fg/10 text-fg/60",
  no_show: "bg-[#ff5c3a]/15 text-danger",
  rejected: "bg-[#ff5c3a]/15 text-danger",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 justify-self-start rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[status] ?? "bg-fg/10"}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

/** A switch for a setting that applies at once. */
export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (on: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group flex w-full items-center justify-between gap-4 text-start">
      <span className="min-w-0">
        <span className="block text-sm font-bold">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-fg/55">{hint}</span> : null}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-go" : "bg-fg/20"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "start-6" : "start-1"}`} />
      </span>
    </button>
  );
}

export function Loading() {
  return <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl border border-dashed border-fg/15 p-12 text-center text-fg/60">{children}</div>;
}

/** The locale dates and numbers are written in for each language of the site. */
export const dateLocale = (lang: string) => (lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-MA");

/** Day and month in the reader's language, e.g. "12 nov." */
export function shortDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(dateLocale(locale), { day: "numeric", month: "short" });
}

/** Weekday, day and month, e.g. "Mon 10 Nov". */
export function longDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(dateLocale(locale), { weekday: "short", day: "numeric", month: "short" });
}

/** "5 min ago", "2 days ago", in the reader's language. */
export function timeAgo(iso: string, locale: string, now: number): string {
  const rtf = new Intl.RelativeTimeFormat(dateLocale(locale), { numeric: "auto" });
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

/** Five stars, filled up to the value, to the nearest half (read only). */
export function Stars({ value, className = "h-4 w-4" }: { value: number; className?: string }) {
  const v = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex gap-0.5 text-warn" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <StarIcon key={i} filled={v >= i} half={v === i - 0.5} className={`${className} ${v >= i - 0.5 ? "" : "text-fg/25"}`} />)}
    </span>
  );
}

/** Five stars to rate with, in half steps: click or tap the left half of a star for a half, the right half for a whole. Arrow keys move by half a star. */
export function StarPicker({ value, onChange, label, readOnly }: { value: number; onChange?: (value: number) => void; label: string; readOnly?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;
  const rtl = (el: HTMLElement) => getComputedStyle(el).direction === "rtl";
  const at = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - box.left) / box.width;
    return Math.min(5, Math.max(0.5, Math.ceil((rtl(e.currentTarget) ? 1 - ratio : ratio) * 10) / 2));
  };
  function key(e: ReactKeyboardEvent<HTMLElement>) {
    if (readOnly || !onChange) return;
    const more = e.key === "ArrowUp" || e.key === (rtl(e.currentTarget) ? "ArrowLeft" : "ArrowRight");
    const less = e.key === "ArrowDown" || e.key === (rtl(e.currentTarget) ? "ArrowRight" : "ArrowLeft");
    if (!more && !less) return;
    e.preventDefault();
    onChange(Math.min(5, Math.max(0.5, (value || 0) + (more ? 0.5 : -0.5))));
  }
  return (
    <div className="flex items-center gap-3">
      <div
        role="slider" aria-label={label} aria-valuemin={0.5} aria-valuemax={5} aria-valuenow={value || undefined} aria-valuetext={value ? `${value}/5` : undefined} aria-readonly={readOnly}
        tabIndex={readOnly ? -1 : 0}
        onPointerMove={readOnly ? undefined : (e) => { if (e.pointerType === "mouse") setHover(at(e)); }}
        onPointerLeave={() => setHover(null)}
        onClick={readOnly || !onChange ? undefined : (e) => onChange(at(e))}
        onKeyDown={key}
        className={`inline-flex gap-1 rounded-lg text-warn outline-none focus-visible:ring-2 focus-visible:ring-volt/60 ${readOnly ? "" : "cursor-pointer"}`}
      >
        {[1, 2, 3, 4, 5].map((i) => <StarIcon key={i} filled={shown >= i} half={shown === i - 0.5} className={`h-9 w-9 ${shown >= i - 0.5 ? "" : "text-fg/25"}`} />)}
      </div>
    </div>
  );
}

const MARKS = { check: "M8.6 12.2l2.5 2.5 4.4-4.9", clock: "M12 8.6v3.8l2.4 1.6", cross: "M9.6 9.6l4.8 4.8M14.4 9.6l-4.8 4.8", alert: "M12 8.2v4.3M12 15.4h.01", star: "M12 8.3l1.1 2.3 2.5.3-1.8 1.8.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.8 2.5-.3z" } as const;

/** A shield with what stands behind it inside: a tick, a clock, a cross, an exclamation mark or a star. It takes the text colour. */
export function StandingShield({ mark, className = "h-6 w-6" }: { mark: keyof typeof MARKS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path d="M12 2.5l8 3v6.3c0 4.9-3.3 8.2-8 9.7-4.7-1.5-8-4.8-8-9.7V5.5z" fill="currentColor" fillOpacity=".15" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d={MARKS[mark]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** How something stands, as a small chip with the shield: a tick (good), a clock (waiting) or a cross (refused). */
export function StandingChip({ tone, label }: { tone: "go" | "warn" | "danger"; label: string }) {
  const style = { go: "border-go/30 bg-go/10 text-go", warn: "border-warn/30 bg-warn/10 text-warn", danger: "border-danger/30 bg-danger/10 text-danger" }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border py-1 ps-2 pe-3 text-xs font-bold ${style}`}>
      <StandingShield mark={tone === "go" ? "check" : tone === "warn" ? "clock" : "cross"} className="h-[18px] w-[18px]" />
      {label}
    </span>
  );
}

/** A round badge: the photo when there is one, otherwise the first letter of the name. */
export function Initial({ name, src, className = "h-12 w-12 text-xl" }: { name: string | null | undefined; src?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <span className={`relative block shrink-0 overflow-hidden rounded-full bg-fg/10 ${className}`}>
        <Image src={src} alt="" fill sizes="96px" unoptimized className="object-cover" onError={() => setFailed(true)} />
      </span>
    );
  }
  const letters = initials(name);
  // Two letters are set a little smaller so they sit well in the circle, whatever its size
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-volt)_20%,var(--color-night))] font-display font-extrabold text-volt-soft ${className}`}><span className={letters.length > 1 ? "text-[0.82em] tracking-tight" : ""}>{letters}</span></span>;
}

const STEPS = ["pending", "confirmed", "active", "completed"] as const;

/** A booking that stopped: the steps up to the one that failed, that step crossed out in red, then a red line saying what happened and, when given, why. */
export function StoppedProgress({ failedAt, labels, sentence, reason }: { failedAt: number; labels: [string, string, string, string]; sentence: string; reason?: { label: string; text: string } | null }) {
  return (
    <>
      <BookingProgress status="confirmed" failedAt={failedAt} labels={labels} />
      <div className="mt-5 rounded-2xl bg-danger/10 px-4 py-3 text-sm leading-snug text-danger">
        <p className="font-semibold">{sentence}</p>
        {reason ? <p className="mt-1"><span className="opacity-75">{reason.label}: </span><span className="font-semibold">{reason.text}</span></p> : null}
      </div>
    </>
  );
}

/** Requested, confirmed, picked up, completed: how far a booking got. With `failedAt`, the steps before it are done, that step is crossed out in red, and the ones after it are left grey. */
export function BookingProgress({ status, labels, failedAt }: { status: string; labels: [string, string, string, string]; failedAt?: number }) {
  const index = failedAt !== undefined ? failedAt - 1 : STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <ol className="flex items-start">
      {STEPS.map((step, i) => {
        const failed = i === failedAt;
        return (
          <li key={step} className="flex flex-1 flex-col items-center gap-2 text-center">
            <span className="relative flex w-full items-center justify-center">
              {i > 0 ? <span aria-hidden className={`absolute end-1/2 top-1/2 z-0 h-0.5 w-full -translate-y-1/2 ${failed ? "bg-danger" : i <= index ? "bg-go" : "bg-fg/15"}`} /> : null}
              <span className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${failed ? "bg-danger text-white" : i <= index ? "bg-go text-white" : "border-2 border-fg/20 bg-night text-fg/40"}`}>{failed ? "✕" : i <= index ? "✓" : i + 1}</span>
            </span>
            <span className={`text-xs font-semibold ${failed ? "font-bold text-danger" : i <= index ? "" : "text-fg/45"}`}>{labels[i]}</span>
          </li>
        );
      })}
    </ol>
  );
}
