import { encodeId } from "@/lib/id-cipher";
import { getDb } from "@/lib/tenant-context";
import { queueScope, scopedThreadFilter } from "@/db/access";
import { store, supportTicket } from "@/lib/drizzle/schema";
import { and, desc, eq, sql } from "drizzle-orm";

/**
 * A ticket's display ID, as Django's `get_display_ticket_id` gives it: the
 * stored one (e.g. "ABC-10001"), or for a ticket older than that column the
 * same ID built from the store code's first 3 letters and the key + 10000.
 */
const displayTicketId = sql<string>`coalesce(
  ${supportTicket.ticketId},
  upper(left(${store.code}, 3)) || '-' || (${supportTicket.id} + 10000)
)`;

/**
 * Port of Django `ThreadSupportTicketsAPIView.get_queryset`:
 *   SupportTicket.objects.filter(thread_id=thread_id)  (Meta.ordering = ["-created_at"])
 *
 * Keys mirror SupportTicketSerializer's output exactly (snake_case, DRF shape;
 * write-only thread_id/store_code and the constant success_message are omitted,
 * `platform`/`status` are not in the serializer's field list).
 */
export async function list_thread_tickets(thread_id: string) {
  const db = getDb();
  const tickets = await db
    .select({
      id: supportTicket.id,
      thread: supportTicket.threadId,
      customer: supportTicket.customerId,
      // The display ID ("ABC-10001"), not the key: shown to people as it is.
      ticket_id: displayTicketId,
      subject: supportTicket.subject,
      description: supportTicket.description,
      created_at: supportTicket.createdAt,
      updated_at: supportTicket.updatedAt,
    })
    .from(supportTicket)
    .innerJoin(store, eq(store.id, supportTicket.storeId))
    .where(
      and(
        scopedThreadFilter(supportTicket.threadId, thread_id),
        // An agent sees only tickets assigned to them or to nobody.
        queueScope(supportTicket.internalAssigneeId) ?? undefined,
      ),
    )
    .orderBy(desc(supportTicket.createdAt));

  // Django sends these relations by name as tokens too (core/middleware.py).
  return tickets.map((ticket) => ({
    ...ticket,
    thread: ticket.thread && encodeId(ticket.thread),
    customer: ticket.customer && encodeId(ticket.customer),
  }));
}
