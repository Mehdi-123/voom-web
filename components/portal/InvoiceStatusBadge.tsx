"use client";

import { useDash } from "./DashContext";
import { type InvoiceStatus } from "./invoices";

/** Green once paid, blue while the admin checks the transfer, amber while it is still to pay, red when the due date has passed. */
export function InvoiceStatusBadge({ status, overdue, declared }: { status: InvoiceStatus; overdue?: boolean; declared?: boolean }) {
  const { dict } = useDash();
  const t = dict.dash.invoices;
  const tone = status === "paid" ? "bg-go/15 text-go" : declared ? "bg-info/15 text-info" : overdue ? "bg-danger/15 text-danger" : "bg-warn/15 text-warn";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${tone}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {status === "paid" ? t.paid : declared ? t.verifying : overdue ? t.overdue : t.issued}
    </span>
  );
}
