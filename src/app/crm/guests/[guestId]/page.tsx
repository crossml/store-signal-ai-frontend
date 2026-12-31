import { Suspense } from "react";

import GuestDetail from "@/clients/guest-detail";

export const metadata = {
  title: "Guest Details",
};

export default async function Page({
  params,
}: {
  params: Promise<{ guestId: string }>;
}) {
  const { guestId } = await params;

  // No SubPageShell, as on the customer page: "Guest #<id>" is the heading.
  return (
    <div className="flex flex-col gap-6 p-4">
      <Suspense fallback={null}>
        <GuestDetail guestId={guestId} />
      </Suspense>
    </div>
  );
}
