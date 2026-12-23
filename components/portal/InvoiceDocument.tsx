"use client";

import { useState } from "react";
import Image from "next/image";
import type { Dictionary } from "@/dictionaries/fr";
import { fill, formatPrice, type Locale } from "@/lib/i18n";
import { INVOICE_DUE_DAYS, INVOICE_ISSUER, INVOICE_VAT_RATE, BANK_BRANDS, activeBanks, formatRib } from "@/lib/invoice-config";
import { Initial, dateLocale } from "./dash-ui";
import { CheckIcon, CopyIcon } from "@/components/Icons";
import { InvoiceDetailData, monthLabel } from "./invoices";

/** Copies a RIB. It is only for the screen: the PDF leaves it out (data-pdf-skip). */
function CopyRib({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return (
    <button type="button" data-pdf-skip onClick={copy} aria-label={copied ? done : label} title={copied ? done : label} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900">
      {copied ? <CheckIcon className="h-4 w-4 text-emerald-600" /> : <CopyIcon className="h-4 w-4" />}
    </button>
  );
}

/**
 * The invoice as a sheet of paper: always black on white, whatever the dashboard theme, because this is what becomes the PDF.
 * The parts marked data-pdf-block are where a page may end, so a row is never cut in two.
 */
export default function InvoiceDocument({ inv, lang, dict }: { inv: InvoiceDetailData; lang: Locale; dict: Dictionary }) {
  const t = dict.dash.invoices;
  const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "short", year: "numeric" });
  const long = (iso: string | Date) => new Date(iso).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "long", year: "numeric" });
  const due = new Date(inv.issued_at);
  due.setDate(due.getDate() + INVOICE_DUE_DAYS);

  const volume = inv.items.reduce((sum, i) => sum + Number(i.total_price), 0);
  const vat = INVOICE_VAT_RATE ? Math.round(Number(inv.amount) * INVOICE_VAT_RATE) / 100 : 0;
  const total = Number(inv.amount) + vat;
  const rates = [...new Set(inv.items.map((i) => Number(i.rate)))];
  const rate = rates.length === 1 ? `${rates[0]} %` : "—";
  const paid = inv.status === "paid";

  const issuer = INVOICE_ISSUER;
  const issuerLines = [issuer.legalName, issuer.address, issuer.ice && `${t.ice} ${issuer.ice}`, issuer.rc && `${t.rc} ${issuer.rc}`, issuer.taxId && `${t.taxId} ${issuer.taxId}`, issuer.email, issuer.phone].filter(Boolean) as string[];
  const agency = inv.agency;
  const agencyLines = [agency.address, agency.city, agency.registration_number && `${t.registration} ${agency.registration_number}`, agency.email, agency.phone].filter(Boolean) as string[];

  const label = "text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-500";
  const cell = "px-3 py-3 align-top";

  return (
    <article className="relative overflow-hidden rounded-2xl bg-white p-6 text-neutral-900 shadow-2xl shadow-black/20 sm:p-10">
      {paid ? (
        <span aria-hidden className="pointer-events-none absolute end-8 top-28 -rotate-12 rounded-lg border-4 border-emerald-600/70 px-4 py-1 text-3xl font-extrabold uppercase tracking-widest text-emerald-600/70">{t.paidStamp}</span>
      ) : null}

      <header data-pdf-block className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-neutral-900 pb-6">
        <div>
          <Image src="/logo-black.svg" alt="Voom" width={123} height={23} unoptimized priority />
          <p className="mt-2 text-xs text-neutral-500">{issuer.website}</p>
        </div>
        <div className="text-end">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t.invoice}</h1>
          <p className="mt-1 font-mono text-lg font-bold">{inv.number}</p>
        </div>
      </header>

      <section data-pdf-block className="mt-6 grid gap-6 sm:grid-cols-3">
        <div>
          <p className={label}>{t.issuedBy}</p>
          <p className="mt-1.5 font-bold">{issuer.name}</p>
          {issuerLines.map((line) => <p key={line} className="text-sm leading-snug text-neutral-600">{line}</p>)}
        </div>
        <div>
          <p className={label}>{t.billedTo}</p>
          <div className="mt-1.5 flex items-center gap-3">
            <Initial name={agency.name} src={agency.logo_url} className="h-10 w-10 text-sm" />
            <p className="min-w-0 font-bold [overflow-wrap:anywhere]">{agency.name}</p>
          </div>
          {agencyLines.map((line) => <p key={line} className="text-sm leading-snug text-neutral-600 [overflow-wrap:anywhere]">{line}</p>)}
        </div>
        <dl className="space-y-1.5 text-sm">
          {([[t.period, <span key="p" className="capitalize">{monthLabel(inv.period_start, lang)}</span>], [t.issueDate, long(inv.issued_at)], [t.dueDate, long(due)], [t.status, paid ? `${t.paid}, ${long(inv.paid_at ?? inv.issued_at)}` : t.issued]] as [string, React.ReactNode][]).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4"><dt className="text-neutral-500">{k}</dt><dd className="text-end font-semibold">{v}</dd></div>
          ))}
        </dl>
      </section>

      <section data-pdf-block className="mt-8 grid grid-cols-3 divide-x divide-neutral-200 rounded-xl bg-neutral-100 rtl:divide-x-reverse">
        {([[t.bookings, String(inv.bookings_count)], [t.volume, formatPrice(volume, lang)], [t.commissionRate, rate]] as const).map(([k, v]) => (
          <div key={k} className="px-4 py-3">
            <p className={label}>{k}</p>
            <p className="font-display mt-0.5 text-lg font-extrabold sm:text-xl">{v}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-start text-sm">
          <thead>
            <tr data-pdf-block className="border-b border-neutral-900 text-start">
              {[t.car, t.renter, t.rentalPeriod, t.perDay, t.rental, t.commission].map((h, i) => (
                <th key={h} className={`px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-500 ${i >= 3 ? "text-end" : "text-start"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inv.items.map((i) => (
              <tr key={i.ref} data-pdf-block className="border-b border-neutral-200">
                <td className={cell}>
                  <span className="block font-bold">{[i.make, i.model].filter(Boolean).join(" ") || "—"}{i.year ? <span className="font-normal text-neutral-500"> · {i.year}</span> : null}</span>
                  <span className="block font-mono text-[11px] text-neutral-500">{t.ref} {i.ref}</span>
                </td>
                <td className={`${cell} [overflow-wrap:anywhere]`}>{i.renter || "—"}</td>
                <td className={cell}>
                  <span className="block">{day(i.date_from)} → {day(i.date_to)}</span>
                  <span className="block text-[11px] text-neutral-500">{i.days === 1 ? t.dayCount : fill(t.daysCount, { n: i.days })}</span>
                </td>
                <td className={`${cell} text-end tabular-nums`}>{formatPrice(i.price_per_day, lang)}</td>
                <td className={`${cell} text-end tabular-nums`}>{formatPrice(i.total_price, lang)}</td>
                <td className={`${cell} text-end tabular-nums`}>
                  <span className="block font-bold">{formatPrice(i.commission, lang)}</span>
                  <span className="block text-[11px] text-neutral-500">{Number(i.rate)} %</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section data-pdf-block className="mt-6 ms-auto w-full max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between gap-4"><span className="text-neutral-500">{t.subtotal}</span><span className="font-semibold tabular-nums">{formatPrice(Number(inv.amount), lang)}</span></div>
        {INVOICE_VAT_RATE ? <div className="flex justify-between gap-4"><span className="text-neutral-500">{fill(t.vat, { rate: INVOICE_VAT_RATE })}</span><span className="font-semibold tabular-nums">{formatPrice(vat, lang)}</span></div> : null}
        <div className="flex items-baseline justify-between gap-4 border-t-2 border-neutral-900 pt-2.5">
          <span className="font-bold uppercase tracking-wide">{t.totalDue}</span>
          <span className="font-display text-2xl font-extrabold tabular-nums">{formatPrice(total, lang)}</span>
        </div>
      </section>

      {activeBanks().length ? (
        <section data-pdf-block className="mt-8">
          <p className={label}>{t.bankDetails}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {activeBanks().map((b) => (
              <div key={b.id} className="flex items-center gap-4 rounded-xl border border-neutral-200 px-4 py-3">
                <Image src={BANK_BRANDS[b.id].logo} alt={b.bank} width={96} height={32} unoptimized className="h-8 w-auto shrink-0" />
                <div className="min-w-0 flex-1">
                  {b.holder ? <p className="text-xs text-neutral-500">{b.holder}</p> : null}
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">{t.rib}</p>
                  <div className="flex items-center gap-1.5">
                    <p dir="ltr" className="whitespace-nowrap font-mono text-[13px] font-semibold">{formatRib(b.rib)}</p>
                    <CopyRib text={b.rib.replace(/\s/g, "")} label={t.copyRef} done={t.copied} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <footer data-pdf-block className="mt-8 space-y-1 border-t border-neutral-200 pt-4 text-xs leading-relaxed text-neutral-500">
        <p>{fill(t.paymentTerms, { days: INVOICE_DUE_DAYS, number: inv.number })}</p>
        <p>{t.commissionNote}</p>
      </footer>
    </article>
  );
}
