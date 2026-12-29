import type { Metadata } from "next";

type PageType = "customer" | "order" | "ticket" | "guest" | "thread";

type Props = {
  type: PageType;
  id?: string;
};

export function generatePageMetadata(props: Props): Metadata {
  const labels: Record<PageType, string> = {
    customer: "Customer",
    order: "Order",
    ticket: "Ticket",
    guest: "Guest",
    thread: "Thread",
  };

  return {
    title:
      props.type === "ticket" && !props.id
        ? "Helpdesk"
        : `${labels[props.type]}${props.id ? ` #${props.id}` : ""}`,
  };
}
