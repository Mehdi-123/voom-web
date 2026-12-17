"use client";

import { useCallback, useEffect, useState } from "react";
import BackLink from "@/components/BackLink";
import Image from "next/image";
import { useParams } from "next/navigation";
import { sb } from "@/lib/supabase-browser";
import { formatPrice } from "@/lib/i18n";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { BookingProgress, Initial, Loading, StarPicker, Stars, StoppedProgress } from "./dash-ui";
import { BookingCover, PaymentCard } from "./BookingCards";
import { ProfileRow } from "./ProfileParts";
import { expireOverdue, shownStatus, startOfToday, stopKind, stopStep } from "@/lib/booking-state";
import { CANCEL_REASONS, cancelReasonLabel } from "@/lib/cancel-reasons";
import { ErrorNote, GhostButton, PrimaryButton } from "./ui";
import { localizedCityName } from "@/lib/cities";

type Booking = { id: string; car_id: string; agency_id: string; date_from: string; date_to: string; total_days: number; price_per_day: number; service_fee: number; total_price: number; status: string; created_at: string; cancelled_by: string | null; cancellation_reason: string | null };
type Car = { make: string; model: string; year: number; images: string[] | null };
type Agency = { name: string; city: string; phone: string | null; address: string | null; logo_url: string | null; rating: number | null; review_count: number | null; is_verified: boolean | null };
type Review = { id: string; rating: number; comment: string | null };


