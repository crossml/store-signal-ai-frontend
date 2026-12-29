import { Suspense } from "react";

import GuestDetail from "@/clients/guest-detail";
import { generatePageMetadata } from "@/lib/generate-page-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ guestId: string }>;
}) {
  const { guestId } = await params;
  return generatePageMetadata({ type: "guest", id: guestId });
}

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
