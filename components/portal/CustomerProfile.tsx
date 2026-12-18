"use client";

import { ReactNode, useEffect, useState } from "react";
import { AlertIcon, CheckIcon, CloseIcon } from "@/components/Icons";
import { useParams, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { useDash } from "./DashContext";
import { Initial, Loading, StandingShield, Stars, shortDate } from "./dash-ui";
import { ProfilePage, StrikeMeter } from "./ProfileParts";

type Review = { rating: number; comment: string | null; created_at: string; agency_name: string | null; agency_city: string | null; agency_logo?: string | null; is_mine: boolean };
type Profile = { name: string | null; avatar_url: string | null; member_since: string | null; strike_count: number; completed_rentals: number; no_shows: number; review_count: number; rating: number; reviews: Review[] };

/** What agencies know about a customer who booked with them: reliability numbers and the reviews other agencies left. */
export default function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lang, dict } = useDash();
  const t = dict.dash.customer;
  const [data, setData] = useState<Profile | null | undefined>(undefined);

  useEffect(() => {
    sb.rpc("customer_profile_for_agency", { p_customer_id: id }).then(({ data: d, error }) => setData(error || !d ? null : (d as Profile)));
  }, [id]);

  if (data === undefined) return <Loading />;
  if (data === null) return <p className="text-fg/70">{t.notAllowed}</p>;

  // One line that tells an agency what to expect from this renter
  const verdict = data.strike_count >= 2
    ? { title: t.verdictRisk, text: t.verdictRiskText, tone: "bg-danger/10 text-danger", mark: "cross" as const }
    : data.strike_count === 1 || data.no_shows > 0
      ? { title: t.verdictWarn, text: t.verdictWarnText, tone: "bg-warn/15 text-warn", mark: "alert" as const }
      : data.completed_rentals > 0
        ? { title: t.verdictGood, text: t.verdictGoodText.replace("{n}", String(data.completed_rentals)), tone: "bg-go/15 text-go", mark: "check" as const }
        : { title: t.verdictNew, text: t.verdictNewText, tone: "bg-info/15 text-info", mark: "star" as const };

  const rows: { label: string; icon: ReactNode; tone: string; value: ReactNode }[] = [
    { label: t.completed, icon: <CheckIcon className="h-4 w-4" />, tone: "bg-go/15 text-go", value: <span className="font-display text-2xl font-extrabold tabular-nums">{data.completed_rentals}</span> },
    { label: t.noShows, icon: <CloseIcon className="h-4 w-4" />, tone: data.no_shows > 0 ? "bg-danger/15 text-danger" : "bg-fg/[0.07] text-fg/50", value: <span className={`font-display text-2xl font-extrabold tabular-nums ${data.no_shows > 0 ? "text-danger" : ""}`}>{data.no_shows}</span> },
    { label: t.strikes, icon: <AlertIcon className="h-4 w-4" />, tone: data.strike_count === 0 ? "bg-fg/[0.07] text-fg/50" : data.strike_count === 1 ? "bg-warn/15 text-warn" : "bg-danger/15 text-danger", value: <span className="flex items-center gap-3"><StrikeMeter count={data.strike_count} className="!gap-1" /><span className={`font-display text-2xl font-extrabold tabular-nums ${data.strike_count >= 2 ? "text-danger" : data.strike_count === 1 ? "text-warn" : ""}`}>{data.strike_count}/3</span></span> },
  ];

  return (
    <ProfilePage>
      <button type="button" onClick={() => router.back()} className="inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {t.back}</button>
      {/* Who this is, straight on the page */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Initial name={data.name ?? t.title} src={data.avatar_url} className="h-20 w-20 text-3xl sm:h-24 sm:w-24 sm:text-4xl" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display line-clamp-2 text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{data.name ?? t.title}</h1>
          {data.member_since ? <p className="mt-1 text-sm text-fg/60">{t.memberSince} {shortDate(data.member_since, lang)}</p> : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {/* What to expect from this renter, then the numbers behind it */}
        <section className="rounded-3xl border border-fg/10 bg-night p-5 sm:p-6">
          <div className={`flex items-center gap-4 rounded-2xl p-4 ${verdict.tone}`}>
            <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-current/30"><StandingShield mark={verdict.mark} className="h-8 w-8" /></span>
            <div className="min-w-0">
              <p className="font-display text-lg font-extrabold leading-tight">{verdict.title}</p>
              <p className="mt-1 text-sm leading-snug text-fg/75">{verdict.text}</p>
            </div>
          </div>
          <h2 className="mb-1 mt-6 text-xs font-bold uppercase tracking-wider text-fg/60">{dict.dash.me.reliabilityTitle}</h2>
          <dl>
            {rows.map((r) => (
              <div key={r.label} className="flex items-center gap-3 border-t border-fg/10 py-3.5 first:border-t-0">
                <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${r.tone}`}>{r.icon}</span>
                <dt className="min-w-0 flex-1 text-sm font-semibold text-fg/75">{r.label}</dt>
                <dd className="shrink-0">{r.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-xs leading-relaxed text-fg/50">{t.strikeHint}</p>
        </section>

        {/* What other agencies wrote */}
        <section className="rounded-3xl border border-fg/10 bg-night p-5 sm:p-6">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-fg/60">{t.reviews}</h2>
          {data.review_count > 0 ? (
            <div className="mb-2 flex items-center gap-4 rounded-2xl bg-fg/[0.05] p-4">
              <span className="font-display text-4xl font-extrabold leading-none tabular-nums">{data.rating}</span>
              <div>
                <Stars value={data.rating} className="h-4 w-4" />
                <p className="mt-1.5 text-sm text-fg/60">{t.reviewsOf.replace("{n}", String(data.review_count))}</p>
              </div>
            </div>
          ) : null}
          {data.reviews.length === 0 ? (
            <p className="py-10 text-center text-fg/55">{t.noReviews}</p>
          ) : (
            <ul>
              {data.reviews.map((r, i) => (
                <li key={i} className="flex gap-3.5 border-t border-fg/10 py-4 first:border-t-0">
                  <Initial name={r.agency_name ?? t.title} src={r.agency_logo} className="h-10 w-10 text-base" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="flex min-w-0 items-center gap-2 font-bold"><span className="truncate">{r.agency_name ?? t.title}</span>{r.is_mine ? <span className="shrink-0 rounded-full bg-volt/15 px-2 py-0.5 text-[11px] font-bold text-volt-soft">{t.mine}</span> : r.agency_city ? <span className="shrink-0 font-medium text-fg/50">· {r.agency_city}</span> : null}</p>
                      <span className="shrink-0 text-xs text-fg/50">{shortDate(r.created_at, lang)}</span>
                    </div>
                    <Stars value={r.rating} className="mt-1.5 h-3.5 w-3.5" />
                    {r.comment ? <p className="mt-2 text-sm leading-relaxed text-fg/80">{r.comment}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </ProfilePage>
  );
}