/** One of the renter's bookings: the agency, the dates, the price, where it stands, cancelling and rating. */
export default function CustomerBookingDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const m = t.me;
  const b = t.bookings;
  const [booking, setBooking] = useState<Booking | null | undefined>(undefined);
  const [car, setCar] = useState<Car | null>(null);
  const [agency, setAgency] = useState<Agency | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [rateError, setRateError] = useState<string | null>(null);
  const [rating, setRating] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [today] = useState(startOfToday);

  const load = useCallback(async () => {
    await expireOverdue();
    const { data } = await sb.from("bookings").select("id, car_id, agency_id, date_from, date_to, total_days, price_per_day, service_fee, total_price, status, created_at, cancelled_by, cancellation_reason").eq("id", id).maybeSingle();
    if (!data) { setBooking(null); return; }
    const row = data as Booking;
    setBooking(row);
    const [c, a] = await Promise.all([
      sb.from("cars").select("make, model, year, images").eq("id", row.car_id).maybeSingle(),
      sb.from("agencies").select("name, city, phone, address, logo_url, rating, review_count, is_verified").eq("id", row.agency_id).maybeSingle(),
    ]);
    setCar((c.data as Car | null) ?? null);
    setAgency((a.data as Agency | null) ?? null);
    if (row.status === "completed" && user) {
      const { data: mine } = await sb.from("reviews").select("id, rating, comment").eq("booking_id", id).eq("author_id", user.id).eq("reviewer_type", "customer").maybeSingle();
      setReview((mine as Review | null) ?? null);
    }
  }, [id, user]);

  // fetch on mount: the state is set after the request resolves
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  if (booking === undefined) return <Loading />;
  if (booking === null) return <p className="text-fg/70">{b.notFound}</p>;

  async function cancel() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    const { error: err } = await sb.rpc("cancel_booking", { p_booking_id: id, p_reason: reason });
    setBusy(false);
    if (err) { setError(m.cancelFailed); return; }
    setCancelling(false);
    await load();
  }

  async function sendRating() {
    if (stars === 0) { setRateError(b.pickStar); return; }
    if (!user || !booking) return;
    setRating(true);
    setRateError(null);
    const { data, error: err } = await sb.from("reviews").insert({
      booking_id: booking.id, author_id: user.id, agency_id: booking.agency_id, car_id: booking.car_id, rating: stars, comment: comment.trim() || null, reviewer_type: "customer",
    }).select("id, rating, comment").maybeSingle();
    setRating(false);
    if (err || !data) { setRateError(b.rateFailed); return; }
    setReview(data as Review);
  }

  const status = shownStatus(booking.status, booking.date_from, today);
  const canCancel = status === "pending" || status === "confirmed";
  // A confirmed booking cancelled in the last 24h before pickup (08:00 on the first day) costs a strike
  const pickup = new Date(booking.date_from); pickup.setHours(8, 0, 0, 0);
  const late = status === "confirmed" && (pickup.getTime() - now) / 3_600_000 < 24;
  const message = status === "expired" ? b.sayExpired : { pending: m.stPending, confirmed: m.stConfirmed, active: m.stActive, completed: m.stCompleted, cancelled: m.stCancelled, no_show: m.stNoShow }[status];
  const duration = booking.total_days === 1 ? t.common.day : t.common.days.replace("{n}", String(booking.total_days));
  const photo = car?.images?.[0];
  const stopped = status === "cancelled" || status === "no_show" || status === "expired";
  const givenReason = status === "cancelled" ? cancelReasonLabel(booking.cancellation_reason, m.reasons, b.agencyReasons) : null;
  const kind = stopKind(status, booking.cancelled_by, booking.cancellation_reason);
  const stoppedLabel = { expired: b.expired, declined: b.stepDeclined, agency: b.stepCancelled, customer: b.stepCancelled }[kind];
  const stoppedSentence = { expired: b.sayExpired, declined: m.stDeclined, agency: m.stByAgency, customer: m.stCancelled }[kind];

  const dot = { pending: "bg-warn", confirmed: "bg-volt", active: "bg-info", completed: "bg-go" }[status] ?? "bg-fg/40";
  const section = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";

  return (
    <div className="space-y-6">
      <BackLink label={t.common.back} href={`/${lang}/dashboard`} className="inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {m.title}</BackLink>

      {/* The car and the dates, with the money beside it */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <BookingCover
          photo={photo}
          title={car ? `${car.make} ${car.model}` : b.title}
          subtitle={[car ? String(car.year) : "", agency?.name ?? ""].filter(Boolean).join(" · ")}
          reference={`${b.reference} #${booking.id.slice(0, 8).toUpperCase()}`}
          status={status}
          statusLabel={status === "expired" ? b.expired : t.status[booking.status as keyof typeof t.status]}
          from={booking.date_from}
          to={booking.date_to}
          duration={duration}
          labels={{ pickup: b.pickupDay, return: b.returnDay }}
          lang={lang}
        />
        <PaymentCard
          title={b.payment}
          total={booking.total_price}
          lines={[[`${formatPrice(booking.price_per_day, lang)} × ${duration}`, booking.price_per_day * booking.total_days], [b.serviceFee, booking.service_fee]]}
          note={b.payAtAgency}
          lang={lang}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Where it stands, what it means, and what you can do */}
        <section className={section}>
          <h2 className="mb-5 text-xs font-bold uppercase tracking-wider text-fg/60">{b.progress}</h2>
          {status === "no_show" ? (
            <StoppedProgress failedAt={2} labels={[b.stepRequested, b.stepConfirmed, t.status.no_show, b.stepCompleted]} sentence={message ?? ""} />
          ) : stopped ? (
            <StoppedProgress failedAt={stopStep(kind)} labels={stopStep(kind) === 1 ? [b.stepRequested, stoppedLabel, b.stepPickedUp, b.stepCompleted] : [b.stepRequested, b.stepConfirmed, stoppedLabel, b.stepCompleted]} sentence={stoppedSentence} reason={givenReason ? { label: b.cancelReason, text: givenReason } : null} />
          ) : (
            <BookingProgress status={status} labels={[b.stepRequested, b.stepConfirmed, b.stepPickedUp, b.stepCompleted]} />
          )}

          {!stopped || canCancel ? (
            <div className="mt-6 border-t border-fg/10 pt-5">
              {error ? <div className="mb-3"><ErrorNote>{error}</ErrorNote></div> : null}
              {cancelling ? (
                <div className="space-y-4">
                  <p className="font-bold">{m.cancelTitle}</p>
                  <div className="space-y-2" role="radiogroup" aria-label={m.cancelTitle}>
                    {CANCEL_REASONS.map((value, i) => (
                      <button key={value} type="button" role="radio" aria-checked={reason === value} onClick={() => setReason(value)} className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-start text-sm font-semibold transition-colors ${reason === value ? "border-danger bg-danger/10" : "border-fg/15 hover:bg-fg/5"}`}>
                        <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${reason === value ? "border-danger" : "border-fg/30"}`}>{reason === value ? <span className="h-1.5 w-1.5 rounded-full bg-danger" /> : null}</span>
                        {m.reasons[i]}
                      </button>
                    ))}
                  </div>
                  <p className={`text-sm ${late ? "font-semibold text-danger" : "text-fg/55"}`}>{late ? m.cancelLate : m.cancelFree}</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <PrimaryButton type="button" loading={busy} disabled={!reason} onClick={cancel} danger className="!h-11 !text-sm">{m.cancelConfirm}</PrimaryButton>
                    <GhostButton type="button" onClick={() => { setCancelling(false); setReason(null); }} className="!h-11 w-full !text-sm">{m.keepIt}</GhostButton>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
                  <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                  <p className="min-w-0 flex-1 basis-44 font-semibold">{message}</p>
                  {canCancel ? <PrimaryButton type="button" danger onClick={() => setCancelling(true)} className="!h-11 !w-auto !rounded-2xl !px-5 !text-sm max-[560px]:!w-full">{m.cancelBooking}</PrimaryButton> : null}
                </div>
              )}
            </div>
          ) : null}

          {/* Rating of the agency once the rental is over: a short line once it is given */}
          {status === "completed" ? (
            <div className="mt-6 border-t border-fg/10 pt-5">
              {review ? (
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <div className="shrink-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fg/55">{b.rateDone}</p>
                    <p className="mt-1.5 flex items-center gap-2 font-display text-xl font-extrabold"><Stars value={review.rating} className="h-4 w-4" />{review.rating}</p>
                  </div>
                  {review.comment ? <p className="min-w-0 flex-1 basis-60 border-s-2 border-fg/15 ps-4 text-sm italic leading-relaxed text-fg/75">{review.comment}</p> : null}
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="font-bold">{m.rateTitle}</h3>
                  <StarPicker value={stars} onChange={(v) => { setStars(v); setRateError(null); }} label={m.rateTitle} />
                  <p className="text-sm text-fg/55">{m.rateHint}</p>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder={b.rateComment} className="w-full rounded-2xl border border-fg/15 bg-fg/5 p-4 text-base outline-none placeholder:text-fg/35 focus:border-volt" />
                  {rateError ? <ErrorNote>{rateError}</ErrorNote> : null}
                  <PrimaryButton type="button" loading={rating} onClick={sendRating}>{b.rateSend}</PrimaryButton>
                </div>
              )}
            </div>
          ) : null}
        </section>

        {/* The agency, in a few lines */}
        {agency ? (
          <section className={section}>
            <div className="flex items-center gap-3">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fg/5">
                {agency.logo_url ? <Image src={agency.logo_url} alt="" fill sizes="44px" className="object-cover" /> : <Initial name={agency.name} className="h-full w-full !rounded-xl text-lg" />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-fg/55">{m.agency}</h2>
                <p className="truncate font-bold">{agency.name}</p>
              </div>
              {agency.is_verified ? <span className="shrink-0 text-xs font-bold text-go">✓ {m.verified}</span> : null}
            </div>
            <dl className="mt-3">
              <ProfileRow label={t.profile.city}>{localizedCityName(agency.city, lang)}</ProfileRow>
              {agency.review_count ? <ProfileRow label={m.agencyRating}><span className="flex items-center justify-end gap-2"><Stars value={agency.rating ?? 0} className="h-3.5 w-3.5" /><span className="tabular-nums">{Number(agency.rating ?? 0).toFixed(1)}</span><span className="text-sm font-medium text-fg/55">({agency.review_count})</span></span></ProfileRow> : null}
              {agency.address ? <ProfileRow label={m.address}>{agency.address}</ProfileRow> : null}
              {agency.phone && (status === "confirmed" || status === "active") ? <ProfileRow label={m.callAgency}><a href={`tel:${agency.phone.replace(/\s/g, "")}`} dir="ltr" className="hover:text-volt-soft">{agency.phone}</a></ProfileRow> : null}
            </dl>
            {status === "confirmed" ? <p className="mt-3 rounded-2xl bg-fg/[0.05] px-4 py-3 text-xs leading-relaxed text-fg/65">{m.pickupTip}</p> : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
