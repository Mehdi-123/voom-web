"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import BackLink from "@/components/BackLink";
import { useParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { formatPrice } from "@/lib/i18n";
import { BOOKING_SELECT, BookingRow } from "@/lib/portal-types";
import { StarIcon } from "@/components/Icons";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { BookingProgress, Card, Initial, Loading, longDate } from "./dash-ui";
import { BookingHero, PaymentCard } from "./BookingCards";
import { expireOverdue, isOverdue, shownStatus, startOfToday } from "@/lib/booking-state";
import { cancelReasonLabel } from "@/lib/cancel-reasons";
import { ErrorNote, GhostButton, PrimaryButton } from "./ui";

type Customer = { name: string | null; phone: string | null; strike_count: number | null; avatar_url: string | null };
type Extra = { cancelled_by: string | null; cancellation_reason: string | null };
type Review = { id: string; rating: number; comment: string | null };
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
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [rateError, setRateError] = useState<string | null>(null);
  const [rating, setRating] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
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
    if (row.status === "completed" && user) {
      const { data: mine } = await sb.from("reviews").select("id, rating, comment").eq("booking_id", id).eq("author_id", user.id).eq("reviewer_type", "agency").maybeSingle();
      setReview((mine as Review | null) ?? null);
    }
  }, [id, user]);

  // fetch on mount: the state is set after the request resolves
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  if (booking === undefined) return <Loading />;
  if (booking === null) return <p className="text-fg/70">{b.notFound}</p>;

  const setStatus = (status: string) => () => sb.rpc("set_booking_status", { p_booking_id: id, p_new_status: status });
  const cancel = (reason: string) => () => sb.rpc("cancel_booking", { p_booking_id: id, p_reason: reason });

  // Cancelling a confirmed booking costs the agency a strike: say so, and how close the pickup is
  const pickupIn = Math.round((new Date(booking.date_from).setHours(0, 0, 0, 0) - today) / 86_400_000);
  const soon = pickupIn <= 2 ? b.cancelSoon.replace("{when}", pickupIn <= 0 ? t.overview.today.toLowerCase() : pickupIn === 1 ? t.overview.tomorrow.toLowerCase() : t.me.inDays.replace("{n}", String(pickupIn))) : "";
  const notYet = pickupIn > 0;

  const actions: Action[] = isOverdue(booking.status, booking.date_from, today)
    ? []
    : booking.status === "pending"
      ? [
          { key: "accept", label: b.accept, run: setStatus("confirmed") },
          { key: "decline", label: b.decline, run: cancel("agency_declined"), confirm: b.confirmDecline, danger: true },
        ]
      : booking.status === "confirmed"
        ? [
            { key: "active", label: b.markActive, run: setStatus("active"), locked: notYet },
            { key: "noshow", label: b.noShow, run: setStatus("no_show"), confirm: b.confirmNoShow, danger: true, locked: notYet },
            { key: "cancel", label: b.cancel, run: cancel("agency_cancelled"), confirm: b.confirmCancel, warning: [b.cancelWarning, soon].filter(Boolean).join(" "), danger: true },
          ]
        : booking.status === "active"
          ? [{ key: "complete", label: b.complete, run: setStatus("completed") }]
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
  const strikeTone = strikes === 0 ? "bg-go/15 text-go" : strikes === 1 ? "bg-warn/15 text-warn" : "bg-danger/15 text-danger";
  const status = shownStatus(booking.status, booking.date_from, today);
  const photo = booking.car?.images?.[0];
  const reason = booking.status === "cancelled" && extra.cancelled_by === "customer" ? cancelReasonLabel(extra.cancellation_reason, t.me.reasons) : null;
  const stopped = booking.status === "cancelled" || booking.status === "no_show" || status === "expired";
  const duration = booking.total_days === 1 ? t.common.day : t.common.days.replace("{n}", String(booking.total_days));
  const say = { pending: b.sayPending, confirmed: b.sayConfirmed, active: b.sayActive, completed: b.sayCompleted, cancelled: b.sayCancelled, no_show: b.sayNoShow, expired: b.sayExpired }[status] ?? "";
  // What can be done now (the pickup-day steps are only mentioned until then), and the one being confirmed
  const open = actions.filter((a) => !a.locked);
  const asked = actions.find((a) => a.key === asking) ?? null;

  return (
    <>
      <BackLink label={t.common.back} href={`/${lang}/dashboard/bookings`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {t.nav.bookings}</BackLink>
      <BookingHero
        photo={photo}
        title={booking.car ? `${booking.car.make} ${booking.car.model}` : b.title}
        subtitle={booking.car ? String(booking.car.year) : undefined}
        status={status}
        statusLabel={status === "expired" ? b.expired : t.status[booking.status]}
        facts={[
          { label: b.pickupDay, value: longDate(booking.date_from, lang) },
          { label: b.returnDay, value: longDate(booking.date_to, lang) },
          { label: b.duration, value: duration },
          { label: b.reference, value: `#${booking.id.slice(0, 8).toUpperCase()}` },
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* Who is renting */}
          <Card>
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-fg/60">{b.renter}</h2>
            <div className="flex flex-wrap items-center gap-4">
              <Initial name={customer?.name} src={customer?.avatar_url} className="h-14 w-14 text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold">{customer?.name ?? b.unknownCustomer}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${strikeTone}`}>{b.strikes}: {strikes}/3</span>
                </div>
              </div>
              <Link href={`/${lang}/dashboard/customers/${booking.customer_id}`} className="basis-full rounded-full border border-fg/15 px-5 py-2.5 text-center text-sm font-semibold transition-colors hover:bg-fg/10 sm:basis-auto">{b.customerProfile}</Link>
            </div>
            {customer?.phone ? (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-fg/5 px-5 py-3.5">
                <a href={`tel:${customer.phone.replace(/\s/g, "")}`} dir="ltr" className="font-semibold hover:text-volt-soft">{customer.phone}</a>
                <button type="button" onClick={copyPhone} className="text-sm font-semibold text-volt-soft hover:underline">{copied ? `✓ ${b.copied}` : b.copy}</button>
              </div>
            ) : null}
          </Card>

          {/* Where it stands */}
          <Card>
            <h2 className="mb-5 text-xs font-bold uppercase tracking-wider text-fg/60">{b.progress}</h2>
            {stopped ? (
              <div className={`rounded-2xl px-5 py-4 ${booking.status === "no_show" ? "bg-danger/15 text-danger" : "bg-fg/10"}`}>
                <p className="font-semibold">
                  {status === "expired" ? b.expired : booking.status === "no_show" ? t.status.no_show : extra.cancelled_by === "customer" ? b.cancelledByCustomer : extra.cancelled_by === "system" ? b.expired : b.cancelledByAgency}
                </p>
                {reason ? <p className="mt-2 text-sm"><span className="text-fg/55">{b.cancelReason}: </span><span className="font-semibold">{reason}</span></p> : null}
              </div>
            ) : (
              <BookingProgress status={booking.status} labels={[b.stepRequested, b.stepConfirmed, b.stepPickedUp, b.stepCompleted]} />
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          {/* What to do now */}
          <section className="rounded-3xl border border-fg/10 bg-night p-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{b.nextStep}</h2>
            <p className="mt-2 font-semibold leading-snug">{status === "expired" ? b.expiredNote : say}</p>
            {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}
            {actions.length > 0 ? (
              <div className="mt-5 space-y-3">
                {asked ? (
                  <div className="space-y-3 rounded-2xl bg-fg/5 p-4">
                    <p className="font-semibold">{asked.confirm}</p>
                    {asked.warning ? <p className="text-sm leading-relaxed text-danger">{asked.warning}</p> : null}
                    <div className="flex gap-3">
                      <PrimaryButton type="button" loading={busy} onClick={() => perform(asked)} danger={asked.danger}>{b.yes}</PrimaryButton>
                      <GhostButton type="button" onClick={() => setAsking(null)} className="w-full">{b.no}</GhostButton>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* A request is answered with two buttons side by side. Later, the main step comes first, then what ends the booking. */}
                    {booking.status === "pending" ? (
                      <div className="grid grid-cols-2 gap-3">
                        {open.map((a) => (
                          <PrimaryButton key={a.key} type="button" danger={a.danger} loading={!a.danger && busy} onClick={() => (a.confirm ? setAsking(a.key) : perform(a))}>{a.label}</PrimaryButton>
                        ))}
                      </div>
                    ) : (
                      <>
                        {open.filter((a) => !a.danger).map((a) => (
                          <PrimaryButton key={a.key} type="button" loading={busy} onClick={() => (a.confirm ? setAsking(a.key) : perform(a))}>{a.label}</PrimaryButton>
                        ))}
                        {open.some((a) => a.danger) ? (
                          <div className={`grid gap-3 ${open.filter((a) => a.danger).length > 1 ? "grid-cols-2" : ""}`}>
                            {open.filter((a) => a.danger).map((a) => (
                              <PrimaryButton key={a.key} type="button" danger onClick={() => setAsking(a.key)} className="!px-3 !text-sm leading-tight">{a.label}</PrimaryButton>
                            ))}
                          </div>
                        ) : null}
                      </>
                    )}
                    {actions.some((a) => a.locked) ? <p className="text-xs leading-relaxed text-fg/55">{b.pickupActionsNote}</p> : null}
                  </>
                )}
              </div>
            ) : null}
          </section>

          <PaymentCard
            title={b.payment}
            total={booking.total_price}
            lines={[[`${formatPrice(booking.price_per_day, lang)} × ${duration}`, booking.price_per_day * booking.total_days], [b.serviceFee, booking.service_fee]]}
            note={b.payAtAgency}
            lang={lang}
          />

          {/* Rate the customer once the rental is over */}
          {booking.status === "completed" ? (
            <Card className="space-y-4">
              <h2 className="font-bold">{review ? b.rateDone : b.rateTitle}</h2>
              <div className="flex gap-1" role="radiogroup" aria-label={b.rateTitle}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <button key={i} type="button" disabled={!!review} onClick={() => { setStars(i); setRateError(null); }} role="radio" aria-checked={i <= (review?.rating ?? stars)} aria-label={`${i}`} className="p-0.5 text-warn transition-transform enabled:hover:scale-110 disabled:cursor-default">
                    <StarIcon filled={i <= (review?.rating ?? stars)} className={`h-8 w-8 ${i <= (review?.rating ?? stars) ? "" : "text-fg/25"}`} />
                  </button>
                ))}
              </div>
              {review ? (
                review.comment ? <p className="text-fg/80">{review.comment}</p> : null
              ) : (
                <>
                  <p className="text-sm text-fg/55">{b.rateHint}</p>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder={b.rateComment} className="w-full rounded-2xl border border-fg/15 bg-fg/5 p-4 text-base outline-none placeholder:text-fg/35 focus:border-volt" />
                  {rateError ? <ErrorNote>{rateError}</ErrorNote> : null}
                  <PrimaryButton type="button" loading={rating} onClick={sendRating}>{b.rateSend}</PrimaryButton>
                </>
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
