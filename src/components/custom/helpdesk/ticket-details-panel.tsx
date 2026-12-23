"use client";

import { createContext, useContext, useMemo, useState } from "react";
import {
  IconArrowUpRight,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconCircleCheck,
  IconClockHour4,
  IconCopy,
  IconCrown,
  IconMail,
  IconMapPin,
  IconPencil,
  IconPhone,
  IconPlus,
  IconRefresh,
  IconShoppingBag,
  IconSparkles,
  IconTag,
  IconUserPlus,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import Link from "next/link";
import { toast } from "sonner";

import { AssigneeSelect } from "@/components/custom/assignee-select";
import { CustomerAvatar } from "@/components/custom/customer-avatar";
import { LoadingState } from "@/components/custom/loading-state";
import { SearchInput } from "@/components/custom/search-input";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ticketRef } from "@/components/custom/ticket-priority-bar";
import { useNow } from "@/hooks/use-now";
import { ShipmentBadge } from "@/components/ui/status-badge";
import { capitalizeText, formatDate } from "@/lib/helpers";
import { formatCountdown, slaDueLabel } from "@/lib/sla";
import {
  CHANNEL_META,
  DEFAULT_TICKET_LANGUAGE,
  DEFAULT_TICKET_SENTIMENT,
  isTicketChange,
  SUPPORTED_LANGUAGES,
  TICKET_SENTIMENTS,
  ticketChangeTitle,
  type TicketLanguage,
  type TicketSentiment,
} from "@/lib/ticket-options";
import { cn } from "@/lib/utils";
import { LANGUAGE_DETECTED_NOTE } from "@/lib/config";
import type {
  SlaTarget,
  SupportTicket,
  SupportTicketActivityItem,
  SupportTicketCustomer,
  SupportTicketPriority,
  SupportTicketSla,
  SupportTicketStatus,
  SupportTicketTagData,
} from "@/redux/api-slice/support-ticket-slice";
import { SUPPORT_TICKET_CHANGE_TYPES } from "@/redux/api-slice/support-ticket-slice";
import type { StaffMember } from "@/redux/api-slice/tenancy-slice";
import type {
  OrderData,
  ThreadTicketData,
} from "@/redux/api-slice/thread-slice";

// --- Shared look --------------------------------------------------------

/** The statuses a ticket can be in, each with its colour. */
export const STATUS_META: Record<
  SupportTicketStatus,
  { label: string; text: string }
> = {
  open: { label: "Open", text: "text-blue-600" },
  reopen: { label: "Reopen", text: "text-pink-600" },
  snoozed: { label: "Snoozed", text: "text-amber-600" },
  waiting_for_customer: {
    label: "Waiting for Customer",
    text: "text-violet-600",
  },
  resolved: { label: "Resolved", text: "text-emerald-600" },
  closed: { label: "Closed", text: "text-zinc-500" },
};

export const PRIORITY_META: Record<SupportTicketPriority, { label: string }> = {
  low: { label: "Low" },
  normal: { label: "Normal" },
  high: { label: "High" },
  urgent: { label: "Urgent" },
};

/** A sentiment's text colour, drawn like a status. */
export const SENTIMENT_META: Record<TicketSentiment, { text: string }> = {
  positive: { text: "text-emerald-600" },
  neutral: { text: "text-zinc-500" },
  negative: { text: "text-red-600" },
};

const STATUS_MENU: SupportTicketStatus[] = [
  "open",
  "reopen",
  "waiting_for_customer",
  "resolved",
  "closed",
];
const PRIORITY_MENU: SupportTicketPriority[] = [
  "low",
  "normal",
  "high",
  "urgent",
];

