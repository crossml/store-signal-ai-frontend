import { Suspense } from "react";

import HelpDesk from "@/clients/helpdesk";

/**
 * Rendered per request. What this screen shows is decided by the
 * query string (filter and ticket), and a statically prerendered page is
 * served from the client router cache for the path alone — so
 * changing only the query could leave the previous view on screen.
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Help Desk",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string | string[] }>;
}) {
  // The address bar carries the ticket as an encrypted token, which only the
  // server can read. The proxy (src/proxy.ts) has rewritten it back to the
  // ticket's id for this render, so it is handed down from here.
  const { ticket } = await searchParams;
  const linkedTicketId = Number(
    (Array.isArray(ticket) ? ticket[0] : ticket) ?? "",
  );

  return (
    <Suspense fallback={null}>
      <HelpDesk linkedTicketId={linkedTicketId} />
    </Suspense>
  );
}
