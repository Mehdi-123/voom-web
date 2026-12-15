"use client";

import { useState } from "react";
import { useDash } from "./DashContext";
import PasswordForm from "./PasswordForm";
import { ProfileRow, ProfileSection, SectionButton } from "./ProfileParts";

/** How the account is signed in: the email, and the password, which opens its form only when asked. */
export default function SecurityCard({ email }: { email: string }) {
  const { dict } = useDash();
  const p = dict.dash.profile;
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <ProfileSection title={p.securityTitle}>
      <dl>
        <ProfileRow label={p.email}>{email || "—"}</ProfileRow>
        {open ? null : (
          <ProfileRow label={p.security}>
            <span className="flex items-center gap-3">
              {done ? <span className="text-sm font-semibold text-go">✓ {p.passwordUpdated}</span> : <span aria-hidden className="hidden whitespace-nowrap tracking-widest text-fg/60 sm:inline">••••••••</span>}
              <SectionButton onClick={() => { setDone(false); setOpen(true); }}>{p.changePassword}</SectionButton>
            </span>
          </ProfileRow>
        )}
      </dl>
      {open ? <PasswordForm email={email} onDone={() => { setOpen(false); setDone(true); }} onCancel={() => setOpen(false)} /> : null}
    </ProfileSection>
  );
}
