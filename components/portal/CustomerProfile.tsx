"use client";

import { ReactNode, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { useDash } from "./DashContext";
import { Loading, Stars, shortDate } from "./dash-ui";
import { ProfileHero, ProfilePage, ProfileSection, StrikeMeter } from "./ProfileParts";

type Review = { rating: number; comment: string | null; created_at: string; agency_name: string | null; agency_city: string | null; is_mine: boolean };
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

  const stats: [string, ReactNode][] = [
    [t.completed, <span key="c" className="font-display text-4xl font-extrabold">{data.completed_rentals}</span>],
    [t.noShows, <span key="n" className={`font-display text-4xl font-extrabold ${data.no_shows > 0 ? "text-danger" : ""}`}>{data.no_shows}</span>],
    [t.strikes, <span key="s" className="flex flex-col gap-2.5"><span className={`font-display text-4xl font-extrabold ${data.strike_count === 0 ? "text-go" : data.strike_count === 1 ? "text-warn" : "text-danger"}`}>{data.strike_count}/3</span><StrikeMeter count={data.strike_count} /></span>],
  ];

  return (
    <ProfilePage>
      <button type="button" onClick={() => router.back()} className="inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {t.back}</button>
      <div className="space-y-6">
        <ProfileHero name={data.name ?? t.title} image={data.avatar_url}>
          {data.member_since ? <span>{t.memberSince} {shortDate(data.member_since, lang)}</span> : null}
          {data.review_count > 0 ? <span className="flex items-center gap-2 font-bold text-fg"><Stars value={data.rating} />{data.rating} · {data.review_count}</span> : null}
        </ProfileHero>

        <ProfileSection title={dict.dash.me.reliabilityTitle}>
          <dl className="grid grid-cols-3 pt-2 [&>div:not(:first-child)]:border-s [&>div:not(:first-child)]:border-fg/10 [&>div:not(:first-child)]:ps-5 sm:[&>div:not(:first-child)]:ps-8">
            {stats.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="mb-2 text-xs font-bold uppercase tracking-wider text-fg/55">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-fg/50">{t.strikeHint}</p>
        </ProfileSection>

        <section>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-fg/60">{t.reviews}</h2>
          {data.reviews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-fg/15 p-10 text-center text-fg/55">{t.noReviews}</div>
          ) : (
            <div className="space-y-3">
              {data.reviews.map((r, i) => (
                <article key={i} className="rounded-3xl border border-fg/10 bg-night p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Stars value={r.rating} />
                    <span className="text-xs text-fg/50">{r.is_mine ? t.mine : [r.agency_name, r.agency_city].filter(Boolean).join(" · ")} · {shortDate(r.created_at, lang)}</span>
                  </div>
                  {r.comment ? <p className="mt-3 text-fg/85">{r.comment}</p> : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </ProfilePage>
  );
}
