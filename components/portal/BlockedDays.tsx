"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import BackLink from "@/components/BackLink";
import { sb } from "@/lib/supabase-browser";
import { fill, type Locale } from "@/lib/i18n";
import type { Dictionary } from "@/dictionaries/fr";
import { useDash } from "./DashContext";
import { dateLocale, PageHeader } from "./dash-ui";
import AvailabilityCalendar, { iso, parse } from "./AvailabilityCalendar";
import { ErrorNote, PrimaryButton, SuccessNote, TextInput } from "./ui";

export type Block = { id: string; blocked_from: string; blocked_to: string; note: string | null };

type ViewProps = {
  lang: Locale;
  dict: Dictionary;
  carId: string;
  blocks: Block[] | null;
  rentals: Set<string>;
  mine: Set<string>;
  from: string;
  to: string;
  note: string;
  busy: boolean;
  freeing: string | null;
  message: { tone: "error" | "success"; text: string } | null;
  onPick: (from: string, to: string) => void;
  onNote: (note: string) => void;
  onAdd: () => void;
  onFreeAsk: (id: string | null) => void;
  onFree: (id: string) => void;
};

const card = "rounded-3xl border border-fg/10 bg-night p-5 sm:p-6";
const label = "text-xs font-bold uppercase tracking-wider text-fg/60";

