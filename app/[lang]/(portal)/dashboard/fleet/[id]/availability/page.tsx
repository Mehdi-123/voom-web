import { Suspense } from "react";
import BlockedDays from "@/components/portal/BlockedDays";
import { Loading } from "@/components/portal/dash-ui";

// Depends on who is signed in, which only the browser knows: no instant-navigation check
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <BlockedDays />
    </Suspense>
  );
}
