"use client";

import { ButtonHTMLAttributes, ChangeEvent, ReactNode, useRef } from "react";
import Image from "next/image";
import { BellIcon, CameraIcon } from "@/components/Icons";
import { useDash } from "./DashContext";
import { Initial } from "./dash-ui";
import { Spinner } from "./ui";

/** The frame of a profile page: its blocks one under the other, with a little room at the sides. */
export function ProfilePage({ children }: { children: ReactNode }) {
  return <div className="space-y-6 sm:px-6 lg:px-16">{children}</div>;
}

/** The top of every profile page: a coloured band, the picture overlapping it (click it to change it, when allowed) and the name. */
export function ProfileHero({ name, image, square, plain, title, onPick, busy, error, children }: {
  name: string | null | undefined; image?: string | null; /** A logo is a rounded square, a person's photo a circle. */ square?: boolean; /** No coloured band: the picture sits at the start of the card, for a person whose cover nobody can change. */ plain?: boolean; /** What the camera button is called. */ title?: string;
  /** Given, the picture can be changed; the camera button shows. */ onPick?: (file: File) => void; busy?: boolean; error?: string | null; children?: ReactNode;
}) {
  const { dict } = useDash();
  const input = useRef<HTMLInputElement>(null);
  const shape = square ? "rounded-3xl" : "rounded-full";

  function picked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPick?.(file);
  }

  return (
    <section className="overflow-hidden rounded-[2rem] border border-fg/10 bg-night">
      {plain ? null : <div aria-hidden className="h-28 bg-gradient-to-br from-volt-deep to-volt-mid sm:h-36" />}
      <div className={`flex flex-col items-start gap-x-6 gap-y-3 px-5 pb-6 sm:flex-row sm:flex-wrap sm:px-8 sm:pb-7 ${plain ? "pt-6 sm:items-center sm:pt-7" : "sm:items-end sm:gap-y-4"}`}>
        <div className={`relative shrink-0 ${plain ? "" : "-mt-12 sm:-mt-16"}`}>
          <span className={`relative flex h-24 w-24 items-center justify-center overflow-hidden bg-night ring-4 ring-night ${plain ? "sm:h-28 sm:w-28" : "sm:h-32 sm:w-32"} ${shape}`}>
            {image ? <Image src={image} alt="" fill sizes="128px" unoptimized className="object-cover" /> : <Initial name={name} className="h-full w-full !rounded-none text-5xl" />}
            {busy ? <span className="absolute inset-0 flex items-center justify-center bg-night/60"><Spinner className="h-7 w-7" /></span> : null}
          </span>
          {onPick ? (
            <>
              <input ref={input} type="file" accept="image/jpeg,image/png" className="sr-only" onChange={picked} />
              <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={title} title={title} className="on-volt absolute -bottom-1 end-0 flex h-10 w-10 items-center justify-center rounded-full bg-volt text-white shadow-lg ring-4 ring-night transition-colors hover:bg-volt-soft disabled:opacity-60">
                <CameraIcon className="h-[18px] w-[18px]" />
              </button>
            </>
          ) : null}
        </div>
        <div className={`min-w-0 sm:flex-1 ${plain ? "" : "sm:pt-4"}`}>
          <h1 className="font-display line-clamp-2 text-balance text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{name ?? dict.dash.customer.title}</h1>
          {children ? <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-fg/60">{children}</div> : null}
        </div>
      </div>
      {error ? <p role="alert" className="border-t border-danger/25 bg-danger/10 px-6 py-3 text-sm sm:px-8">{error}</p> : null}
    </section>
  );
}

/** A block of a profile page: a small title, an optional action beside it, and the content. */
export function ProfileSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-fg/10 bg-night p-6">
      <div className="mb-2 flex min-h-9 items-center justify-between gap-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-fg/60">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One fact in a section: its label and its value. */
export function ProfileRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-t border-fg/10 py-3.5 first:border-t-0">
      <dt className="shrink-0 text-sm text-fg/55">{label}</dt>
      <dd className="min-w-0 text-end font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** A small button for a section: Edit, Change. */
export function SectionButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className="rounded-full bg-fg/[0.07] px-4 py-1.5 text-sm font-semibold transition-colors hover:bg-fg/15">{children}</button>;
}

/** Three bars for the three strikes a renter can get: filled ones are warm, and red once the account is close to suspension. */
export function StrikeMeter({ count, max = 3, className = "" }: { count: number; max?: number; className?: string }) {
  const fill = count >= 2 ? "bg-danger" : "bg-warn";
  return (
    <span className={`inline-flex gap-1.5 ${className}`} role="img" aria-label={`${count}/${max}`}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={`h-2 w-8 rounded-full ${i < count ? fill : "bg-fg/15"}`} />)}
    </span>
  );
}

/** What the website cannot do, and where to do it. */
export function AppOnlyNote({ items }: { items: string[] }) {
  const { dict } = useDash();
  const p = dict.dash.profile;
  return (
    <section className="rounded-3xl border border-dashed border-fg/20 p-6">
      <p className="flex items-center gap-3 font-bold"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-volt/20 text-volt-soft"><BellIcon className="h-4 w-4" /></span>{p.appOnlyTitle}</p>
      <p className="mt-3 text-sm text-fg/60">{p.appOnlyText}</p>
      <ul className="mt-3 space-y-2 text-sm text-fg/80">
        {items.map((item) => <li key={item} className="flex gap-2"><span aria-hidden className="text-volt-soft">•</span>{item}</li>)}
      </ul>
    </section>
  );
}
