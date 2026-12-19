"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import BackLink from "@/components/BackLink";
import { useParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import { commissionOf, commissionPercent, netOf } from "@/lib/commission";
import { BOOKING_SELECT, BookingRow } from "@/lib/portal-types";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { BookingProgress, Initial, Loading, StarPicker, Stars, StoppedProgress } from "./dash-ui";
import { BookingCover, PaymentCard } from "./BookingCards";
import { ProfileRow, StrikeMeter } from "./ProfileParts";
import { expireOverdue, isOverdue, shownStatus, startOfToday, stopKind, stopStep } from "@/lib/booking-state";
import { AGENCY_CANCEL_REASONS, cancelReasonLabel } from "@/lib/cancel-reasons";
import { ErrorNote, GhostButton, PrimaryButton } from "./ui";

type Customer = { name: string | null; phone: string | null; strike_count: number | null; avatar_url: string | null };
type Extra = { cancelled_by: string | null; cancellation_reason: string | null };
type Review = { id: string; rating: number; comment: string | null };
type Reputation = { rating: number; review_count: number };
type Action = { key: string; label: string; run: () => PromiseLike<{ error: { message: string } | null }>; confirm?: string; warning?: string; danger?: boolean; /** Not before the pickup day. */ locked?: boolean };

/** One booking: who, what, when, how much, where it stands, the actions that fit its status, and the rating once it is over. */
export default function BookingDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const b = t.bookings;
  const [booking, setBooking] = useState<BookingRow | null | undefined>(undefined);
  const [extra, setExtra] = useState<Extra>({ cancelled_by: null, cancellation_reason: null });
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [reputation, setReputation] = useState<Reputation | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [rateError, setRateError] = useState<string | null>(null);
  const [rating, setRating] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(startOfToday);

  const load = useCallback(async () => {
    await expireOverdue();
    const { data } = await sb.from("bookings").select(`${BOOKING_SELECT}, cancelled_by, cancellation_reason`).eq("id", id).maybeSingle();
    if (!data) { setBooking(null); return; }
    const row = data as unknown as BookingRow & Extra;
    setBooking({ ...row, customer: null });
    setExtra({ cancelled_by: row.cancelled_by ?? null, cancellation_reason: row.cancellation_reason ?? null });
    const { data: profile } = await sb.from("profiles").select("name, phone, strike_count, avatar_url").eq("id", row.customer_id).maybeSingle();
    setCustomer((profile as Customer | null) ?? null);
    // What other agencies think of this renter
    const { data: known } = await sb.rpc("customer_profile_for_agency", { p_customer_id: row.customer_id });
    setReputation(known && typeof known === "object" ? (known as Reputation) : null);
    if (row.status === "completed" && user) {
      const { data: mine } = await sb.from("reviews").select("id, rating, comment").eq("booking_id", id).eq("author_id", user.id).eq("reviewer_type", "agency").maybeSingle();
      setReview((mine as Review | null) ?? null);
    }
  }, [id, user]);

  // fetch on mount: the state is set after the request resolves
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  // The menu of rarer actions closes on a click elsewhere or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [menuOpen]);

  if (booking === undefined) return <Loading />;
  if (booking === null) return <p className="text-fg/70">{b.notFound}</p>;

  const setStatus = (status: string) => () => sb.rpc("set_booking_status", { p_booking_id: id, p_new_status: status });
  const cancel = (reason: string) => () => sb.rpc("cancel_booking", { p_booking_id: id, p_reason: reason });

  // Cancelling a confirmed booking costs the agency a strike: say so, and how close the pickup is
  const pickupIn = Math.round((new Date(booking.date_from).setHours(0, 0, 0, 0) - today) / 86_400_000);
  const soon = pickupIn <= 2 ? b.cancelSoon.replace("{when}", pickupIn <= 0 ? t.overview.today.toLowerCase() : pickupIn === 1 ? t.overview.tomorrow.toLowerCase() : t.me.inDays.replace("{n}", String(pickupIn))) : "";
  const notYet = pickupIn > 0;
  // A rental can only be closed from its return day on
  const notBack = new Date(booking.date_to).setHours(0, 0, 0, 0) > today;

  const actions: Action[] = isOverdue(booking.status, booking.date_from, today)
    ? []
    : booking.status === "pending"
      ? [
          { key: "accept", label: b.accept, run: setStatus("confirmed"), confirm: b.confirmAccept },
          { key: "decline", label: b.decline, run: cancel("agency_declined"), confirm: b.confirmDecline, danger: true },
        ]
      : booking.status === "confirmed"
        ? [
            { key: "active", label: b.markActive, run: setStatus("active"), confirm: b.confirmActive, locked: notYet },
            { key: "noshow", label: b.noShow, run: setStatus("no_show"), confirm: b.confirmNoShow, danger: true, locked: notYet },
            { key: "cancel", label: b.cancel, run: cancel(cancelReason ?? "agency_cancelled"), confirm: b.confirmCancel, warning: [b.cancelWarning, soon].filter(Boolean).join(" "), danger: true },
          ]
        : booking.status === "active"
          ? [{ key: "complete", label: b.complete, run: setStatus("completed"), confirm: b.confirmComplete, locked: notBack }]
          : [];

  async function perform(action: Action) {
    setBusy(true);
    setError(null);
    const { error: err } = await action.run();
    setBusy(false);
    setAsking(null);
    if (err) { setError(`${b.actionFailed} ${err.message}`); return; }
    await load();
  }

  async function sendRating() {
    if (stars === 0) { setRateError(b.pickStar); return; }
    if (!user || !agency || !booking) return;
    setRating(true);
    setRateError(null);
    const { data, error: err } = await sb.from("reviews").insert({
      booking_id: booking.id, author_id: user.id, car_id: booking.car_id, rating: stars, comment: comment.trim() || null, reviewer_type: "agency",
      agency_id: agency?.id,
    }).select("id, rating, comment").maybeSingle();
    setRating(false);
    if (err || !data) { setRateError(b.rateFailed); return; }
    setReview(data as Review);
  }

  async function copyPhone() {
    if (!customer?.phone) return;
    try { await navigator.clipboard.writeText(customer.phone); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  }

  const strikes = customer?.strike_count ?? 0;
  const status = shownStatus(booking.status, booking.date_from, today);
  const photo = booking.car?.images?.[0];
  const reason = booking.status === "cancelled" ? cancelReasonLabel(extra.cancellation_reason, t.me.reasons, b.agencyReasons) : null;
  const kind = stopKind(status, extra.cancelled_by, extra.cancellation_reason);
  const stoppedLabel = { expired: b.expired, declined: b.stepDeclined, agency: b.stepCancelled, customer: b.stepCancelled }[kind];
  const stoppedSentence = { expired: b.sayExpired, declined: b.sayDeclined, agency: b.cancelledByAgency, customer: b.cancelledByCustomer }[kind];
  const stopped = booking.status === "cancelled" || booking.status === "no_show" || status === "expired";
  const duration = booking.total_days === 1 ? t.common.day : t.common.days.replace("{n}", String(booking.total_days));
  const say = { pending: b.sayPending, confirmed: b.sayConfirmed, active: b.sayActive, completed: b.sayCompleted, cancelled: b.sayCancelled, no_show: b.sayNoShow, expired: b.sayExpired }[status] ?? "";
  // What can be done now (the pickup-day steps are only mentioned until then), and the one being confirmed
  const open = actions.filter((a) => !a.locked);
  const asked = actions.find((a) => a.key === asking) ?? null;

  // The colour of the dot that opens the bar saying what to do
  const dot = { pending: "bg-warn", confirmed: "bg-volt", active: "bg-info", completed: "bg-go" }[status] ?? "bg-fg/40";
  // The main step and a request's two answers sit on the bar; what ends a confirmed booking waits behind the three dots
  const main = open.find((a) => !a.danger);
  const direct = booking.status === "pending" || !main ? open : [main];
  const menu = booking.status === "pending" || !main ? [] : open.filter((a) => a.danger);
  const section = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";

  return (
    <div className="space-y-6">
      <BackLink label={t.common.back} href={`/${lang}/dashboard/bookings`} className="inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {t.nav.bookings}</BackLink>
      {/* The car and the dates, with the money beside it */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <BookingCover
          photo={photo}
          title={booking.car ? `${booking.car.make} ${booking.car.model}` : b.title}
          subtitle={booking.car ? String(booking.car.year) : undefined}
          reference={`${b.reference} #${booking.id.slice(0, 8).toUpperCase()}`}
          status={status}
          statusLabel={status === "expired" ? b.expired : t.status[booking.status]}
          from={booking.date_from}
          to={booking.date_to}
          duration={duration}
          labels={{ pickup: b.pickupDay, return: b.returnDay }}
          lang={lang}
        />
          <PaymentCard
            title={b.payment}
            total={booking.total_price}
            lines={[[`${formatPrice(booking.price_per_day, lang)} × ${duration}`, booking.price_per_day * booking.total_days], ...(commissionOf(booking) > 0 ? [[fill(b.commission, { percent: commissionPercent(booking) }), -commissionOf(booking)] as [string, number]] : [])]}
            receive={commissionOf(booking) > 0 ? [b.youReceive, netOf(booking)] : undefined}
            note={b.payAtAgency}
            lang={lang}
          />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {/* Where it stands */}
          <section className={section}>
            <h2 className="mb-5 text-xs font-bold uppercase tracking-wider text-fg/60">{b.progress}</h2>
            {booking.status === "no_show" ? (
              <StoppedProgress failedAt={2} labels={[b.stepRequested, b.stepConfirmed, b.noShow, b.stepCompleted]} sentence={b.sayNoShow} />
            ) : stopped ? (
              <StoppedProgress failedAt={stopStep(kind)} labels={stopStep(kind) === 1 ? [b.stepRequested, stoppedLabel, b.stepPickedUp, b.stepCompleted] : [b.stepRequested, b.stepConfirmed, stoppedLabel, b.stepCompleted]} sentence={stoppedSentence} reason={reason ? { label: b.cancelReason, text: reason } : null} />
            ) : (
              <BookingProgress status={booking.status} labels={[b.stepRequested, b.stepConfirmed, b.stepPickedUp, b.stepCompleted]} />
            )}
          {actions.length > 0 ? (
            <div className="mt-6 border-t border-fg/10 pt-5">
              {error ? <div className="mb-3"><ErrorNote>{error}</ErrorNote></div> : null}
              {asked?.key === "cancel" ? (
                <div className="space-y-4">
                  <p className="font-bold">{t.me.cancelTitle}</p>
                  <div className="space-y-2" role="radiogroup" aria-label={t.me.cancelTitle}>
                    {AGENCY_CANCEL_REASONS.map((value, i) => (
                      <button key={value} type="button" role="radio" aria-checked={cancelReason === value} onClick={() => setCancelReason(value)} className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-start text-sm font-semibold transition-colors ${cancelReason === value ? "border-danger bg-danger/10" : "border-fg/15 hover:bg-fg/5"}`}>
                        <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${cancelReason === value ? "border-danger" : "border-fg/30"}`}>{cancelReason === value ? <span className="h-1.5 w-1.5 rounded-full bg-danger" /> : null}</span>
                        {b.agencyReasons[i]}
                      </button>
                    ))}
                  </div>
                  {asked.warning ? <p className="text-sm font-semibold leading-relaxed text-danger">{asked.warning}</p> : null}
                  <div className="grid grid-cols-2 gap-2.5">
                    <PrimaryButton type="button" loading={busy} disabled={!cancelReason} onClick={() => perform(asked)} danger className="!h-11 !text-sm">{t.me.cancelConfirm}</PrimaryButton>
                    <GhostButton type="button" onClick={() => { setAsking(null); setCancelReason(null); }} className="!h-11 w-full !text-sm">{t.me.keepIt}</GhostButton>
                  </div>
                </div>
              ) : (
              <div>
                {asked?.warning ? <p className="mb-3 text-sm font-semibold leading-relaxed text-danger">{asked.warning}</p> : null}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
                  <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                  <div className="min-w-0 flex-1 basis-44 py-1">
                    <p className="font-semibold">{asked ? asked.confirm : say}</p>
                    {!asked && actions.some((a) => a.locked) ? <p className="mt-0.5 text-xs leading-relaxed text-fg/55">{actions.some((a) => a.key === "complete" && a.locked) ? b.completeLockedNote : b.pickupActionsNote}</p> : null}
                  </div>
                  {actions.length > 0 ? (
                    <div className="flex gap-2 max-[560px]:w-full">
                      {asked ? (
                        <>
                          <PrimaryButton type="button" loading={busy} onClick={() => perform(asked)} danger={asked.danger} className="!h-11 !w-auto !rounded-2xl !px-6 !text-sm max-[560px]:!flex-1">{b.yes}</PrimaryButton>
                          <button type="button" onClick={() => setAsking(null)} className="h-11 rounded-2xl bg-fg/[0.07] px-6 text-sm font-semibold transition-colors hover:bg-fg/15 max-[560px]:flex-1">{b.no}</button>
                        </>
                      ) : (
                        <>
                          {direct.map((a) => (
                            <PrimaryButton key={a.key} type="button" danger={a.danger} loading={!a.danger && busy} onClick={() => (a.confirm ? setAsking(a.key) : perform(a))} className="!h-11 !w-auto !rounded-2xl !px-5 !text-sm max-[560px]:!flex-1">{a.label}</PrimaryButton>
                          ))}
                          {menu.length > 0 ? (
                            <div ref={menuRef} className="relative">
                              <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-haspopup="menu" aria-expanded={menuOpen} aria-label={b.moreActions} title={b.moreActions} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fg/[0.07] transition-colors hover:bg-fg/15">
                                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
                              </button>
                              {menuOpen ? (
                                <div role="menu" className="menu-in absolute end-0 top-full z-20 mt-3 w-60 rounded-2xl border border-fg/10 bg-night p-1.5 text-fg shadow-xl shadow-black/20">
                                  {menu.map((a) => (
                                    <button key={a.key} type="button" role="menuitem" onClick={() => { setMenuOpen(false); setAsking(a.key); }} className="w-full rounded-xl px-3 py-2.5 text-start text-sm font-semibold text-danger transition-colors hover:bg-danger/10">{a.label}</button>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
              )}
            </div>
          ) : null}
          {/* Rating of the renter once the rental is over: a short line once it is given */}
          {booking.status === "completed" ? (
            <div className="mt-6 border-t border-fg/10 pt-5">
              {review ? (
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="shrink-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fg/55">{b.rateDone}</p>
                    <p className="mt-1.5"><Stars value={review.rating} className="h-5 w-5" /></p>
                  </div>
                  {review.comment ? <p className="min-w-0 flex-1 basis-60 border-s-2 border-fg/15 ps-4 text-sm italic leading-relaxed text-fg/75">{review.comment}</p> : null}
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold">{b.rateTitle}</h3>
                  <StarPicker value={stars} onChange={(v) => { setStars(v); setRateError(null); }} label={b.rateTitle} />
                  <p className="text-sm text-fg/55">{b.rateHint}</p>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder={b.rateComment} className="w-full rounded-2xl border border-fg/15 bg-fg/5 p-4 text-base outline-none placeholder:text-fg/35 focus:border-volt" />
                  {rateError ? <ErrorNote>{rateError}</ErrorNote> : null}
                  <PrimaryButton type="button" loading={rating} onClick={sendRating}>{b.rateSend}</PrimaryButton>
                </div>
              )}
            </div>
          ) : null}
          </section>

        </div>

        <div className="space-y-6">
          {/* Who is renting, in a few lines */}
          <section className={section}>
            <div className="flex items-center gap-3">
              <Initial name={customer?.name} src={customer?.avatar_url} className="h-11 w-11 text-lg" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-fg/55">{b.renter}</h2>
                <p className="truncate font-bold">{customer?.name ?? b.unknownCustomer}</p>
              </div>
              <Link href={`/${lang}/dashboard/customers/${booking.customer_id}`} className="shrink-0 whitespace-nowrap text-sm font-semibold text-volt-soft hover:underline">{b.customerProfile} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link>
            </div>
            <dl className="mt-3">
              <ProfileRow label={b.strikes}><span className="flex items-center justify-end gap-2.5"><StrikeMeter count={strikes} className="!gap-1" /><span className="tabular-nums">{strikes}/3</span></span></ProfileRow>
              <ProfileRow label={t.customer.rating}>
                {reputation && reputation.review_count > 0
                  ? <span className="flex items-center justify-end gap-2"><Stars value={reputation.rating} className="h-3.5 w-3.5" /><span className="tabular-nums">{reputation.rating}</span><span className="text-sm font-medium text-fg/55">({reputation.review_count})</span></span>
                  : <span className="text-sm font-medium text-fg/55">{t.customer.noReviews}</span>}
              </ProfileRow>
              {customer?.phone ? (
                <ProfileRow label={t.profile.phone}>
                  <span className="flex items-center justify-end gap-3">
                    <a href={`tel:${customer.phone.replace(/\s/g, "")}`} dir="ltr" className="hover:text-volt-soft">{customer.phone}</a>
                    <button type="button" onClick={copyPhone} className="text-sm font-semibold text-volt-soft hover:underline">{copied ? `✓ ${b.copied}` : b.copy}</button>
                  </span>
                </ProfileRow>
              ) : null}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
