import type { CopilotMessage } from "@/lib/copilot";
import type {
  SupportTicket,
  SupportTicketActivityItem,
  SupportTicketMessage,
} from "@/redux/api-slice/support-ticket-slice";

export const SLA_TARGET_LABELS = {
  first_reply: "First reply",
  every_reply: "Every reply",
  resolution: "Resolution",
} as const;

function customerName(ticket: SupportTicket): string | null {
  const c = ticket.customer;
  if (c && typeof c === "object") {
    return c.name || `${c.first_name} ${c.last_name}`.trim() || c.email;
  }
  return ticket.customer_name ?? null;
}

/** Events the activity API doesn't send, built from data already in the store. */
export function buildExtraActivity(
  ticket: SupportTicket | null,
  messages: SupportTicketMessage[],
  copilotMessages: CopilotMessage[],
  agentName: (id: number) => string | null,
): SupportTicketActivityItem[] {
  const items: SupportTicketActivityItem[] = [];

  for (const m of messages) {
    if (m.id < 0) continue; // optimistic message still sending
    if (m.message_type === "internal") continue; // internal notes hidden
    if (m.sender_type === "customer") {
      items.push({
        type: "customer_message",
        actor: ticket ? customerName(ticket) : null,
        from_value: null,
        to_value: null,
        created_at: m.created_at,
      });
    } else if (m.sender_type === "agent") {
      items.push({
        type: "agent_message",
        actor: agentName(m.agent),
        from_value: null,
        to_value: null,
        created_at: m.created_at,
      });
    }
    // "system" (the opening summary) is skipped on purpose.
  }

  for (const m of copilotMessages) {
    if (m.sender !== "ai") continue;
    items.push({
      type: "copilot_action",
      actor: null,
      from_value: m.action,
      to_value: m.feedback ?? null,
      created_at: m.created_at,
    });
  }

  // Waiting, resolved and closed tickets aren't running against the clock.
  const running = ticket?.status === "open" || ticket?.status === "reopen";
  const targets = Object.keys(
    SLA_TARGET_LABELS,
  ) as (keyof typeof SLA_TARGET_LABELS)[];

  for (const key of targets) {
    const target = ticket?.sla?.[key];
    if (!target || target.status === "not_applicable") continue;

    const due = target.due_at ? Date.parse(target.due_at) : null;
    const end = target.completed_at
      ? Date.parse(target.completed_at)
      : running
        ? Date.now()
        : null;
    const missed = due !== null && end !== null && end > due;

    // Prefer the server's time; otherwise the deadline is when it breached.
    const breachedAt =
      target.breached_at ??
      (missed || target.status === "breached" ? target.due_at : null);
    if (!breachedAt) continue;

    items.push({
      type: "sla_breached",
      actor: null,
      from_value: key,
      to_value: null,
      created_at: breachedAt,
    });
  }
  return items;
}
