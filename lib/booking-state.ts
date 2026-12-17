import { sb } from "./supabase-browser";

export const dayStart = (iso: string) => { const d = new Date(iso); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** A request nobody answered before its pickup day: the database expires it, and until then it is shown as expired and can no longer be answered. */
export const isOverdue = (status: string, dateFrom: string, today: number) => status === "pending" && dayStart(dateFrom) < today;

/** The status to show: "expired" for an overdue request, the real one otherwise. */
export const shownStatus = (status: string, dateFrom: string, today: number) => (isOverdue(status, dateFrom, today) ? "expired" : status);

/** Asks the database to close what ran out of time (expired requests, finished rentals) before a page reads the bookings. Never fails the page. */
export async function expireOverdue() {
  try { await sb.rpc("expire_overdue_bookings"); } catch { /* not installed yet, or offline: the page still works */ }
}

/** The start of today, for the comparisons above. */
export const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** After this hour (local time) a rental can no longer start the same day. */
export const LAST_PICKUP_HOUR = 16;

/** The first day a rental can start, as yyyy-mm-dd: today until 18:00, tomorrow after. */
export function earliestPickup(now: Date = new Date()): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (now.getHours() >= LAST_PICKUP_HOUR ? 1 : 0));
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

/** What a booking means today: its pickup day, its return day, or a rental still going. Nothing for one that is over, cancelled or not today. */
export function todayRole(status: string, dateFrom: string, dateTo: string, today: number): "pickup" | "return" | "ongoing" | "request" | null {
  if (!["pending", "confirmed", "active"].includes(status)) return null;
  const from = dayStart(dateFrom), to = dayStart(dateTo);
  if (today < from || today > to) return null;
  if (status === "pending") return from === today ? "request" : null;
  if (status === "active") return to === today ? "return" : "ongoing";
  return from === today ? "pickup" : to === today ? "return" : "ongoing";
}

export type DayRole = "request" | "pickup" | "return" | "ongoing" | "closed";

/**
 * What a booking is on any given day, for the agenda: a request to answer, the car going out, coming back, or away on a rental.
 * Cancelled, no-show and expired ones are not part of the day, unless `withClosed` is set (the page is looking at exactly those): they then sit on their pickup day.
 */
export function dayRole(status: string, dateFrom: string, dateTo: string, day: number, today: number, withClosed = false): DayRole | null {
  const from = dayStart(dateFrom), to = dayStart(dateTo);
  if (isOverdue(status, dateFrom, today) || status === "cancelled" || status === "no_show") return withClosed && from === day ? "closed" : null;
  if (!["pending", "confirmed", "active", "completed"].includes(status)) return null;
  if (day < from || day > to) return null;
  if (status === "pending") return from === day ? "request" : null;
  return from === day ? "pickup" : to === day ? "return" : "ongoing";
}

/** How a booking that did not go through ended, and at which step of the progress it stopped (1: before it was confirmed, 2: after). */
export type StopKind = "expired" | "declined" | "agency" | "customer";
export function stopKind(shown: string, by: string | null | undefined, reason: string | null | undefined): StopKind {
  if (shown === "expired" || by === "system") return "expired";
  if (reason === "agency_declined") return "declined";
  return by === "customer" ? "customer" : "agency";
}
/** A renter who cancels, a request that expires or is declined stop at the second step; only an agency cancelling stops after it was confirmed. */
export const stopStep = (kind: StopKind) => (kind === "agency" ? 2 : 1);
