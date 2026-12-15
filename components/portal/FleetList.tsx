"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { sb } from "@/lib/supabase-browser";
import { fill, formatPrice } from "@/lib/i18n";
import type { CarRow } from "@/lib/portal-types";
import { useAuth } from "@/components/portal/AuthProvider";
import { useDash } from "@/components/portal/DashContext";
import { Empty, Loading, PageHeader, Switch } from "@/components/portal/dash-ui";
import { ErrorNote, GhostButton, PrimaryButton } from "@/components/portal/ui";
import { AlertIcon, CarIcon, ExternalIcon, PlusIcon, StarIcon } from "@/components/Icons";
import { localizedCityName } from "@/lib/cities";

export default function FleetList() {
  const { agency } = useAuth();
  const { lang, dict } = useDash();
  const t = dict.dash;
  const [cars, setCars] = useState<CarRow[] | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!agency) return;
    const { data } = await sb.from("cars").select("*").eq("agency_id", agency.id).order("created_at", { ascending: false });
    setCars((data ?? []) as CarRow[]);
  }, [agency]);

  // fetch on mount: the state is set after the request resolves
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function toggle(car: CarRow) {
    // The switch moves at once; the list is read again if the change did not go through
    setCars((all) => all && all.map((c) => (c.id === car.id ? { ...c, is_available: !c.is_available } : c)));
    const { error: err } = await sb.from("cars").update({ is_available: !car.is_available }).eq("id", car.id);
    if (err) load();
  }

  async function remove(car: CarRow) {
    setError(null);
    setDeleting(true);
    const { error: err } = await sb.from("cars").delete().eq("id", car.id);
    setDeleting(false);
    setAsking(null);
    if (err) { setError(t.fleet.deleteFailed); return; }
    load();
  }

  // Escape closes the dialog
  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAsking(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking]);

  if (!cars) return <Loading />;
  const asked = cars.find((c) => c.id === asking) ?? null;

  return (
    <>
      <PageHeader
        title={t.fleet.title}
        action={<Link href={`/${lang}/dashboard/fleet/new`} className="inline-flex items-center gap-2 on-volt rounded-full bg-volt px-6 py-3 font-bold text-white transition-colors hover:bg-volt-soft"><PlusIcon className="h-5 w-5" /> {t.fleet.add}</Link>}
      />
      {agency?.approval_status === "pending" ? <p className="mb-6 text-sm text-fg/60">{t.fleet.reviewNote}</p> : null}
      {error ? <div className="mb-6"><ErrorNote>{error}</ErrorNote></div> : null}

      {cars.length === 0 ? (
        <Empty>{t.fleet.empty}</Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cars.map((car) => {
            const onSite = car.is_available && agency?.approval_status === "approved";
            return (
              <article key={car.id} className="flex flex-col overflow-hidden rounded-3xl border border-fg/10 bg-night">
                <div className="relative aspect-[2/1] bg-fg/5 sm:aspect-[16/10]">
                  {car.images?.[0]
                    ? <Image src={car.images[0]} alt={`${car.make} ${car.model}`} fill sizes="(min-width: 1280px) 30vw, 50vw" className={`object-cover transition-opacity ${car.is_available ? "" : "opacity-50"}`} />
                    : <span className="absolute inset-0 flex items-center justify-center text-fg/20"><CarIcon className="h-14 w-14" /></span>}
                  {car.is_available ? null : <span className="absolute start-3 top-3 rounded-full bg-night px-3 py-1 text-xs font-bold text-fg/70 shadow-md">{t.fleet.hidden}</span>}
                  {onSite ? (
                    <Link href={`/${lang}/cars/${car.id}`} target="_blank" className="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/30 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/45">
                      {t.fleet.viewOnSite} <ExternalIcon className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display truncate text-2xl font-extrabold leading-tight">{car.make} {car.model}</h2>
                        <p className="mt-0.5 text-sm text-fg/55">{car.year} · {localizedCityName(car.city, lang)}</p>
                      </div>
                      <p className="font-display shrink-0 text-xl font-extrabold text-volt-soft">{formatPrice(car.price_per_day, lang)}<span className="ms-1 text-xs font-normal text-fg/50">{dict.car.perDay}</span></p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold text-fg/70">
                      {[
                        dict.labels.category[car.category as keyof typeof dict.labels.category] ?? car.category,
                        dict.labels.transmission[car.transmission as keyof typeof dict.labels.transmission],
                        dict.labels.fuel[car.fuel as keyof typeof dict.labels.fuel],
                        `${car.seats} ${dict.car.seats.toLowerCase()}`,
                        (car.min_rental_days ?? 1) > 1 ? fill(dict.book.minRental, { n: car.min_rental_days ?? 1 }) : "",
                      ].filter(Boolean).map((chip) => <span key={chip} className="rounded-full bg-fg/10 px-2.5 py-1">{chip}</span>)}
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-fg/60">
                      <StarIcon filled className="h-4 w-4 text-warn" />
                      {car.review_count ? `${Number(car.rating ?? 0).toFixed(1)} · ${t.fleet.reviewsCount.replace("{n}", String(car.review_count))}` : t.fleet.noRating}
                    </p>
                  </div>

                  <div className="mt-auto space-y-4 border-t border-fg/10 pt-4">
                    <Switch checked={car.is_available} onChange={() => toggle(car)} label={t.fleet.visibleOnSite} hint={car.is_available ? t.fleet.visibleHint : t.fleet.hiddenHint} />
                    <div className="flex gap-2">
                      <Link href={`/${lang}/dashboard/fleet/${car.id}`} className="on-volt flex h-11 flex-1 items-center justify-center rounded-xl bg-volt text-sm font-bold text-white transition-colors hover:bg-volt-soft">{t.fleet.edit}</Link>
                      <button type="button" onClick={() => setAsking(car.id)} className="flex h-11 flex-1 items-center justify-center rounded-xl bg-[#e5482a] text-sm font-bold text-white transition-colors hover:bg-[#f0563a]">{t.fleet.delete}</button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {asked ? (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-car-title" className="scrim menu-in fixed inset-0 z-[60] flex items-center justify-center px-5" onClick={() => setAsking(null)}>
          <div className="w-full max-w-sm rounded-[2rem] border border-fg/10 bg-night p-8 text-center text-fg shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger"><AlertIcon className="h-7 w-7" /></span>
            <h2 id="delete-car-title" className="font-display mt-5 text-2xl font-extrabold">{t.fleet.deleteConfirm}</h2>
            <p className="mt-2 font-semibold text-fg/70">{asked.make} {asked.model} {asked.year}</p>
            <div className="mt-7 flex flex-col gap-3">
              <PrimaryButton type="button" danger loading={deleting} onClick={() => remove(asked)}>{t.fleet.delete}</PrimaryButton>
              <GhostButton type="button" onClick={() => setAsking(null)} className="w-full">{t.common.cancel}</GhostButton>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
