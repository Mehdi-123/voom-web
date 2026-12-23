"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Empty, Initial, Loading, PageHeader, StatusBadge, shortDate } from "./dash-ui";
import WaitChip from "./WaitChip";

type Kind = "agencies" | "customers";
type Status = "pending" | "approved" | "rejected";
/** `city` is the second line under the name; `detail` is the registration number or the phone */
type Row = { id: string; name: string; city: string; detail: string; since: string; photo: string | null };

const STATUSES: Status[] = ["pending", "approved", "rejected"];
const GRID = "grid grid-cols-[1fr_auto] items-center gap-x-4 sm:grid-cols-[2.2fr_1.4fr_1fr_auto]";

/** The admin's list of agencies or customers waiting for a decision (oldest first, so nobody waits forever). */
export default function ReviewQueue() {
  const { role } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash.review;
  const params = useSearchParams();
  const [kind, setKind] = useState<Kind>(params.get("kind") === "customers" ? "customers" : "agencies");
  const [status, setStatus] = useState<Status>("pending");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [counts, setCounts] = useState<Record<Kind, number> | null>(null);
  const [now] = useState(() => Date.now());

  // How many are waiting in each list, for the tabs
  useEffect(() => {
    if (role !== "admin") return;
    Promise.all([
      sb.from("agencies").select("id", { count: "exact", head: true }).eq("approval_status", "pending"),
      sb.from("customer_documents").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    ]).then(([a, c]) => setCounts({ agencies: a.count ?? 0, customers: c.count ?? 0 }));
  }, [role]);

  useEffect(() => {
    if (role !== "admin") return;
    let current = true;
    const load = async () => {
      const asc = status === "pending";
      if (kind === "agencies") {
        const { data } = await sb.from("agencies").select("id, name, city, registration_number, created_at, logo_url").eq("approval_status", status).order("created_at", { ascending: asc });
        if (current) setRows((data ?? []).map((a) => ({ id: a.id, name: a.name, city: a.city ?? "", detail: a.registration_number ?? "", since: a.created_at, photo: (a as { logo_url?: string | null }).logo_url ?? null })));
      } else {
        const { data } = await sb.from("customer_documents").select("user_id, submitted_at, profiles(name, phone, avatar_url)").eq("status", status).order("submitted_at", { ascending: asc });
        const list = (data ?? []) as unknown as { user_id: string; submitted_at: string; profiles: { name: string | null; phone: string | null; avatar_url: string | null } | null }[];
        if (current) setRows(list.map((c) => ({ id: c.user_id, name: c.profiles?.name ?? "—", city: "", detail: c.profiles?.phone ?? "", since: c.submitted_at, photo: c.profiles?.avatar_url ?? null })));
      }
    };
    load();
    return () => { current = false; };
  }, [kind, status, role]);

  if (role !== "admin") return <p className="text-fg/70">{t.notAdmin}</p>;

  const label = "text-xs font-bold uppercase tracking-wider text-fg/55";

  return (
    <>
      <PageHeader title={t.title} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-fg/10">
        <div role="tablist" className="flex gap-6">
          {(["agencies", "customers"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setRows(null); setKind(k); }}
              className={`-mb-px flex items-center gap-2 border-b-[3px] py-3 text-base font-bold transition-colors ${kind === k ? "border-volt text-fg" : "border-transparent text-fg/50 hover:text-fg/80"}`}>
              {t[k]}
              {counts ? <span className={`rounded-full px-2 py-0.5 text-xs ${kind === k ? "bg-volt/20 text-volt-soft" : "bg-fg/10 text-fg/55"}`}>{counts[k]}</span> : null}
            </button>
          ))}
        </div>
        <div className="mb-2 flex rounded-full border border-fg/12 bg-fg/[0.04] p-1">
          {STATUSES.map((s) => (
            <button key={s} type="button" onClick={() => { setRows(null); setStatus(s); }} className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${status === s ? "bg-fg text-page" : "text-fg/65 hover:text-fg"}`}>{t[s]}</button>
          ))}
        </div>
      </div>

      {rows === null ? <Loading /> : rows.length === 0 ? <Empty>{t.empty}</Empty> : (
        <div className="glass overflow-hidden rounded-3xl">
          <div className={`${GRID} hidden px-6 py-3.5 sm:grid`}>
            <span className={label}>{kind === "agencies" ? t.agency : t.customer}</span>
            <span className={label}>{kind === "agencies" ? t.registration : t.phone}</span>
            <span className={label}>{status === "pending" ? t.waiting : t.status}</span>
            <span className="w-24" />
          </div>
          {rows.map((r) => (
            <Link key={r.id} href={`/${lang}/dashboard/review/${kind === "agencies" ? "agency" : "customer"}/${r.id}`} className={`${GRID} border-t border-fg/10 px-6 py-4 transition-colors hover:bg-fg/[0.05]`}>
              <span className="flex min-w-0 items-center gap-3.5">
                <Initial name={r.name} src={r.photo} className="h-11 w-11 text-lg" />
                <span className="min-w-0">
                  <span className="block truncate font-bold">{r.name}</span>
                  <span className="block truncate text-sm text-fg/55">{r.city || r.detail || shortDate(r.since, lang)}</span>
                </span>
              </span>
              <span className="hidden truncate text-sm sm:block" dir="ltr">{r.detail}</span>
              <span className="hidden sm:block">
                {status === "pending" ? <WaitChip since={r.since} now={now} /> : <StatusBadge status={status} label={t[status]} />}
              </span>
              <span className="w-24 rounded-xl bg-volt/15 px-3.5 py-2 text-center text-sm font-bold text-volt-soft">{dict.dash.overview.review}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
