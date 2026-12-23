"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { BoltIcon, CheckIcon, CoinsIcon, ReceiptIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Empty, Initial, Loading, PageHeader, Stat } from "./dash-ui";
import { GhostButton, PrimaryButton } from "./ui";
import { FilterChips, InvoiceButton, InvoiceRow } from "./InvoiceParts";
import { addMonths, byYear, firstOfMonth, InvoiceSummary, isDeclared, isOverdue, monthIso, monthLabel, sumOf } from "./invoices";

type Due = { agency_id: string; name: string; city: string | null; logo_url: string | null; bookings_count: number; amount: number };
type Filter = "all" | "issued" | "paid";

const card = "rounded-3xl border border-fg/10 bg-night";

/** The agency's own invoices: what is left to pay, then every invoice by year. */
function AgencyInvoices() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash.invoices;
  const [list, setList] = useState<InvoiceSummary[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (!agency) return;
    sb.from("invoices").select("id, number, period_start, bookings_count, amount, status, issued_at, paid_at, declared_at").eq("agency_id", agency.id).order("period_start", { ascending: false })
      .then(({ data }) => setList((data ?? []) as InvoiceSummary[]));
  }, [agency]);

  if (!list) return <Loading />;
  const owing = list.filter((i) => i.status === "issued");
  const paid = list.filter((i) => i.status === "paid");
  const late = owing.some((i) => !isDeclared(i) && isOverdue(i, now));
  const shown = list.filter((i) => filter === "all" || i.status === filter);

  return (
    <>
      <PageHeader title={t.title} subtitle={t.agencySubtitle} />
      {list.length === 0 ? <Empty>{t.empty}</Empty> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat tone={owing.length ? "accent" : "good"} label={owing.length ? t.toPay : t.allPaid} value={formatPrice(sumOf(owing), lang)} icon={owing.length ? <CoinsIcon className="h-5 w-5" /> : <CheckIcon className="h-5 w-5" />}
              hint={owing.length ? `${fill(t.invoicesCount, { n: owing.length })}${late ? ` · ${t.overdue}` : ""}` : t.allPaidSub} />
            <Stat label={t.paid} value={formatPrice(sumOf(paid), lang)} icon={<CheckIcon className="h-5 w-5" />} hint={fill(t.invoicesPaid, { n: paid.length })} />
            <Stat label={t.title} value={String(list.length)} icon={<ReceiptIcon className="h-5 w-5" />} />
          </div>

          <FilterChips value={filter} onChange={setFilter} options={[["all", t.filterAll], ["issued", t.issued], ["paid", t.paid]]} />

          {shown.length === 0 ? <Empty>{t.nothingHere}</Empty> : byYear(shown).map((g) => (
            <section key={g.year}>
              <h2 className="mb-3 px-1 text-xs font-bold uppercase tracking-wider text-fg/55">{g.year}</h2>
              <div className={`${card} divide-y divide-fg/10 overflow-hidden`}>{g.items.map((inv) => <InvoiceRow key={inv.id} inv={inv} now={now} />)}</div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** The admin's billing desk: pick a month, see what is billed and collected, follow each invoice. Invoices are issued by themselves; "Issue now" catches up a missed month. */
function AdminInvoices() {
  const { lang, dict } = useDash();
  const t = dict.dash.invoices;
  const last = addMonths(firstOfMonth(new Date()), -1);
  const [month, setMonth] = useState(last);
  const [due, setDue] = useState<Due[] | null>(null);
  const [issued, setIssued] = useState<InvoiceSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => Date.now());

  const load = useCallback(async (m: Date) => {
    const [preview, list] = await Promise.all([
      sb.rpc("admin_invoice_preview", { p_month: monthIso(m) }),
      sb.from("invoices").select("id, number, period_start, bookings_count, amount, status, issued_at, paid_at, declared_at, agencies(name, logo_url)").eq("period_start", monthIso(m)).order("number"),
    ]);
    setFailed(!!preview.error || !!list.error);
    setDue(preview.error ? [] : (preview.data as Due[]));
    setIssued(list.error ? [] : (list.data as unknown as InvoiceSummary[]));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDue(null);
    load(month);
  }, [load, month]);

  const issue = async () => {
    setBusy(true);
    const { error: err } = await sb.rpc("admin_issue_invoices", { p_month: monthIso(month) });
    setBusy(false);
    setConfirming(false);
    setError(!!err);
    load(month);
  };

  const unpaid = issued.filter((i) => i.status === "issued");
  const collected = issued.filter((i) => i.status === "paid");
  const shown = issued.filter((i) => filter === "all" || i.status === filter);
  const arrow = "flex h-11 w-11 items-center justify-center rounded-full bg-fg/10 text-xl transition-colors hover:bg-fg/20 disabled:opacity-25 disabled:hover:bg-fg/10 rtl:rotate-180";

  return (
    <>
      <PageHeader title={t.adminTitle} subtitle={`${t.adminSubtitle} ${t.autoNote}.`} />
      <div className={`${card} mb-6 flex w-full max-w-sm items-center justify-between p-2`}>
        <button type="button" aria-label="‹" onClick={() => setMonth(addMonths(month, -1))} className={arrow}>‹</button>
        <span className="text-center">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-fg/50">{t.period}</span>
          <span className="font-display text-lg font-extrabold capitalize">{monthLabel(month, lang)}</span>
        </span>
        <button type="button" aria-label="›" disabled={month >= last} onClick={() => setMonth(addMonths(month, 1))} className={arrow}>›</button>
      </div>

      {!due ? <Loading /> : failed ? <Empty>{t.loadFailed}</Empty> : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat tone="accent" label={t.toCollect} value={formatPrice(sumOf(unpaid), lang)} icon={<CoinsIcon className="h-5 w-5" />} hint={fill(t.invoicesCount, { n: unpaid.length })} />
            <Stat label={t.toIssue} value={formatPrice(sumOf(due), lang)} icon={<BoltIcon className="h-5 w-5" />} hint={fill(t.agenciesCount, { n: due.length })} />
            <Stat label={t.issuedTitle} value={formatPrice(sumOf(issued), lang)} icon={<ReceiptIcon className="h-5 w-5" />} hint={fill(t.invoicesIssued, { n: issued.length })} />
            <Stat tone="good" label={t.collected} value={formatPrice(sumOf(collected), lang)} icon={<CheckIcon className="h-5 w-5" />} hint={fill(t.invoicesPaid, { n: collected.length })} />
          </div>

          {due.length > 0 ? (
            <section>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-fg/60">{t.toIssue}</h2>
              <div className={`${card} divide-y divide-fg/10 overflow-hidden`}>
                {due.map((d) => (
                  <div key={d.agency_id} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                    <Initial name={d.name} src={d.logo_url} className="h-11 w-11 text-base" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{d.name}</span>
                      <span className="block text-xs text-fg/55">{fill(t.bookingsCount, { n: d.bookings_count })}</span>
                    </span>
                    <span className="font-display shrink-0 font-extrabold">{formatPrice(d.amount, lang)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4"><InvoiceButton variant="primary" icon={<BoltIcon />} onClick={() => setConfirming(true)}>{fill(t.issueNow, { n: due.length })}</InvoiceButton></div>
              {error ? <p role="alert" className="mt-3 text-sm font-semibold text-danger">{t.issueFailed}</p> : null}
              <p className="mt-4 max-w-xl text-xs leading-relaxed text-fg/50">{t.adminHint} {t.rule}</p>
            </section>
          ) : null}

          {issued.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{t.issuedTitle}</h2>
              <FilterChips value={filter} onChange={setFilter} options={[["all", t.filterAll], ["issued", t.issued], ["paid", t.paid]]} />
              {shown.length === 0 ? <Empty>{t.nothingHere}</Empty> : <div className={`${card} divide-y divide-fg/10 overflow-hidden`}>{shown.map((inv) => <InvoiceRow key={inv.id} inv={inv} admin now={now} />)}</div>}
            </section>
          ) : null}

          {due.length === 0 && issued.length === 0 ? <Empty>{t.adminEmpty}</Empty> : null}
        </div>
      )}

      {confirming ? (
        <div role="dialog" aria-modal="true" aria-labelledby="issue-title" className="scrim menu-in fixed inset-0 z-[60] flex items-center justify-center px-5" onClick={() => !busy && setConfirming(false)}>
          <div className="w-full max-w-sm">
            <div className="night rounded-[2rem] border border-fg/10 p-8 text-center text-fg shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-volt/20 text-volt-soft"><ReceiptIcon className="h-6 w-6" /></span>
              <h2 id="issue-title" className="font-display mt-5 text-2xl font-extrabold">{fill(t.confirmTitle, { month: monthLabel(month, lang) })}</h2>
              <p className="mt-2 text-fg/60">{fill(t.confirmText, { n: due?.length ?? 0, amount: formatPrice(sumOf(due ?? []), lang) })}</p>
              <div className="mt-7 flex flex-col gap-3">
                <PrimaryButton type="button" loading={busy} onClick={issue}>{t.confirmIssue}</PrimaryButton>
                <GhostButton type="button" disabled={busy} onClick={() => setConfirming(false)} className="w-full">{dict.dash.common.cancel}</GhostButton>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function InvoicesView() {
  const { role } = useAuth();
  return role === "admin" ? <AdminInvoices /> : <AgencyInvoices />;
}
