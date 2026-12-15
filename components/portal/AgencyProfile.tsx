"use client";

import { useState } from "react";
import { sb } from "@/lib/supabase-browser";
import { resizeToJpeg } from "@/lib/image";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Loading, StatusBadge } from "./dash-ui";
import { AppOnlyNote, ProfileHero, ProfilePage, ProfileRow } from "./ProfileParts";
import ProfileDetails from "./ProfileDetails";
import SecurityCard from "./SecurityCard";
import { localizedCityName } from "@/lib/cities";

export default function AgencyProfile() {
  const { agency, user, refresh } = useAuth();
  const { dict, lang } = useDash();
  const t = dict.dash;
  const p = t.profile;
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  if (!agency || !user) return <Loading />;

  /** The agency's row is what customers and admins read; the account's own details are kept in step. */
  async function saveDetails(name: string, phone: string) {
    const [row, meta] = await Promise.all([
      sb.from("agencies").update({ name, phone }).eq("id", agency!.id),
      sb.auth.updateUser({ data: { agencyName: name, phone } }),
    ]);
    if (row.error || meta.error) return false;
    await refresh();
    return true;
  }

  async function changeLogo(file: File) {
    if (!user || !agency) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) { setLogoError(t.auth.fileType); return; }
    setLogoBusy(true);
    setLogoError(null);
    try {
      const blob = await resizeToJpeg(file, 600);
      const path = `${user.id}-${Date.now()}.jpg`;
      const up = await sb.storage.from("agency-logos").upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (up.error) throw up.error;
      const url = sb.storage.from("agency-logos").getPublicUrl(up.data.path).data.publicUrl;
      const [a, pr] = await Promise.all([sb.from("agencies").update({ logo_url: url }).eq("id", agency.id), sb.from("profiles").update({ avatar_url: url }).eq("id", user.id)]);
      if (a.error || pr.error) throw a.error ?? pr.error;
      await refresh();
    } catch {
      setLogoError(p.logoFailed);
    }
    setLogoBusy(false);
  }

  return (
    <ProfilePage>
      <ProfileHero name={agency.name} image={agency.logo_url} square title={p.changeLogo} onPick={changeLogo} busy={logoBusy} error={logoError}>
        <span>{localizedCityName(agency.city, lang)}</span>
        <StatusBadge status={agency.approval_status} label={t.status[agency.approval_status]} />
      </ProfileHero>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ProfileDetails title={p.detailsTitle} nameLabel={p.name} name={agency.name} phone={agency.phone} phoneRequired onSave={saveDetails}>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-fg/45">{p.fixedTitle}</p>
          <ProfileRow label={p.city}>{localizedCityName(agency.city, lang)}</ProfileRow>
          <ProfileRow label={p.address}>{agency.address ?? "—"}</ProfileRow>
          <ProfileRow label={p.registration}>{agency.registration_number ?? "—"}</ProfileRow>
        </ProfileDetails>

        <div className="space-y-6">
          <SecurityCard email={user.email ?? ""} />
          <AppOnlyNote items={p.appOnlyItems} />
        </div>
      </div>
    </ProfilePage>
  );
}
