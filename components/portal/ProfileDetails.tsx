"use client";

import { FormEvent, ReactNode, useState } from "react";
import { formatPhone, isValidPhone, parsePhone, type Country } from "@/lib/phone";
import { useDash } from "./DashContext";
import PhoneInput from "./PhoneInput";
import { ProfileRow, ProfileSection, SectionButton } from "./ProfileParts";
import { ErrorNote, Field, GhostButton, PrimaryButton, TextInput } from "./ui";

/** The name and phone of an account: shown as plain facts, and turned into a form only when Edit is pressed. */
export default function ProfileDetails({ title, nameLabel, name, phone, phoneRequired, onSave, children }: {
  title: string; nameLabel: string; name: string; phone: string | null | undefined; phoneRequired?: boolean;
  /** Stores the new values; true when it worked. */ onSave: (name: string, phone: string) => Promise<boolean>;
  /** Facts shown under the form that cannot be changed here. */ children?: ReactNode;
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
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" loading={saving} className="sm:w-auto sm:min-w-40">{saving ? t.common.saving : t.common.save}</PrimaryButton>
            <GhostButton type="button" onClick={() => setEditing(false)} disabled={saving}>{t.common.cancel}</GhostButton>
          </div>
        </form>
      ) : (
        <dl>
          <ProfileRow label={nameLabel}>{name || "—"}</ProfileRow>
          <ProfileRow label={t.profile.phone}><span dir="ltr">{phone || "—"}</span></ProfileRow>
        </dl>
      )}
      {children ? <dl className="mt-4 border-t border-fg/10 pt-4">{children}</dl> : null}
    </ProfileSection>
  );
}
