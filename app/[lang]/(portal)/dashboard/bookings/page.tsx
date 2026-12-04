import { Suspense } from "react";
import BookingsList from "@/components/portal/BookingsList";

// Depends on who is signed in, which only the browser knows: no instant-navigation check
export const instant = false;

export default function Page() {
  return <Suspense><BookingsList /></Suspense>;
}
