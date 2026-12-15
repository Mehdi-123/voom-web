"use client";

import { useState } from "react";
import { sb } from "@/lib/supabase-browser";
import { resizeToJpeg } from "@/lib/image";
import { useAuth } from "./AuthProvider";
import { useDash } from "./DashContext";
import { Loading } from "./dash-ui";
import IdentityCard from "./IdentityCard";
import ProfileDetails from "./ProfileDetails";
import { AppOnlyNote, ProfileHero, ProfilePage, ProfileSection, StrikeMeter } from "./ProfileParts";
import SecurityCard from "./SecurityCard";

/** The renter's profile: photo, name, phone, identity check, password, and what only the app can do. */
export default function MyProfile() {
  const { user, renter, refresh } = useAuth();
  const { dict } = useDash();
  const t = dict.dash;
  const m = t.me;
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  if (!user || !renter) return <Loading />;

  async function saveDetails(name: string, phone: string) {
    const [meta, row] = await Promise.all([
      sb.auth.updateUser({ data: { name, phone } }),
      sb.from("profiles").update({ name, phone: phone || null }).eq("id", user!.id),
    ]);
    if (meta.error || row.error) return false;
    await refresh();
    return true;
  }

  async function changePhoto(file: File) {
    if (!user) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) { setPhotoError(t.auth.fileType); return; }
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const blob = await resizeToJpeg(file, 600);
      const path = `${user.id}/avatar`;
      const up = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (up.error) throw up.error;
      // The address never changes, so a version is added to make browsers fetch the new picture
      const url = `${sb.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      const { error: err } = await sb.from("profiles").update({ avatar_url: url }).eq("id", user.id);
      if (err) throw err;
      await refresh();
    } catch {
      setPhotoError(m.photoFailed);
    }
    setPhotoBusy(false);
  }

  return (
    <ProfilePage>
      <ProfileHero name={renter.name} image={renter.avatar_url} title={m.changePhoto} onPick={changePhoto} busy={photoBusy} error={photoError}>
        <span>{user.email}</span>
      </ProfileHero>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <IdentityCard />
          <ProfileDetails title={m.detailsTitle} nameLabel={m.name} name={renter.name ?? ""} phone={renter.phone} onSave={saveDetails} />
        </div>

        <div className="space-y-6">
          <ProfileSection title={m.reliabilityTitle}>
            <div className="flex items-center justify-between gap-4">
              <StrikeMeter count={renter.strike_count} />
              <span className={`font-display text-3xl font-extrabold ${renter.strike_count === 0 ? "text-go" : renter.strike_count === 1 ? "text-warn" : "text-danger"}`}>{renter.strike_count}/3</span>
            </div>
            <p className="mt-3 text-sm text-fg/55">{m.strikesHint}</p>
          </ProfileSection>
          <SecurityCard email={user.email ?? ""} />
          <AppOnlyNote items={m.appOnlyItems} />
        </div>
      </div>
    </ProfilePage>
  );
}
