import { Suspense } from "react";

import HelpDesk from "@/clients/helpdesk";
import { generatePageMetadata } from "@/lib/generate-page-metadata";

/**
 * Rendered per request. What this screen shows is decided by the
 * query string (filter and ticket), and a statically prerendered page is
 * served from the client router cache for the path alone — so
 * changing only the query could leave the previous view on screen.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string }>;
}) {
  const { ticket } = await searchParams;

  return generatePageMetadata({
    type: "ticket",
    id: ticket,
  });
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <HelpDesk />
    </Suspense>
  );
}