/** What the page shows: the car's calendar, and beside it the days being blocked and the blocks to come. */
export function BlockedDaysView(p: ViewProps) {
  const { lang, dict } = p;
  const t = dict.dash.fleet.blocked;
  const min = iso(new Date());
  const show = (day: string) => parse(day).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "short", year: "numeric" });
  const range = (a: string, b: string) => (a === b ? show(a) : `${show(a)} – ${show(b)}`);
  const count = p.from ? Math.round((parse(p.to || p.from).getTime() - parse(p.from).getTime()) / 86_400_000) + 1 : 0;
  const small = "rounded-xl bg-fg/10 px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-fg/[0.16] disabled:opacity-40";

  return (
    <div>
      <BackLink label={dict.dash.common.back} href={`/${lang}/dashboard/fleet/${p.carId}`} className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-fg/70 hover:text-fg"><span className="rtl:rotate-180">←</span> {dict.dash.fleet.editTitle}</BackLink>
      <PageHeader title={t.title} subtitle={t.hint} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className={card}>
          <AvailabilityCalendar from={p.from} to={p.to} min={min} rentals={p.rentals} blocked={p.mine} lang={lang} labels={{ rental: t.rental, blocked: t.blockedLegend }} onChange={p.onPick} />
        </section>

        <aside className="space-y-5 lg:sticky lg:top-8 lg:self-start">
          <section className={card}>
            <div className="flex items-center justify-between gap-3">
              <h2 className={label}>{t.selection}</h2>
              {p.from ? <button type="button" onClick={() => p.onPick("", "")} className="-my-1 -me-2 rounded-lg px-2 py-1 text-xs font-bold text-fg/60 transition-colors hover:bg-fg/10 hover:text-fg">{t.clear}</button> : null}
            </div>
            {p.from ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="font-display text-2xl font-extrabold leading-tight">{range(p.from, p.to || p.from)}</p>
                  <p className="mt-1 text-sm text-fg/60">{p.to ? (count === 1 ? dict.dash.common.day : fill(dict.dash.common.days, { n: count })) : t.pickEnd}</p>
                </div>
                <TextInput aria-label={t.note} value={p.note} maxLength={80} placeholder={t.notePlaceholder} onChange={(e) => p.onNote(e.target.value)} />
                <PrimaryButton type="button" loading={p.busy && p.freeing === null} onClick={p.onAdd}>{t.add}</PrimaryButton>
              </div>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-fg/55">{t.pickStart}</p>
            )}
            {p.message ? <div className="mt-4">{p.message.tone === "error" ? <ErrorNote>{p.message.text}</ErrorNote> : <SuccessNote>{p.message.text}</SuccessNote>}</div> : null}
          </section>

          <section className={card}>
            <h2 className={label}>{t.upcoming}</h2>
            {p.blocks && !p.blocks.length ? <p className="mt-3 text-sm text-fg/55">{t.noBlocks}</p> : null}
            {p.blocks?.length ? (
              <ul className="mt-2 divide-y divide-fg/10">
                {p.blocks.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
                    {p.freeing === b.id ? (
                      <>
                        <span className="text-sm text-fg/60">{t.freeAsk}</span>
                        <span className="flex gap-2">
                          <button type="button" disabled={p.busy} onClick={() => p.onFree(b.id)} className={`${small} !bg-volt !text-white hover:!bg-volt-soft`}>{t.freeYes}</button>
                          <button type="button" disabled={p.busy} onClick={() => p.onFreeAsk(null)} className={small}>{dict.dash.common.cancel}</button>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0">
                          <span className="block font-bold">{range(b.blocked_from, b.blocked_to)}</span>
                          {b.note ? <span className="block truncate text-sm text-fg/55">{b.note}</span> : null}
                        </span>
                        <button type="button" onClick={() => p.onFreeAsk(b.id)} className={small}>{t.free}</button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}

/** The days an agency marked as taken for a rental made outside Voom: loads them, blocks new ones and frees old ones. */
export default function BlockedDays() {
  const { id } = useParams<{ id: string }>();
  const { lang, dict } = useDash();
  const t = dict.dash.fleet.blocked;
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [rentals, setRentals] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [freeing, setFreeing] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  // The agency's own blocks (with their notes), and every busy day: what is not the agency's own block is a rental made through Voom
  const load = useCallback(async () => {
    const [own, busyRanges] = await Promise.all([sb.rpc("agency_car_blocks", { p_car_id: id }), sb.rpc("car_busy_dates", { p_car_id: id })]);
    const list = (own.data as Block[] | null) ?? [];
    setBlocks(list);
    const spread = (ranges: { from: string; to: string }[]) => {
      const days = new Set<string>();
      ranges.forEach((r) => { for (let d = parse(r.from); iso(d) <= r.to.slice(0, 10); d.setDate(d.getDate() + 1)) days.add(iso(d)); });
      return days;
    };
    const blocked = spread(list.map((b) => ({ from: b.blocked_from, to: b.blocked_to })));
    const busyDays = spread(((busyRanges.data as { date_from: string; date_to: string }[] | null) ?? []).map((r) => ({ from: r.date_from, to: r.date_to })));
    setMine(blocked);
    setRentals(new Set([...busyDays].filter((d) => !blocked.has(d))));
  }, [id]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    setMessage(null);
    if (!from) return;
    setBusy(true);
    const { data, error } = await sb.rpc("agency_block_dates", { p_car_id: id, p_from: from, p_to: to || from, p_note: note.trim() || null });
    setBusy(false);
    if (error) {
      setMessage({ tone: "error", text: error.message.includes("OVERLAPS_BOOKING") ? t.errOverlap : error.message.includes("PAST_DATES") ? t.errPast : t.errGeneric });
      return;
    }
    setFrom(""); setTo(""); setNote("");
    setMessage({ tone: "success", text: Number((data as { pending?: number } | null)?.pending ?? 0) > 0 ? t.waiting : t.done });
    load();
  };

  const free = async (blockId: string) => {
    setBusy(true);
    await sb.rpc("agency_unblock_dates", { p_block_id: blockId });
    setBusy(false);
    setFreeing(null);
    load();
  };

  return (
    <BlockedDaysView lang={lang} dict={dict} carId={id} blocks={blocks} rentals={rentals} mine={mine} from={from} to={to} note={note} busy={busy} freeing={freeing} message={message}
      onPick={(f, e) => { setFrom(f); setTo(e); setMessage(null); }} onNote={setNote} onAdd={add} onFreeAsk={setFreeing} onFree={free} />
  );
}
