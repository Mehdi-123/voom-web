"use client";

import { FormEvent, ReactNode, useState } from "react";
import { formatPhone, isValidPhone, parsePhone, type Country } from "@/lib/phone";
import { useDash } from "./DashContext";
import PhoneInput from "./PhoneInput";
import { ProfileSection, SectionButton } from "./ProfileParts";
import { LockIcon, PhoneIcon } from "@/components/Icons";
import { ErrorNote, Field, GhostButton, PrimaryButton, TextInput } from "./ui";

/** The name and phone of an account: shown as plain facts, and turned into a form only when Edit is pressed. */
export default function ProfileDetails({ title, nameLabel, name, phone, phoneRequired, onSave, fixed, lockedTitle }: {
  title: string; nameLabel: string; name: string; phone: string | null | undefined; phoneRequired?: boolean;
  /** Stores the new values; true when it worked. */ onSave: (name: string, phone: string) => Promise<boolean>;
  /** Facts that cannot be changed here, in a locked panel; `lockedTitle` says why. */ fixed?: { label: string; value: ReactNode }[]; lockedTitle?: string;
}) {
  const { dict, lang } = useDash();
  const t = dict.dash;
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState(name);
  const [country, setCountry] = useState<Country>(parsePhone(phone).country);
  const [number, setNumber] = useState(parsePhone(phone).number);

  function edit() {
    const stored = parsePhone(phone);
    setDraft(name); setCountry(stored.country); setNumber(stored.number);
    setError(null); setSaved(false); setEditing(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) { setError(t.auth.required); return; }
    if ((phoneRequired || number.trim()) && !isValidPhone(country, number)) { setError(t.auth.invalidPhone); return; }
    setSaving(true);
    setError(null);
    const ok = await onSave(draft.trim(), number.trim() ? formatPhone(country, number) : "");
    setSaving(false);
    if (!ok) { setError(t.common.error); return; }
    setEditing(false);
    setSaved(true);
  }

  return (
    <ProfileSection
      title={title}
      action={editing ? null : <span className="flex items-center gap-3">{saved ? <span className="text-sm font-semibold text-go">✓ {t.common.saved}</span> : null}<SectionButton onClick={edit}>{t.common.edit}</SectionButton></span>}
    >
      {editing ? (
        <form onSubmit={submit} className="space-y-6 pt-2">
          <Field label={nameLabel}><TextInput value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="name" autoFocus /></Field>
          <Field group label={t.profile.phone}>
            <PhoneInput lang={lang} labels={{ country: t.auth.phoneCountry, search: t.auth.phoneSearch, none: t.auth.phoneNone }} country={country} onCountry={setCountry} value={number} onChange={setNumber} />
          </Field>
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          {/* Cancel, then Save, at the right of the card in every language */}
          <div dir="ltr" className="flex flex-wrap justify-end gap-3">
            <GhostButton type="button" onClick={() => setEditing(false)} disabled={saving}>{t.common.cancel}</GhostButton>
            <PrimaryButton type="submit" loading={saving} className="sm:w-auto sm:min-w-40">{saving ? t.common.saving : t.common.save}</PrimaryButton>
          </div>
        </form>
      ) : (
        <div>
          {/* The name is in the header above; the phone is what renters call */}
          <div className="flex items-center gap-3.5 rounded-2xl bg-fg/[0.05] px-4 py-3.5">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-volt/15 text-volt-soft"><PhoneIcon className="h-[18px] w-[18px]" /></span>
            <div className="min-w-0">
              <p className="text-xs text-fg/55">{t.profile.phone}</p>
              <p dir="ltr" className="font-display text-xl font-extrabold [overflow-wrap:anywhere] rtl:text-end">{phone || "—"}</p>
            </div>
          </div>
          {fixed && fixed.length > 0 ? (
            <dl className="mt-4 rounded-2xl border border-dashed border-fg/15 px-4 py-3.5">
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-fg/55"><LockIcon className="h-3.5 w-3.5" />{lockedTitle}</p>
              {fixed.map((f) => (
                <div key={f.label} className="flex items-center justify-between gap-6 border-t border-fg/10 py-2.5 first-of-type:border-t-0">
                  <dt className="shrink-0 text-sm text-fg/55">{f.label}</dt>
                  <dd className="min-w-0 text-end font-semibold [overflow-wrap:anywhere]">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      )}
    </ProfileSection>
  );
}