/** "4 Nov 2026, 1:28 PM". */
export function formatTicketDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}, ${formatTicketTime(value)}`;
}

/** "1:28 PM". */
export function formatTicketTime(value: string | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "4 Nov 2026". */
function formatTicketDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** "4 Nov". */
function formatShortDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

/** An amount in its order's currency, "$4,299.00". */
export function formatMoney(
  amount: string | number | null | undefined,
  currency?: string | null,
) {
  const value = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return `${currency ?? ""} ${value.toFixed(2)}`.trim();
  }
}

/**
 * A length of time in its two largest units: "2h 36m", "1d 0h". With
 * `trim`, a zero second unit is dropped: "13d", "21m".
 */
function formatSpan(minutes: number, trim = false) {
  const total = Math.max(0, Math.round(minutes));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  if (days) return trim && !hours ? `${days}d` : `${days}d ${hours}h`;
  if (hours) return trim && !mins ? `${hours}h` : `${hours}h ${mins}m`;
  return `${mins}m`;
}

/**
 * The ticket's order among the customer's: by its id when the ticket's
 * details sent one, else matched on its number (the ticket list sends only
 * the number).
 */
export function findLinkedOrder(
  orderId: string | null | undefined,
  orders: OrderData[] | null | undefined,
  orderPk?: number | null,
) {
  if (!orders?.length) return null;
  if (orderPk) {
    const byPk = orders.find((order) => order.id === orderPk);
    if (byPk) return byPk;
  }
  if (!orderId) return null;
  const wanted = String(orderId).replace(/^#/, "").trim();
  return (
    orders.find(
      (order) =>
        String(order.order_number ?? "")
          .replace(/^#/, "")
          .trim() === wanted || String(order.order_id ?? "").trim() === wanted,
    ) ?? null
  );
}

/**
 * True inside the phone's full-screen Details page, which shows the same
 * controls as grouped cards with "›" rows instead of pills.
 */
const PhoneLayout = createContext(false);

/** A phone card: the page is grey and each group sits on its own card. */
const PHONE_CARD = "mx-4 mt-3 rounded-2xl border bg-background";

function FieldRow({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const phone = useContext(PhoneLayout);
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3",
        phone ? "min-h-14 px-4 py-2" : "min-h-9",
        className,
      )}
    >
      <span
        className={cn(
          "shrink-0 text-muted-foreground",
          phone ? "text-[15px]" : "text-sm",
        )}
      >
        {label}
      </span>
      <div className="flex min-w-0 justify-end">{children}</div>
    </div>
  );
}

const pillClass =
  "inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-60 disabled:hover:bg-background";
// The value sits at the left; MenuChevron pushes itself to the right edge.
// Wide enough for the longest plain value ("28 Nov 2026, 12:45 PM").
const ticketControlClass = cn(pillClass, "w-48 whitespace-nowrap");

/**
 * A plain value (Channel, SLA, Created by/at) in a box the size of a
 * dropdown, with the same padding and an invisible border, so its text
 * starts exactly where the dropdowns' text does.
 */
const ticketTextValueClass =
  "block w-48 truncate border border-transparent px-2.5 text-left text-sm";

/** A field's value on the phone page: plain text, no pill. */
const phoneValueClass =
  "inline-flex max-w-full min-w-0 items-center gap-2 text-[15px] disabled:cursor-default disabled:opacity-60";

/**
 * What opens a field's menu: a right chevron on the phone page. Hidden, it
 * still takes its space, so a locked field's value stays where it was.
 */
function MenuChevron({ hidden = false }: { hidden?: boolean }) {
  const className = cn("shrink-0 text-muted-foreground", hidden && "invisible");
  return useContext(PhoneLayout) ? (
    <IconChevronRight className={cn("size-4", className)} />
  ) : (
    <IconChevronDown className={cn("ml-auto size-3.5", className)} />
  );
}

function Section({
  icon: SectionIcon,
  title,
  aside,
  children,
}: {
  icon?: Icon;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const phone = useContext(PhoneLayout);
  return (
    <section className={phone ? cn(PHONE_CARD, "p-4") : "border-t px-4 py-4"}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3
          className={cn(
            "flex items-center gap-2 font-semibold",
            phone ? "text-base" : "text-sm",
          )}
        >
          {SectionIcon && !phone ? (
            <SectionIcon className="size-4 text-muted-foreground" />
          ) : null}
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

// --- SLA ----------------------------------------------------------------

type SlaRow = {
  key: string;
  label: string;
  value: string;
  eventAt: string | null;
  tone: "success" | "danger";
  fraction: number;
  caption: string;
};

const SLA_LABELS: Record<"first_reply" | "every_reply" | "resolution", string> =
  {
    first_reply: "First Response",
    every_reply: "Next Response",
    resolution: "Resolution",
  };

function slaRows(sla: SupportTicketSla, now: number): SlaRow[] {
  return (["first_reply", "every_reply", "resolution"] as const)
    .map((key): SlaRow | null => {
      const target: SlaTarget = sla[key];
      if (!target || target.status === "not_applicable" || !target.due_at) {
        return null;
      }
      const due = new Date(target.due_at).getTime();
      const span = (target.target_minutes ?? 0) * 60000;
      const start = span ? due - span : due;
      const targetLabel = target.target_minutes
        ? `Target ${formatSpan(target.target_minutes)}`
        : "";

      if (target.completed_at) {
        const done = new Date(target.completed_at).getTime();
        const late = Boolean(target.breached_at) || done > due;
        return {
          key,
          label: SLA_LABELS[key],
          eventAt: target.completed_at || target.breached_at,
          value: late
            ? `Overdue by ${formatSpan((done - due) / 60000, true)}`
            : `Met in ${formatSpan((done - start) / 60000, true)}`,
          tone: late ? "danger" : "success",
          fraction: late ? 1 : span ? Math.min(1, (done - start) / span) : 1,
          caption: late
            ? `${targetLabel} · ${key === "resolution" ? "resolved late" : "replied late"}`
            : targetLabel,
        };
      }

      const remaining = due - now;
      // Only overdue rows are shown; "Due in" comes from `slaDueLabel`.
      if (remaining >= 0 && !target.breached_at) return null;
      return {
        key,
        label: SLA_LABELS[key],
        eventAt: target.breached_at || target.due_at,
        value: `Overdue by ${formatCountdown(Math.abs(remaining))}`,
        tone: "danger",
        fraction: 1,
        caption: [
          targetLabel,
          `started ${formatTicketTime(new Date(start).toISOString())}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    })
    .filter((row): row is SlaRow => row !== null);
}

function latestBreachedSlaRow(
  sla: SupportTicketSla | null | undefined,
  now: number,
) {
  return (sla ? slaRows(sla, now) : [])
    .filter((row) => row.tone === "danger")
    .sort((a, b) => {
      const aTime = a.eventAt ? new Date(a.eventAt).getTime() : 0;
      const bTime = b.eventAt ? new Date(b.eventAt).getTime() : 0;
      return bTime - aTime;
    })[0];
}

// --- Tags ---------------------------------------------------------------

function TagsSection({
  ticket,
  isClosed,
  availableTags,
  isTagPickerOpen,
  onTagPickerOpenChange,
  tagsLoading,
  isLoadingMoreTags,
  hasMoreTags,
  onLoadMoreTags,
  tagSearch,
  onTagSearchChange,
  onAddTag,
  onRequestTagRemoval,
}: TagProps & { ticket: SupportTicket; isClosed: boolean }) {
  const search = tagSearch.trim();
  const assigned = (id?: number) => ticket.tags.some((tag) => tag.id === id);
  // Its cross takes a tag off, as does unticking it in Add Tag.
  const removable = !isClosed;

  return (
    <Section icon={IconTag} title="Tags">
      <div className="flex flex-wrap items-center gap-2">
        {ticket.tags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex max-w-full items-center gap-1 rounded-md bg-sky-100 px-3 py-1 text-sm text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
          >
            <span className="truncate">{tag.name}</span>
            {removable && tag.id ? (
              <button
                type="button"
                aria-label={`Remove tag ${tag.name}`}
                className="opacity-60 hover:opacity-100"
                onClick={() => tag.id && onRequestTagRemoval(tag.id)}
              >
                <IconX className="size-3.5" />
              </button>
            ) : null}
          </span>
        ))}
      </div>
      {/* Modal: below `xl` the panel is a drawer, which locks scrolling and
          taps outside itself, and a popover is drawn outside it. */}
      <Popover
        modal
        open={isTagPickerOpen}
        onOpenChange={onTagPickerOpenChange}
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={isClosed}
          >
            <IconPlus data-icon="inline-start" />
            Add Tag
          </Button>
        </PopoverTrigger>
        {/* No taller than the room on screen: the list shrinks and
            scrolls instead of running off a phone's bottom edge. */}
        <PopoverContent
          align="start"
          className="max-h-(--radix-popover-content-available-height) w-72 p-0"
        >
          <div className="p-2">
            <SearchInput
              value={tagSearch}
              onChange={onTagSearchChange}
              placeholder="Search tags"
              label="Search tags"
            />
          </div>
          <div className="max-h-64 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1 pb-1">
            {tagsLoading && !isLoadingMoreTags ? (
              <LoadingState label="Loading tags…" className="py-6" />
            ) : (
              <>
                {availableTags.map((tag) => {
                  const checked = assigned(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={checked}
                      className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        if (!tag.id) return;
                        if (checked) onRequestTagRemoval(tag.id);
                        else onAddTag(tag.id);
                      }}
                    >
                      {/* Drawn, not <Checkbox>: that is a button, and a
                          button can't sit inside this one. */}
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-[4px] border shadow-xs",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input",
                        )}
                      >
                        {checked ? <IconCheck className="size-3.5" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {tag.name}
                      </span>
                    </button>
                  );
                })}
                {availableTags.length === 0 ? (
                  <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                    {search ? "No tags found." : "No tags available."}
                  </p>
                ) : null}
                {hasMoreTags ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    disabled={isLoadingMoreTags}
                    onClick={onLoadMoreTags}
                  >
                    {isLoadingMoreTags ? "Loading…" : "Load More"}
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </Section>
  );
}

