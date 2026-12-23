"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { fill } from "@/lib/i18n";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import { CheckIcon, DownloadIcon, UndoIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Empty, Loading, dateLocale } from "./dash-ui";
import { CopyButton, InvoiceButton } from "./InvoiceParts";
import InvoiceDocument from "./InvoiceDocument";
import { InvoiceDetailData, dueDateOf, isDeclared, isOverdue } from "./invoices";

/** One invoice, laid out as a document. It downloads as a PDF. The agency can say it paid; the admin confirms. */
export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const { role } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash.invoices;
  const admin = role === "admin";
  const [inv, setInv] = useState<InvoiceDetailData | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdfState, setPdfState] = useState<"idle" | "working" | "failed">("idle");
  const [now] = useState(() => Date.now());
  const sheet = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await sb.rpc("invoice_detail", { p_invoice_id: id });
    setFailed(!!error || !data);
    if (!error && data) setInv(data as InvoiceDetailData);
  }, [id]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  /** Runs one of the invoice's actions, then reads the invoice again. */
  const act = async (name: string, args: Record<string, unknown>) => {
    setBusy(true);
    await sb.rpc(name, { p_invoice_id: id, ...args });
    setBusy(false);
    load();
  };

  const download = async () => {
    const paper = sheet.current?.firstElementChild as HTMLElement | null;
    if (!paper || !inv) return;
    setPdfState("working");
    try {
      await downloadInvoicePdf(paper, `${inv.number}.pdf`);
      setPdfState("idle");
    } catch {
      setPdfState("failed");
    }
  };

  if (failed) return <Empty>{t.loadFailed}</Empty>;
  if (!inv) return <Loading />;

  const day = (d: Date | string) => new Date(d).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "long", year: "numeric" });
  const paid = inv.status === "paid";
  const declared = isDeclared(inv);
  const late = !declared && isOverdue(inv, now);
  const due = dueDateOf(inv.issued_at);
  const dot = paid ? "bg-go" : declared ? "bg-info" : late ? "bg-danger" : "bg-volt";
  const title = paid ? fill(t.paidOnTitle, { date: day(inv.paid_at ?? inv.issued_at) }) : declared ? fill(t.declaredTitle, { date: day(inv.declared_at!) }) : late ? fill(t.overdueSince, { date: day(due) }) : t.awaitingPayment;
  // Where the invoice is on its way: issued, due, then paid (or being verified)
  const steps: { label: string; date: string; reached: boolean; tone: string }[] = [
    { label: t.issueDate, date: day(inv.issued_at), reached: true, tone: dot },
    { label: t.dueDate, date: day(due), reached: paid || late, tone: late ? "bg-danger" : dot },
    declared
      ? { label: t.verifying, date: day(inv.declared_at!), reached: true, tone: "bg-info" }
      : { label: t.paid, date: paid ? day(inv.paid_at ?? inv.issued_at) : "—", reached: paid, tone: "bg-go" },
  ];
  const card = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href={`/${lang}/dashboard/invoices`} className="inline-flex items-center gap-2 text-sm font-bold text-volt-soft hover:underline"><span aria-hidden className="rtl:rotate-180">←</span>{t.title}</Link>

      {/* Where it stands, and what to do about it */}
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-fg/50">{t.status}</p>
            <p className="font-display mt-1.5 flex items-center gap-3 text-2xl font-extrabold leading-tight tracking-tight">
              <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${dot}`} />
              {title}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {admin && declared ? (
              <>
                <InvoiceButton variant="success" loading={busy} icon={<CheckIcon />} onClick={() => act("admin_set_invoice_paid", { p_paid: true })}>{t.confirmPayment}</InvoiceButton>
                <InvoiceButton variant="soft" disabled={busy} icon={<UndoIcon />} onClick={() => act("admin_reject_payment", {})}>{t.notReceived}</InvoiceButton>
              </>
            ) : admin ? (
              <InvoiceButton variant={paid ? "soft" : "success"} loading={busy} icon={paid ? <UndoIcon /> : <CheckIcon />} onClick={() => act("admin_set_invoice_paid", { p_paid: !paid })}>{paid ? t.markUnpaid : t.markPaid}</InvoiceButton>
            ) : !paid ? (
              declared
                ? <InvoiceButton variant="soft" loading={busy} icon={<UndoIcon />} onClick={() => act("agency_declare_payment", { p_declared: false })}>{t.undoDeclare}</InvoiceButton>
                : <InvoiceButton variant="success" loading={busy} icon={<CheckIcon />} onClick={() => act("agency_declare_payment", { p_declared: true })}>{t.iPaid}</InvoiceButton>
            ) : null}
            <InvoiceButton variant="primary" loading={pdfState === "working"} icon={<DownloadIcon />} onClick={download}>{t.download}</InvoiceButton>
          </div>
        </div>
        {pdfState === "failed" ? <p role="alert" className="mt-3 text-sm font-semibold text-danger">{t.pdfFailed}</p> : null}

        <ol className="mt-7 grid grid-cols-3 gap-3">
          {steps.map((step, i) => (
            <li key={step.label}>
              <div className="flex items-center gap-2">
                <span aria-hidden className={`h-3.5 w-3.5 shrink-0 rounded-full ${step.reached ? step.tone : "ring-2 ring-inset ring-fg/25"}`} />
                {i < steps.length - 1 ? <span aria-hidden className={`h-0.5 flex-1 rounded-full ${steps[i + 1].reached ? step.tone : "bg-fg/15"}`} /> : null}
              </div>
              <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-fg/50">{step.label}</p>
              <p className={`mt-0.5 text-sm font-semibold ${step.reached ? "" : "text-fg/55"}`}>{step.date}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* The agency said it paid: waiting for the admin */}
      {declared ? (
        <section className={card}>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-fg/50">{t.declaredCardTitle}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fg/65">{admin ? fill(t.declaredAdmin, { agency: inv.agency.name, date: day(inv.declared_at!) }) : t.declaredHint}</p>
        </section>
      ) : null}

      {/* How to pay */}
      {!admin && !paid && !declared ? (
        <section className={card}>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-fg/50">{t.howTo}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fg/65">{fill(t.payHint, { number: inv.number })}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-fg/55">{t.reference}</span>
            <span className="font-mono font-bold">{inv.number}</span>
            <CopyButton text={inv.number} label={t.copyRef} done={t.copied} />
          </div>
        </section>
      ) : null}

      <div ref={sheet}><InvoiceDocument inv={inv} lang={lang} dict={dict} /></div>
    </div>
  );
}
