import type { Locale } from "@/lib/i18n";
import { INVOICE_DUE_DAYS } from "@/lib/invoice-config";
import { dateLocale } from "./dash-ui";

export type InvoiceStatus = "issued" | "paid";

export type InvoiceSummary = {
  id: string; number: string; period_start: string; bookings_count: number; amount: number;
  status: InvoiceStatus; issued_at: string; paid_at: string | null;
  /** When the agency said it had paid, while the admin has not confirmed it yet. */
  declared_at: string | null;
  /** Only the admin's list joins the agency. */
  agencies?: { name: string; logo_url: string | null } | null;
};

export type InvoiceItem = {
  ref: string; make: string | null; model: string | null; year: number | null; renter: string | null;
  date_from: string; date_to: string; days: number; price_per_day: number; total_price: number; rate: number; commission: number;
};

export type InvoiceDetailData = InvoiceSummary & {
  agency: { name: string; city: string | null; address: string | null; phone: string | null; email: string | null; registration_number: string | null; logo_url: string | null };
  items: InvoiceItem[];
};

/** "June 2026": the month an invoice covers. */
export const monthLabel = (iso: string | Date, lang: Locale) =>
  new Date(iso).toLocaleDateString(dateLocale(lang), { month: "long", year: "numeric" });

/** The first day of a month as the database wants it (2026-06-01). */
export const monthIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;

export const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);

/** The day an invoice has to be paid by. */
export const dueDateOf = (issuedAt: string) => {
  const d = new Date(issuedAt);
  d.setDate(d.getDate() + INVOICE_DUE_DAYS);
  return d;
};

/** Unpaid and past its due date, judged at the moment given. */
export const isOverdue = (inv: Pick<InvoiceSummary, "status" | "issued_at">, now: number) => inv.status === "issued" && dueDateOf(inv.issued_at).getTime() < now;

/** Invoices grouped by the year they cover, newest first. */
export function byYear<T extends { period_start: string }>(list: T[]): { year: string; items: T[] }[] {
  const groups: { year: string; items: T[] }[] = [];
  for (const inv of list) {
    const year = inv.period_start.slice(0, 4);
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(inv); else groups.push({ year, items: [inv] });
  }
  return groups;
}

export const sumOf = (rows: { amount: number }[]) => rows.reduce((total, r) => total + Number(r.amount), 0);

/** The agency says it paid; the admin has not confirmed yet. */
export const isDeclared = (inv: Pick<InvoiceSummary, "status" | "declared_at">) => inv.status === "issued" && !!inv.declared_at;