// --- Orders -------------------------------------------------------------

function fulfillmentBadge(status: string | null) {
  const value = (status ?? "unfulfilled").toLowerCase();
  if (value === "fulfilled") {
    return { label: "Fulfilled", className: "bg-emerald-100 text-emerald-700" };
  }
  if (value.includes("partial")) {
    return {
      label: "Partially Fulfilled",
      className: "bg-amber-100 text-amber-700",
    };
  }
  return {
    label: capitalizeText(value.replace(/_/g, " ")),
    className: "bg-amber-100 text-amber-700",
  };
}

function itemCount(order: OrderData) {
  const count =
    order.items?.reduce((sum, item) => sum + (item.quantity || 0), 0) ?? 0;
  return `${count} Item${count === 1 ? "" : "s"}`;
}

function OrderCard({
  order,
  expandable,
}: {
  order: OrderData;
  expandable?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const badge = fulfillmentBadge(order.fulfillment_status);
  const number = String(order.order_number ?? "").replace(/^#/, "");
  // On the phone page the order sits straight on its card, paid state as a chip.
  const phone = useContext(PhoneLayout);
  const paid = order.financial_status
    ? capitalizeText(order.financial_status.replace(/_/g, " "))
    : null;

  return (
    <div
      className={
        phone ? "overflow-hidden" : "overflow-hidden rounded-lg border"
      }
    >
      <button
        type="button"
        className={cn(
          "flex w-full items-start justify-between gap-2 py-3 text-left",
          phone ? "px-0" : "px-3",
          expandable ? "hover:bg-muted/50" : "cursor-default",
        )}
        onClick={() => expandable && setExpanded((open) => !open)}
        aria-expanded={expandable ? expanded : undefined}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold">#{number}</span>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] font-medium",
                badge.className,
              )}
            >
              {badge.label}
            </span>
            {phone && paid ? (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {paid}
              </span>
            ) : null}
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {formatTicketDate(order.created_at)} · {itemCount(order)}
            {paid && !phone ? ` · ${paid}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className={cn(
              "font-semibold",
              expandable ? "text-primary" : "text-foreground",
            )}
          >
            {formatMoney(order.total_price, order.currency)}
          </span>
          {expandable ? (
            expanded ? (
              <IconChevronUp className="size-4 text-muted-foreground" />
            ) : (
              <IconChevronDown className="size-4 text-muted-foreground" />
            )
          ) : null}
        </div>
      </button>
      {expandable && expanded ? (
        <div className="border-t bg-muted/30 px-3 py-3 text-sm">
          {order.items?.map((item, index) => (
            <div
              key={`${item.sku}-${index}`}
              className="flex items-start gap-3 py-1.5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background">
                {order.item_images?.[String(item.product_id)] ? (
                  // Product images come from arbitrary store CDNs, so
                  // next/image's domain allowlist can't cover them.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={order.item_images[String(item.product_id)]}
                    alt={item.name}
                    className="size-full object-contain"
                  />
                ) : (
                  <IconShoppingBag className="size-4 text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-tight">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.sku ? `${item.sku} · ` : ""}Qty {item.quantity}
                </p>
              </div>
              <span className="shrink-0">
                {formatMoney(item.total_price ?? item.price, order.currency)}
              </span>
            </div>
          ))}
          <dl className="mt-2 flex flex-col gap-1.5 border-t pt-2">
            {[
              ["Subtotal", formatMoney(order.subtotal_price, order.currency)],
              ["Shipping", formatMoney(order.total_shipping, order.currency)],
              ["Tax", formatMoney(order.total_tax, order.currency)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div className="flex justify-between font-semibold">
              <dt>Total</dt>
              <dd className="text-primary">
                {formatMoney(order.total_price, order.currency)}
              </dd>
            </div>
          </dl>
          <dl className="mt-2 flex flex-col gap-1.5 border-t pt-2">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Payment</dt>
              <dd className="truncate">{order.gateway || "—"}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Payment Status</dt>
              <dd>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  {capitalizeText(
                    (order.financial_status ?? "unknown").replace(/_/g, " "),
                  )}
                </span>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Shipping Method</dt>
              <dd className="truncate">{order.shipping_method || "—"}</dd>
            </div>
            {order.tracking_number ? (
              <div className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">Tracking</dt>
                <dd className="truncate font-mono">
                  {order.tracking_url ? (
                    <a
                      href={order.tracking_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {order.tracking_number}
                    </a>
                  ) : (
                    order.tracking_number
                  )}
                </dd>
              </div>
            ) : null}
            {order.shipment_status ? (
              <div className="flex items-center justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">Shipment</dt>
                <dd>
                  <ShipmentBadge status={order.shipment_status} />
                </dd>
              </div>
            ) : null}
            {order.shipment_last_scan ? (
              <div className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">Last scan</dt>
                <dd className="truncate" title={order.shipment_last_scan}>
                  {order.shipment_last_scan}
                </dd>
              </div>
            ) : null}
            {order.shipment_expected_at &&
            order.shipment_status !== "delivered" ? (
              <div className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">Expected</dt>
                <dd>{formatDate(order.shipment_expected_at)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Pick one of the customer's orders for the ticket. The list is the one
 * the sidebar already holds, searched here by order number.
 */
function OrderPicker({
  orders,
  linkedId,
  loading,
  disabled,
  onPick,
  children,
}: {
  orders: OrderData[];
  linkedId: number | null;
  loading?: boolean;
  disabled?: boolean;
  onPick: (orderId: number) => void;
  /** The trigger button. */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wanted = search.trim().replace(/^#/, "").toLowerCase();
  const shown = wanted
    ? orders.filter((order) =>
        String(order.order_number ?? "")
          .replace(/^#/, "")
          .toLowerCase()
          .includes(wanted),
      )
    : orders;

  return (
    // Modal: below `xl` the panel is a drawer, which locks scrolling and
    // taps outside itself, and a popover is drawn outside it.
    <Popover
      modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild disabled={disabled}>
        {children}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-(--radix-popover-content-available-height) w-80 p-0"
      >
        <div className="p-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by order number"
            label="Search orders"
          />
        </div>
        <div className="max-h-72 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1 pb-1">
          {loading ? (
            <LoadingState label="Loading orders…" className="py-6" />
          ) : shown.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {wanted ? "No orders found." : "This customer has no orders."}
            </p>
          ) : (
            shown.map((order) => {
              const linked = order.id === linkedId;
              const badge = fulfillmentBadge(order.fulfillment_status);
              return (
                <button
                  key={order.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={linked}
                  disabled={linked}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent"
                  onClick={() => {
                    setOpen(false);
                    setSearch("");
                    onPick(order.id);
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">
                        #{String(order.order_number ?? "").replace(/^#/, "")}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[11px] font-medium",
                          badge.className,
                        )}
                      >
                        {badge.label}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {formatTicketDate(order.created_at)} · {itemCount(order)}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatMoney(order.total_price, order.currency)}
                  </span>
                  {linked ? (
                    <IconCheck className="size-4 shrink-0 text-primary" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function LinkedOrderSection({
  ticket,
  orders,
  onOrdersSync,
  orderSyncLoading,
  ordersDisabled,
  ordersLoading,
  canEdit,
  orderUpdating,
  onOrderChange,
  onRequestOrderUnlink,
}: {
  ticket: SupportTicket;
  orders?: OrderData[] | null;
  onOrdersSync: () => void;
  orderSyncLoading?: boolean;
  ordersDisabled?: boolean;
  ordersLoading?: boolean;
  /** Open ticket with a customer: the order can be linked, changed or removed. */
  canEdit: boolean;
  orderUpdating?: boolean;
  onOrderChange?: (orderId: number) => void;
  /** Asks first, then unlinks. */
  onRequestOrderUnlink?: () => void;
}) {
  const order = findLinkedOrder(ticket.order_id, orders, ticket.order);
  const phone = useContext(PhoneLayout);
  const editable = canEdit && Boolean(onOrderChange);
  const linkedId = order?.id ?? ticket.order ?? null;

  const picker = (label: string, icon: Icon) => {
    const PickerIcon = icon;
    return (
      <OrderPicker
        orders={orders ?? []}
        linkedId={linkedId}
        loading={ordersLoading}
        disabled={orderUpdating}
        onPick={(orderId) => onOrderChange?.(orderId)}
      >
        <Button variant="outline" size="sm" disabled={orderUpdating}>
          <PickerIcon data-icon="inline-start" />
          {label}
        </Button>
      </OrderPicker>
    );
  };

  const actions =
    editable && ticket.order_id ? (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {picker("Change Order", IconPencil)}
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={orderUpdating}
          onClick={onRequestOrderUnlink}
        >
          <IconX data-icon="inline-start" />
          Remove
        </Button>
      </div>
    ) : null;

  return (
    <Section
      title="Linked Order"
      aside={
        order?.admin_url ? (
          <a
            href={order.admin_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-0.5 text-sm text-primary hover:underline"
          >
            {phone ? "Store Admin" : "Open In Store Admin"}
            <IconArrowUpRight className="size-3.5" />
          </a>
        ) : null
      }
    >
      {order ? (
        <OrderCard order={order} expandable />
      ) : ticket.order_id ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-3">
          <div>
            <p className="font-semibold">#{ticket.order_id}</p>
            <p className="text-xs text-muted-foreground">
              Order details not synced yet.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={orderSyncLoading || ordersDisabled}
            onClick={onOrdersSync}
          >
            <IconRefresh
              data-icon="inline-start"
              className={cn(orderSyncLoading && "animate-spin")}
            />
            Sync
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">No order linked.</p>
          {editable ? (
            <div className="mt-3">{picker("Link Order", IconPlus)}</div>
          ) : null}
        </>
      )}
      {actions}
    </Section>
  );
}

// --- Ticket tab -----------------------------------------------------------

type TagProps = {
  availableTags: SupportTicketTagData[];
  isTagPickerOpen: boolean;
  onTagPickerOpenChange: (open: boolean) => void;
  tagsLoading: boolean;
  isLoadingMoreTags: boolean;
  hasMoreTags: boolean;
  onLoadMoreTags: () => void;
  tagSearch: string;
  onTagSearchChange: (value: string) => void;
  onAddTag: (tagId: number) => void;
  /** Asks first: taking a tag off can change the ticket's SLA. */
  onRequestTagRemoval: (tagId: number) => void;
};

export type TicketDetailsProps = TagProps & {
  ticket: SupportTicket;
  /** Adds the Copilot tab; left out when no store is selected. */
  copilot?: {
    storeCode: string;
    ticketId: number;
    /** Changes whenever the ticket does, so Copilot re-checks its buttons. */
    refreshKey: string;
    onInsertDraft: (text: string) => void;
  };
  /** Resolved or closed: the fields are read-only. */
  isClosed: boolean;
  /** Which statuses the ticket can move to from where it is. */
  allowedStatuses: SupportTicketStatus[];
  /** Asks first: every status change emails the customer. */
  onRequestStatus: (status: SupportTicketStatus) => void;
  onPriorityChange: (priority: SupportTicketPriority) => void;
  staff: StaffMember[];
  canAssign: boolean;
  onAssign: (staffId: number | null) => void;
  onLanguageSentimentChange: (payload: {
    language?: TicketLanguage;
    sentiment?: TicketSentiment;
  }) => void;
  customer: SupportTicketCustomer | null;
  customerName: string;
  ordersLoading?: boolean;
  onOrdersSync: () => void;
  orderSyncLoading?: boolean;
  ordersDisabled?: boolean;
  /** Links the ticket to one of its customer's orders, or changes it. */
  onOrderChange?: (orderId: number) => void;
  /** Asks first, then unlinks the ticket's order. */
  onRequestOrderUnlink?: () => void;
  orderUpdating?: boolean;
  otherTickets: ThreadTicketData[];
  otherTicketsLoading?: boolean;
  onLinkCustomer: () => void;
  onOpenTicket: (ticketId: number) => void;
  activity: SupportTicketActivityItem[];
  activityLoading?: boolean;
};

function AssigneePicker({
  ticket,
  staff,
  canAssign,
  isClosed,
  onAssign,
}: Pick<
  TicketDetailsProps,
  "ticket" | "staff" | "canAssign" | "isClosed" | "onAssign"
>) {
  const assignee = ticket.internal_assignee;
  return (
    <AssigneeSelect
      noun="ticket"
      hideLabel
      compact
      // Value at the left, like the other fields; the chevron or lock (its
      // last icon) at the right. Same gap and chevron colour as the others.
      // The name (the last span) may shrink here, so a long one truncates
      // with "…" instead of pushing the chevron out of the box.
      triggerClassName="h-8 w-48 gap-1.5 rounded-md justify-start [&>span:last-of-type]:flex-1 [&>svg:last-child]:ml-auto [&>svg:last-child]:text-muted-foreground"
      agents={staff.map((member) => ({
        email: member.email,
        name: `${member.first_name} ${member.last_name}`.trim() || member.email,
        role: member.role,
      }))}
      currentAgent={assignee?.email ?? null}
      currentAgentName={assignee?.name}
      disabled={!canAssign || isClosed}
      onReassign={(email) =>
        onAssign(staff.find((member) => member.email === email)?.id ?? null)
      }
    />
  );
}

function LanguagePicker({
  language,
  disabled,
  note,
  onChange,
}: {
  language: TicketLanguage;
  disabled: boolean;
  /** The footer: who last changed the language, or that the AI detected it. */
  note: string;
  onChange: (language: TicketLanguage) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const name =
    SUPPORTED_LANGUAGES.find((item) => item.code === language)?.name ??
    language;
  const term = search.trim().toLowerCase();
  const matches = SUPPORTED_LANGUAGES.filter((item) =>
    item.name.toLowerCase().includes(term),
  );
  const phone = useContext(PhoneLayout);

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={phone ? phoneValueClass : ticketControlClass}
          disabled={disabled}
        >
          {/* A long name truncates instead of pushing the chevron out. */}
          <span className="min-w-0 truncate">{name}</span>
          <MenuChevron hidden={disabled} />
        </button>
      </PopoverTrigger>
      {/* Fits the room on screen, keeping the search and the note. */}
      <PopoverContent
        align="end"
        className="max-h-(--radix-popover-content-available-height) w-64 p-0"
      >
        <div className="p-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search languages"
            label="Search languages"
          />
        </div>
        <div className="max-h-60 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1 pb-1">
          {matches.map((item) => (
            <button
              key={item.code}
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
              onClick={() => {
                setOpen(false);
                if (item.code !== language) onChange(item.code);
              }}
            >
              {item.name}
              {item.code === language ? (
                <span className="flex items-center gap-1 text-xs font-medium text-primary">
                  Detected
                  <IconCheck className="size-4" />
                </span>
              ) : null}
            </button>
          ))}
          {matches.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              No languages found.
            </p>
          ) : null}
        </div>
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">
          {note}
        </p>
      </PopoverContent>
    </Popover>
  );
}

function TicketTab(props: TicketDetailsProps) {
  const {
    ticket,
    isClosed,
    allowedStatuses,
    onRequestStatus,
    onPriorityChange,
    onLanguageSentimentChange,
  } = props;
  const status = STATUS_META[ticket.status];
  const language = ticket.language ?? DEFAULT_TICKET_LANGUAGE;
  const sentiment = ticket.sentiment ?? DEFAULT_TICKET_SENTIMENT;
  const channel =
    ticket.channel === "web"
      ? "Web Chat"
      : (CHANNEL_META[ticket.channel]?.label ?? capitalizeText(ticket.channel));
  const creator =
    ticket.created_by?.name ||
    ticket.created_by?.email ||
    (ticket.created_by_type === "ai"
      ? "AI Agent"
      : ticket.created_by_type
        ? capitalizeText(ticket.created_by_type)
        : null);
  const phone = useContext(PhoneLayout);
  const now = useNow(1000);
  const valueClass = phone ? phoneValueClass : ticketControlClass;

  const statusRow = (
    <FieldRow label="Status">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(valueClass, phone && "font-medium")}
          >
            {status.label}
            {ticket.status === "reopen" && (ticket.reopen_count ?? 0) > 0
              ? ` (${ticket.reopen_count})`
              : ""}
            <MenuChevron />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {STATUS_MENU.map((option) => {
            const meta = STATUS_META[option];
            const current = option === ticket.status;
            return (
              <DropdownMenuItem
                key={option}
                disabled={!current && !allowedStatuses.includes(option)}
                onSelect={() => !current && onRequestStatus(option)}
                className="gap-2.5 py-2"
              >
                <span className="flex-1">{meta.label}</span>
                {current ? <IconCheck className="size-4 text-primary" /> : null}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </FieldRow>
  );

  const priorityRow = (
    <FieldRow label="Priority">
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={isClosed}>
          <button type="button" className={valueClass} disabled={isClosed}>
            {PRIORITY_META[ticket.priority].label}
            <MenuChevron hidden={isClosed} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {PRIORITY_MENU.map((option) => (
            <DropdownMenuItem
              key={option}
              onSelect={() =>
                option !== ticket.priority && onPriorityChange(option)
              }
              className="gap-2.5 py-2"
            >
              <span className="flex-1">{PRIORITY_META[option].label}</span>
              {option === ticket.priority ? (
                <IconCheck className="size-4 text-primary" />
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </FieldRow>
  );

  // Only owners and managers (who can reassign) see the assignee; agents don't.
  const assigneeRow = props.canAssign ? (
    <FieldRow label="Assignee">
      <AssigneePicker {...props} />
    </FieldRow>
  ) : null;

  // The newest language change in the activity (newest first), if an agent
  // made one: then the note says who, instead of the AI having detected it.
  const languageChange = props.activity.find(
    (item) => item.type === SUPPORT_TICKET_CHANGE_TYPES.LANGUAGE_CHANGED,
  );
  const languageNote =
    languageChange && isTicketChange(languageChange)
      ? `${ticketChangeTitle(languageChange)}${languageChange.actor ? ` by ${languageChange.actor}` : ""}.`
      : LANGUAGE_DETECTED_NOTE;

  const languageRow = (
    <FieldRow label="Language">
      <LanguagePicker
        language={language}
        disabled={isClosed}
        note={languageNote}
        onChange={(next) => onLanguageSentimentChange({ language: next })}
      />
    </FieldRow>
  );

  // On the phone page these three sit on a card with inset dividers.
  const insetRow = phone ? "px-0" : undefined;
  const textClass = phone ? "text-[15px]" : "text-sm";
  // Desktop: left-aligned under the dropdowns' text; phone: as before.
  const plainValueClass = phone
    ? cn("truncate", textClass)
    : ticketTextValueClass;

  const channelRow = (
    <FieldRow label="Channel" className={insetRow}>
      <span className={plainValueClass}>{channel}</span>
    </FieldRow>
  );

  const latestBreach = latestBreachedSlaRow(ticket.sla, now);
  const dueLabel = latestBreach ? null : slaDueLabel(ticket.sla, now);
  const slaRow = (
    <FieldRow label="SLA" className={insetRow}>
      <span
        className={cn(
          plainValueClass,
          latestBreach
            ? "font-medium text-red-600"
            : !dueLabel && "text-muted-foreground",
        )}
      >
        {latestBreach ? `${latestBreach.value}` : (dueLabel ?? "—")}
      </span>
    </FieldRow>
  );

  const sentimentRow = (
    <FieldRow label="Sentiment" className={insetRow}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={isClosed}>
          <button type="button" className={valueClass} disabled={isClosed}>
            {capitalizeText(sentiment)}
            <MenuChevron hidden={isClosed} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {TICKET_SENTIMENTS.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onSelect={() =>
                option.value !== sentiment &&
                onLanguageSentimentChange({ sentiment: option.value })
              }
              className="gap-2.5 py-2"
            >
              <span className="flex-1">{option.label}</span>
              {option.value === sentiment ? (
                <IconCheck className="size-4 text-primary" />
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </FieldRow>
  );

  const createdRow = (
    <>
      {creator ? (
        <FieldRow label="Created By" className={insetRow}>
          <span className={plainValueClass}>{creator}</span>
        </FieldRow>
      ) : null}
      <FieldRow label="Created At" className={insetRow}>
        <span className={plainValueClass}>
          {phone
            ? `${formatShortDate(ticket.created_at)}, ${formatTicketTime(ticket.created_at)}`
            : formatTicketDateTime(ticket.created_at)}
        </span>
      </FieldRow>
    </>
  );

  const tags = <TagsSection {...props} />;
  const linkedOrder = (
    <LinkedOrderSection
      ticket={ticket}
      orders={props.customer?.orders}
      onOrdersSync={props.onOrdersSync}
      orderSyncLoading={props.orderSyncLoading}
      ordersDisabled={props.ordersDisabled}
      ordersLoading={props.ordersLoading}
      // Only the ticket customer's orders can be linked, and a resolved or
      // closed ticket is read-only.
      canEdit={!isClosed && Boolean(props.customer)}
      orderUpdating={props.orderUpdating}
      onOrderChange={props.onOrderChange}
      onRequestOrderUnlink={props.onRequestOrderUnlink}
    />
  );

  // The phone page groups the fields as the design does: what an agent
  // changes first, then the SLA and tags, then the read-only facts.
  if (phone) {
    return (
      <div className="pb-4">
        <div className={cn(PHONE_CARD, "divide-y")}>
          {statusRow}
          {priorityRow}
          {assigneeRow}
          {languageRow}
        </div>
        {tags}
        <div className={cn(PHONE_CARD, "divide-y px-4")}>
          {sentimentRow}
          {channelRow}
          {slaRow}
          {createdRow}
        </div>
        {linkedOrder}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-1.5 px-4 py-4">
        {statusRow}
        {priorityRow}
        {sentimentRow}
        {assigneeRow}
        {languageRow}
        {channelRow}
        {slaRow}
        {createdRow}
      </div>
      {tags}
      {linkedOrder}
    </>
  );
}

// --- Customer tab ---------------------------------------------------------

type AddressLike = {
  phone?: string | null;
  city?: string | null;
  province?: string | null;
  province_code?: string | null;
  country?: string | null;
  country_code?: string | null;
};

const VISIBLE_OTHER_ORDERS = 1;
const VISIBLE_OTHER_TICKETS = 2;

function CustomerTab({
  ticket,
  customer,
  customerName,
  ordersLoading,
  onOrdersSync,
  orderSyncLoading,
  ordersDisabled,
  otherTickets,
  otherTicketsLoading,
  onLinkCustomer,
}: TicketDetailsProps) {
  const orders = useMemo(() => customer?.orders ?? [], [customer?.orders]);
  const linked = findLinkedOrder(ticket.order_id, orders, ticket.order);

  if (!customer) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <CustomerAvatar name={customerName} size="size-12" />
        <div>
          <p className="font-semibold">{customerName}</p>
          <p className="text-sm text-muted-foreground">
            This ticket isn&apos;t linked to a customer yet.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onLinkCustomer}>
          <IconUserPlus data-icon="inline-start" />
          Link Customer
        </Button>
      </div>
    );
  }

  const address = (customer.addresses?.[0] ?? null) as AddressLike | null;
  const shipping = orders[0]?.shipping_address as
    | (AddressLike & Record<string, unknown>)
    | undefined;
  const phone =
    address?.phone ||
    orders.find((order) => order.customer_phone)?.customer_phone;
  const place = [
    address?.city ?? shipping?.city,
    address?.province_code ?? address?.province,
    address?.country ?? shipping?.country,
  ]
    .filter(Boolean)
    .join(", ");
  const currency = orders[0]?.currency;
  const lifetime = orders.reduce(
    (sum, order) => sum + (Number(order.total_price) || 0),
    0,
  );
  const otherOpen = otherTickets.filter(
    (item) =>
      item.status === "open" ||
      item.status === "reopen" ||
      item.status === "waiting_for_customer",
  ).length;
  const others = orders.filter((order) => order.id !== linked?.id);
  const shownOrders = others.slice(0, VISIBLE_OTHER_ORDERS);
  const shownTickets = otherTickets.slice(0, VISIBLE_OTHER_TICKETS);
  const isShopify = customer.admin_url?.startsWith(
    "https://admin.shopify.com/",
  );
  const platform = isShopify ? "Shopify Customer" : "Customer";
  const firstName = customerName.split(" ")[0];

  return (
    <>
      <div className="px-4 py-4">
        <div className="flex items-start gap-3">
          <CustomerAvatar name={customerName} size="size-11" />
          <div className="min-w-0 flex-1">
            {/* The name stands in for the old Shopify/Profile button: store
                admin when there is one, else our own customer page, either
                way in a new tab so the ticket stays open here. */}
            <Link
              href={customer.admin_url || `/crm/customers/${customer.id}`}
              target="_blank"
              rel="noreferrer"
              className="flex max-w-full items-center gap-1 text-base font-semibold hover:underline"
            >
              <span className="truncate">{customerName}</span>
              <IconArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
            <p className="text-xs text-muted-foreground">
              {platform} · {orders.length} Order{orders.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y rounded-lg border text-sm">
          {customer.email ? (
            <div className="flex items-center gap-3 px-3 py-2.5">
              <IconMail className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{customer.email}</span>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Copy email"
                onClick={() => {
                  void navigator.clipboard?.writeText(customer.email);
                  toast.success("Email copied");
                }}
              >
                <IconCopy className="size-3.5" />
              </Button>
            </div>
          ) : null}
          {phone ? (
            <div className="flex items-center gap-3 px-3 py-2.5">
              <IconPhone className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{phone}</span>
            </div>
          ) : null}
          {place ? (
            <div className="flex items-center gap-3 px-3 py-2.5">
              <IconMapPin className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{place}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-3 px-3 py-2.5">
            <IconClockHour4 className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              Customer since{" "}
              {/* Same rule and format as the Catalog customer page. */}
              {formatDate(customer.registered_at ?? customer.created_at)}
            </span>
          </div>
        </div>
      </div>

      <Section title="Overview">
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: "Lifetime Value", value: formatMoney(lifetime, currency) },
            {
              label: "Avg. Order Value",
              value: formatMoney(
                orders.length ? lifetime / orders.length : 0,
                currency,
              ),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="min-w-0 rounded-lg border px-3 py-2.5"
            >
              <p className="truncate text-xs text-muted-foreground">
                {stat.label}
              </p>
              <p className="mt-0.5 truncate text-lg font-semibold">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Other Orders"
        aside={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Sync orders"
              title="Sync Orders"
              disabled={orderSyncLoading || ordersDisabled}
              onClick={onOrdersSync}
            >
              <IconRefresh
                className={cn("size-3.5", orderSyncLoading && "animate-spin")}
              />
            </Button>
            {others.length > VISIBLE_OTHER_ORDERS ? (
              <Link
                href={`/crm/orders?search=${encodeURIComponent(customer.email)}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-primary hover:underline"
              >
                View All {orders.length}
              </Link>
            ) : null}
          </div>
        }
      >
        {ordersLoading ? (
          <LoadingState label="Loading orders…" className="py-4" />
        ) : shownOrders.length === 0 ? (
          <p className="text-sm text-muted-foreground">No other orders.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {shownOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Other Tickets"
        aside={
          otherOpen > 0 ? (
            <span className="rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
              {otherOpen} Open
            </span>
          ) : null
        }
      >
        {otherTicketsLoading ? (
          <LoadingState label="Loading tickets…" className="py-4" />
        ) : shownTickets.length === 0 ? (
          <p className="text-sm text-muted-foreground">No other tickets.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {shownTickets.map((item) => (
              <Link
                key={item.id}
                href={`/helpdesk?ticket=${item.id}&status=${item.status}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {item.subject}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {ticketRef(item.ticket_id)} ·{" "}
                    {formatShortDate(item.created_at)} ·{" "}
                    {STATUS_META[item.status as SupportTicketStatus]?.label ??
                      capitalizeText(item.status)}
                  </span>
                </span>
                <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
            {otherTickets.length > VISIBLE_OTHER_TICKETS ? (
              <Link
                href={`/helpdesk?search=${encodeURIComponent(customer.email)}`}
                target="_blank"
                rel="noreferrer"
                className="self-start text-sm font-medium text-primary hover:underline"
              >
                View All Tickets From {firstName}
              </Link>
            ) : null}
          </div>
        )}
      </Section>
    </>
  );
}

// --- Activity tab ---------------------------------------------------------

function ActivityPill({ status }: { status: string }) {
  const meta = STATUS_META[status as SupportTicketStatus];
  const tone: Record<string, string> = {
    open: "bg-blue-100 text-blue-700",
    reopen: "bg-pink-100 text-pink-700",
    snoozed: "bg-amber-100 text-amber-700",
    waiting_for_customer: "bg-violet-100 text-violet-700",
    resolved: "bg-emerald-100 text-emerald-700",
    closed: "bg-zinc-100 text-zinc-600",
  };
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-[11px] font-medium",
        tone[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {meta?.label ?? capitalizeText(status)}
    </span>
  );
}

const CREATED_BY_LABEL: Record<string, string> = {
  ai: "AI Agent",
  agent: "Agent",
  email: "Email",
};

// Who changed a status when no person did: the audit record's source.
const STATUS_SOURCE_LABEL: Record<string, string> = {
  auto_close: "Auto-close",
};

function ActivityTab({
  activity,
  activityLoading,
}: Pick<TicketDetailsProps, "activity" | "activityLoading">) {
  if (activityLoading) {
    return <LoadingState label="Loading activity…" className="py-8" />;
  }
  if (activity.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        No activity yet.
      </p>
    );
  }

  return (
    <ol className="relative flex flex-col gap-5 px-4 py-4 before:absolute before:top-7 before:bottom-7 before:left-[29px] before:w-px before:bg-border">
      {activity.map((item, index) => {
        const by =
          item.actor ??
          (item.type === "created" && item.to_value
            ? (CREATED_BY_LABEL[item.to_value] ?? capitalizeText(item.to_value))
            : item.type === "status_changed" && item.source
              ? (STATUS_SOURCE_LABEL[item.source] ?? null)
              : null);
        const icon =
          item.type === "created" ? (
            <IconPlus className="size-3.5 text-primary" />
          ) : item.type === SUPPORT_TICKET_CHANGE_TYPES.TAG_ADDED ||
            item.type === SUPPORT_TICKET_CHANGE_TYPES.TAG_REMOVED ? (
            <IconTag className="size-3.5 text-violet-600" />
          ) : item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_LINKED ||
            item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_CHANGED ||
            item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_UNLINKED ? (
            <IconShoppingBag className="size-3.5 text-sky-600" />
          ) : isTicketChange(item) ? (
            <IconPencil className="size-3.5 text-amber-600" />
          ) : item.type === "assigned" ? (
            <IconArrowUpRight className="size-3.5 text-blue-600" />
          ) : (
            <IconCircleCheck className="size-3.5 text-emerald-600" />
          );
        const title =
          item.type === "created" ? (
            "Ticket created"
          ) : isTicketChange(item) ? (
            ticketChangeTitle(item)
          ) : item.type === "status_changed" ? (
            <span className="flex flex-wrap items-center gap-1.5">
              Status changed
              {item.from_value ? (
                <>
                  <ActivityPill status={item.from_value} />
                  <IconArrowRight className="size-3 text-muted-foreground" />
                </>
              ) : null}
              {item.to_value ? <ActivityPill status={item.to_value} /> : null}
            </span>
          ) : !item.to_value ? (
            <>Unassigned {item.from_value}</>
          ) : !item.from_value ? (
            <>Assigned to {item.to_value}</>
          ) : (
            <>
              Reassigned from {item.from_value} to {item.to_value}
            </>
          );
        return (
          <li
            key={`${item.type}-${item.created_at}-${index}`}
            className="relative flex items-start gap-3"
          >
            <span className="z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-background">
              {icon}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="text-sm font-medium">{title}</div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {by ? `${by} · ` : ""}
                {formatTicketDateTime(item.created_at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// --- The panel ------------------------------------------------------------

function PanelTabs({
  closeButton,
  ...props
}: TicketDetailsProps & { closeButton?: boolean }) {
  const phone = useContext(PhoneLayout);

  return (
    <Tabs defaultValue="ticket" className="flex min-h-0 flex-1 flex-col gap-0">
      {phone ? (
        <div className="flex shrink-0 items-center gap-1 px-2 pt-2">
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="Back to ticket">
              <IconChevronLeft className="size-5" />
            </Button>
          </SheetClose>
          <h2 className="text-lg font-semibold">Details</h2>
        </div>
      ) : null}
      <div
        className={cn(
          "flex shrink-0 items-end justify-between border-b px-4",
          phone ? "h-14" : "h-16",
        )}
      >
        <TabsList
          variant="line"
          className={cn(
            "p-0 group-data-horizontal/tabs:h-auto",
            phone ? "w-full gap-0" : "gap-4",
          )}
        >
          {[
            { value: "ticket", label: "Ticket" },
            { value: "customer", label: "Customer" },
            { value: "activity", label: "Activity" },
          ].map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={cn(
                "h-12 rounded-none px-1 pb-3 text-[15px] after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-active:font-semibold",
                phone ? "flex-1" : "flex-none",
              )}
            >
              {tab.label}
              {tab.value === "activity" && props.activity.length > 0 ? (
                <span className="rounded-md bg-primary/10 px-1.5 text-xs font-semibold text-primary">
                  {props.activity.length}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
        {closeButton && !phone ? (
          <SheetClose asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Close details"
              className="mb-3"
            >
              <IconX className="size-4" />
            </Button>
          </SheetClose>
        ) : null}
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-x-hidden overflow-y-auto",
          phone && "bg-muted/50",
        )}
      >
        <TabsContent value="ticket">
          <TicketTab {...props} />
        </TabsContent>
        <TabsContent value="customer">
          <CustomerTab {...props} />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityTab
            activity={props.activity}
            activityLoading={props.activityLoading}
          />
        </TabsContent>
      </div>
    </Tabs>
  );
}

/**
 * The open ticket's details beside the conversation: its fields, SLA, tags
 * and linked order; the customer behind it; and its history.
 *
 * Docked from `xl`; narrower, it opens as a drawer from the conversation's
 * "Details" button, and on a phone as a full-screen Details page.
 */
export function TicketDetailsPanel({
  open,
  onOpenChange,
  ...props
}: TicketDetailsProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const phone = useIsMobile();

  return (
    <>
      <aside className="hidden min-h-0 w-[360px] shrink-0 flex-col overflow-hidden border-l bg-background xl:flex 2xl:w-[380px]">
        <PanelTabs
          {...props}
          // The tag picker's open state is shared, so only the panel on
          // screen gets it; the hidden one would open a second list.
          isTagPickerOpen={props.isTagPickerOpen && !open}
        />
      </aside>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className={cn(
            "gap-0 overflow-hidden p-0 xl:hidden",
            phone
              ? "data-[side=right]:w-full data-[side=right]:max-w-none data-[side=right]:border-l-0 data-[side=right]:sm:max-w-none"
              : "w-full data-[side=right]:sm:max-w-md",
          )}
        >
          <SheetTitle className="sr-only">Ticket details</SheetTitle>
          <SheetDescription className="sr-only">
            The ticket&apos;s fields, its customer and its history.
          </SheetDescription>
          <PhoneLayout.Provider value={phone}>
            <PanelTabs
              {...props}
              closeButton
              isTagPickerOpen={props.isTagPickerOpen && open}
            />
          </PhoneLayout.Provider>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** The right column before a ticket is chosen, and while one loads. */
export function TicketDetailsPlaceholder({
  loading,
  label,
}: {
  loading?: boolean;
  label: string;
}) {
  return (
    <aside className="hidden w-[360px] shrink-0 flex-col items-center justify-center border-l px-6 text-center xl:flex 2xl:w-[380px]">
      {loading ? (
        <LoadingState label={label} />
      ) : (
        <p className="text-sm text-muted-foreground">{label}</p>
      )}
    </aside>
  );
}
