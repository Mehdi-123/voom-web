"use client";

import { fill } from "@/lib/i18n";
import { useDash } from "./DashContext";

const HOUR = 3_600_000;

/** "3h", "2d" or "<1h": how long something has waited, in the dashboard's language. */
export function useDuration() {
  const t = useDash().dict.dash.overview;
  return (hours: number) => (hours < 1 ? t.underHour : hours < 24 ? fill(t.waitHours, { n: Math.floor(hours) }) : fill(t.waitDays, { n: Math.floor(hours / 24) }));
}

/** How long a request has waited, coloured by how urgent it is: green under a day, amber up to three days, red after. */
export default function WaitChip({ since, now }: { since: string; now: number }) {
  const duration = useDuration();
  const hours = Math.max(0, (now - new Date(since).getTime()) / HOUR);
  const tone = hours < 24 ? "bg-go/15 text-go" : hours < 72 ? "bg-warn/15 text-warn" : "bg-danger/15 text-danger";
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${tone}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{duration(hours)}</span>;
}
