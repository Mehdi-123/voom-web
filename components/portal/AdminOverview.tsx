"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase-browser";
import { useDash } from "./DashContext";
import { Initial, Loading, PageHeader } from "./dash-ui";
import WaitChip, { useDuration } from "./WaitChip";
import { fill } from "@/lib/i18n";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Kind = "agencies" | "customers";
type Item = { kind: Kind; id: string; name: string; since: string; /** City and registration number, or phone */ line?: string; photo?: string | null };
type Event = Item & { type: "new" | "approved" | "rejected"; at: string };
type Overview = {
  waiting: number;
  byKind: Record<Kind, number>;
  /** The requests waiting, oldest first */
  queue: Item[];
  approvedWeek: number;
  approvedPrevWeek: number;
  avgHours: number | null;
  oldest: Item | null;
  activity: Event[];
  /** When the numbers were read, so the page's "x ago" stays consistent */
  now: number;
};

type AgencyRow = { id: string; name: string; city?: string | null; registration_number?: string | null; logo_url?: string | null; created_at: string; approval_status?: string; reviewed_at?: string };
type CustomerRow = { user_id: string; submitted_at: string; status?: string; reviewed_at?: string; profiles: { name: string | null; phone?: string | null; avatar_url?: string | null } | null };

/** Same numbers as the app's admin home: what waits, how fast it is handled, and what just happened. */
async function loadOverview(): Promise<Overview> {
  const since = new Date(Date.now() - 14 * DAY).toISOString();
  const [aPending, aDone, cPending, cDone] = await Promise.all([
    sb.from("agencies").select("id, name, city, registration_number, logo_url, created_at").eq("approval_status", "pending"),
    sb.from("agencies").select("id, name, approval_status, created_at, reviewed_at").neq("approval_status", "pending").gte("reviewed_at", since),
    sb.from("customer_documents").select("user_id, submitted_at, profiles(name, phone, avatar_url)").eq("status", "pending"),
    sb.from("customer_documents").select("user_id, status, submitted_at, reviewed_at, profiles(name)").neq("status", "pending").gte("reviewed_at", since),
  ]);
  const aP = (aPending.data ?? []) as AgencyRow[];
  const aD = ((aDone.data ?? []) as AgencyRow[]).filter((r) => r.reviewed_at);
  const cP = (cPending.data ?? []) as unknown as CustomerRow[];
  const cD = ((cDone.data ?? []) as unknown as CustomerRow[]).filter((r) => r.reviewed_at);

  const pending: Item[] = [
    ...aP.map((r) => ({ kind: "agencies" as const, id: r.id, name: r.name, since: r.created_at, line: [r.city, r.registration_number].filter(Boolean).join(" · "), photo: r.logo_url ?? null })),
    ...cP.map((r) => ({ kind: "customers" as const, id: r.user_id, name: r.profiles?.name ?? "—", since: r.submitted_at, line: r.profiles?.phone ?? "", photo: r.profiles?.avatar_url ?? null })),
  ].sort((a, b) => a.since.localeCompare(b.since));

  const reviewed = [
    ...aD.map((r) => ({ kind: "agencies" as const, id: r.id, name: r.name, since: r.created_at, status: r.approval_status as "approved" | "rejected", reviewedAt: r.reviewed_at! })),
    ...cD.map((r) => ({ kind: "customers" as const, id: r.user_id, name: r.profiles?.name ?? "—", since: r.submitted_at, status: r.status as "approved" | "rejected", reviewedAt: r.reviewed_at! })),
  ];

  const now = Date.now();
  const week = reviewed.filter((r) => now - new Date(r.reviewedAt).getTime() < 7 * DAY);
  const prev = reviewed.filter((r) => now - new Date(r.reviewedAt).getTime() >= 7 * DAY);
  const hours = week.map((r) => Math.max(0, new Date(r.reviewedAt).getTime() - new Date(r.since).getTime()) / HOUR);

  const activity: Event[] = [
    ...pending.map((p) => ({ ...p, type: "new" as const, at: p.since })),
    ...reviewed.map((r) => ({ kind: r.kind, id: r.id, name: r.name, since: r.since, type: r.status, at: r.reviewedAt })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);

  return {
    waiting: pending.length,
    byKind: { agencies: pending.filter((p) => p.kind === "agencies").length, customers: pending.filter((p) => p.kind === "customers").length },
    queue: pending,
    approvedWeek: week.filter((r) => r.status === "approved").length,
    approvedPrevWeek: prev.filter((r) => r.status === "approved").length,
    avgHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null,
    oldest: pending[0] ?? null,
    activity,
    now,
  };
}

const CHECK = "m5 12.5 4.5 4.5L19 7.5";
const SHOWN = 5;

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const HOURGLASS = "M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9";
const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2";
const PEOPLE = "M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 6.6";

function Stat({ label, value, hint, icon, tone = "text-fg/55" }: { label: string; value: string; hint: string; icon: string; tone?: string }) {
  return (
    <div className="glass min-w-0 rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-fg/55">{label}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-volt/15 text-volt-soft"><Icon d={icon} /></span>
      </div>
      <p className="font-display mt-3 truncate text-4xl font-extrabold tracking-tight">{value}</p>
      <p className={`mt-1 truncate text-sm font-semibold ${tone}`}>{hint}</p>
    </div>
  );
}

export default function AdminOverview() {
  const { lang, dict } = useDash();
  const t = dict.dash.overview;
  const duration = useDuration();
  const [data, setData] = useState<Overview | null>(null);

  useEffect(() => { loadOverview().then(setData); }, []);

  if (!data) return <Loading />;

  const ago = (iso: string) => { const h = Math.max(0, (data.now - new Date(iso).getTime()) / HOUR); return h < 1 ? t.justNow : duration(h); };
  const link = (item: Item) => `/${lang}/dashboard/review/${item.kind === "agencies" ? "agency" : "customer"}/${item.id}`;
  const diff = data.approvedWeek - data.approvedPrevWeek;
  const waitedHours = data.oldest ? (data.now - new Date(data.oldest.since).getTime()) / HOUR : 0;
  const dot = { approved: "bg-go", rejected: "bg-danger", new: "bg-volt" } as const;
  const text = (e: Event) => fill(e.type === "approved" ? t.evApproved : e.type === "rejected" ? t.evRejected : t.evNew, { name: e.name });
  const bigger: Kind = data.byKind.customers > data.byKind.agencies ? "customers" : "agencies";
  const eyebrow = "text-xs font-bold uppercase tracking-wider text-fg/55";

  return (
    <>
      <PageHeader title={t.adminTitle} subtitle={t.adminSubtitle} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t.waitingForReview} value={String(data.waiting)} hint={`${data.byKind.agencies} ${t.agencies.toLowerCase()} · ${data.byKind.customers} ${t.customers.toLowerCase()}`} icon={HOURGLASS} />
        <Stat label={t.oldestWait} value={data.oldest ? duration(waitedHours) : "—"} hint={data.oldest?.name ?? t.allClear} icon={CLOCK} tone={waitedHours >= 72 ? "text-danger" : waitedHours >= 24 ? "text-warn" : "text-fg/55"} />
        <Stat label={t.approvedWeek} value={String(data.approvedWeek)} hint={fill(t.vsLastWeek, { diff: `${diff >= 0 ? "+" : ""}${diff}` })} icon={CHECK} tone={diff >= 0 ? "text-go" : "text-danger"} />
        <Stat label={t.avgReview} value={data.avgHours === null ? "—" : duration(data.avgHours)} hint={t.target} icon={PEOPLE} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className="glass rounded-3xl p-6">
          <h2 className={eyebrow}>{t.needsDecision}</h2>
          {data.queue.length === 0 ? (
            <p className="mt-6 pb-4 text-center text-fg/55">{t.allClear}</p>
          ) : (
            <>
              <ul className="mt-3">
                {data.queue.slice(0, SHOWN).map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 border-t border-fg/10 py-3 first:border-t-0">
                    <Initial name={item.name} src={item.photo} className="h-10 w-10 text-base" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{item.name}</p>
                      <p className="truncate text-xs text-fg/55">{item.line || (item.kind === "agencies" ? t.agencies : t.customers)}</p>
                    </div>
                    <WaitChip since={item.since} now={data.now} />
                    <Link href={link(item)} className="shrink-0 rounded-xl bg-volt/15 px-3.5 py-2 text-sm font-bold text-volt-soft transition-colors hover:bg-volt/25">{t.review}</Link>
                  </li>
                ))}
              </ul>
              <Link href={`/${lang}/dashboard/review?kind=${bigger}`} className="mt-1 block border-t border-fg/10 pt-4 text-sm font-bold text-volt-soft hover:underline">{fill(t.seeAllQueue, { n: data.waiting })} <span aria-hidden className="rtl:hidden">→</span><span aria-hidden className="hidden rtl:inline">←</span></Link>
            </>
          )}
        </section>

        <section className="glass rounded-3xl p-6">
          <h2 className={eyebrow}>{t.recentActivity}</h2>
          {data.activity.length === 0 ? (
            <p className="mt-6 pb-4 text-center text-fg/55">{t.nothingHere}</p>
          ) : (
            <ul className="mt-3">
              {data.activity.map((e) => (
                <li key={`${e.kind}-${e.id}-${e.type}-${e.at}`} className="border-t border-fg/10 first:border-t-0">
                  <Link href={link(e)} className="flex items-center gap-3 py-3 transition-colors hover:text-volt-soft">
                    <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot[e.type]}`} />
                    <span className="min-w-0 flex-1 truncate text-sm">{text(e)}</span>
                    <span className="shrink-0 text-xs text-fg/45">{ago(e.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
