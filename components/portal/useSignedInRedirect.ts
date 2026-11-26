"use client";

import { MutableRefObject, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { readNext } from "@/lib/next-path";
import { useAuth } from "./AuthProvider";

/**
 * Sign-up and password-reset pages are not for someone who is already signed in: coming back to one with the Back button
 * (the browser keeps the page as it was) sends them on to their dashboard instead of showing the code page again.
 * While `hold.current` is true the page is still finishing its own work (checking the code, sending documents, setting a password).
 */
export function useSignedInRedirect(lang: Locale, hold: MutableRefObject<boolean>) {
  const router = useRouter();
  const { ready, user } = useAuth();
  useEffect(() => {
    if (ready && user && !hold.current) router.replace(readNext(lang) ?? `/${lang}/dashboard`);
  }, [ready, user, lang, router, hold]);
}
