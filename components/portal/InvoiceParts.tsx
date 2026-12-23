"use client";

import { ButtonHTMLAttributes, ReactNode, useState } from "react";
import Link from "next/link";
import { fill, formatPrice } from "@/lib/i18n";
import { CheckIcon, CopyIcon } from "@/components/Icons";
import { Spinner } from "./ui";
import { Initial, dateLocale } from "./dash-ui";
import { useDash } from "./DashContext";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import { InvoiceSummary, isDeclared, isOverdue } from "./invoices";

type Variant = "primary" | "success" | "soft";

const LOOK: Record<Variant, string> = {
  primary: "bg-volt text-white hover:bg-volt-soft on-volt",
  success: "bg-go text-page hover:brightness-110",
  soft: "bg-fg/10 text-fg hover:bg-fg/[0.16]",
};

/** A button with an icon and a label that can't be missed: filled for the main action, outlined for the others. */
export function InvoiceButton({ variant = "soft", icon, loading, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon: ReactNode; loading?: boolean }) {
  return (
    <button {...props} disabled={props.disabled || loading} className={`inline-flex h-12 items-center justify-center gap-2.5 rounded-2xl px-5 text-[15px] font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${LOOK[variant]} ${className}`}>
      {loading ? <Spinner /> : <span className="flex h-5 w-5 items-center justify-center [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
      {children}
    </button>
  );
}

/** A row of choices: all, to pay, paid. */
export function FilterChips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="group" className="flex flex-wrap gap-2">
      {options.map(([key, label]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${value === key ? "bg-fg text-page" : "bg-fg/10 text-fg/70 hover:bg-fg/15"}`}>{label}</button>
      ))}
    </div>
  );
}

/** One invoice: a calendar tile for the month (the agency) or the agency's initials (the admin), the number, the amount and where it stands. */
export function InvoiceRow({ inv, admin, now }: { inv: InvoiceSummary; admin?: boolean; now: number }) {
  const { lang, dict } = useDash();
  const month = new Date(inv.period_start);
  const bookings = fill(dict.dash.invoices.bookingsCount, { n: inv.bookings_count });
  return (
    <Link href={`/${lang}/dashboard/invoices/${inv.id}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-fg/[0.04] sm:px-6">
      {admin ? <Initial name={inv.agencies?.name} src={inv.agencies?.logo_url} className="h-12 w-12 text-lg" /> : (
        <span className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-volt/15 leading-none">
          <span className="text-[10px] font-bold uppercase tracking-wider text-volt-soft">{month.toLocaleDateString(dateLocale(lang), { month: "short" }).replace(".", "")}</span>
          <span className="font-display mt-1 text-lg font-extrabold">{String(month.getFullYear()).slice(2)}</span>
        </span>
      )}
      <span className="min-w-0 flex-1">
        {admin
          ? <span className="block truncate font-bold">{inv.agencies?.name}</span>
          : <span className="font-display block truncate text-lg font-extrabold">{formatPrice(inv.amount, lang)}</span>}
        <span className="block truncate text-xs text-fg/55">{admin ? `${inv.number} · ${bookings}` : bookings}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        {admin ? <span className="font-display font-extrabold">{formatPrice(inv.amount, lang)}</span> : <span className="text-sm font-bold">{inv.number}</span>}
        <InvoiceStatusBadge status={inv.status} overdue={!isDeclared(inv) && isOverdue(inv, now)} declared={isDeclared(inv)} />
      </span>
    </Link>
  );
}

/** Copies a text and says so for a moment. */
export function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return (
    <button type="button" onClick={copy} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-fg/10 px-3.5 text-sm font-semibold transition-colors hover:bg-fg/[0.16]">
      {copied ? <CheckIcon className="h-4 w-4 text-go" /> : <CopyIcon className="h-4 w-4" />}
      {copied ? done : label}
    </button>
  );
}
