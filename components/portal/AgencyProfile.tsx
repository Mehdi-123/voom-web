"use client";

import { useState } from "react";
import { sb } from "@/lib/supabase-browser";
import { resizeToJpeg } from "@/lib/image";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Loading, StatusBadge } from "./dash-ui";
import { IdIcon, PinIcon } from "@/components/Icons";
import { AppOnlyNote, ProfileHero, ProfilePage } from "./ProfileParts";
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
      <ProfileHero plain name={agency.name} image={agency.logo_url} square title={p.changeLogo} onPick={changeLogo} busy={logoBusy} error={logoError}>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg/70"><PinIcon className="h-4 w-4" />{localizedCityName(agency.city, lang)}</span>
        {agency.registration_number ? <span dir="ltr" title={p.registration} className="inline-flex items-center gap-1.5 rounded-full bg-fg/[0.07] px-3 py-1 text-xs font-bold text-fg/75"><IdIcon className="h-3.5 w-3.5" />{agency.registration_number}</span> : null}
        <StatusBadge status={agency.approval_status} label={t.status[agency.approval_status]} />
      </ProfileHero>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ProfileDetails title={p.detailsTitle} nameLabel={p.name} name={agency.name} phone={agency.phone} phoneRequired onSave={saveDetails}
          lockedTitle={p.fixedTitle}
          fixed={[
            { label: p.city, value: localizedCityName(agency.city, lang) },
            { label: p.address, value: <span dir="auto">{agency.address ?? "—"}</span> },
            { label: p.registration, value: agency.registration_number ?? "—" },
          ]}
        />

        <div className="space-y-6">
          <SecurityCard email={user.email ?? ""} />
          <AppOnlyNote items={p.appOnlyItems} />
        </div>
      </div>
    </ProfilePage>
  );
}
