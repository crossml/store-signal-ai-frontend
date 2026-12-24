"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useRef,
  startTransition,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import {
  IconAlarmSnoozeFilled,
  IconArrowsSort,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconDeviceFloppy,
  IconFilter,
  IconInbox,
  IconInfoCircle,
  IconLanguage,
  IconLayoutSidebarRight,
  IconLock,
  IconMessageChatbot,
  IconPaperclip,
  IconSend,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import { DateRangePicker } from "@/components/custom/date-range-picker";
import ReactMarkdown from "react-markdown";
import { remarkTables } from "@/lib/remark-tables";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";
import { useSubSidebar } from "@/hooks/use-sub-sidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePlanFeature } from "@/hooks/use-plan-feature";

import { SyncCustomerOrders } from "@/redux/api-slice/order-slice";
import { ticketRef } from "@/components/custom/ticket-priority-bar";
import { LinkCustomerDialog } from "@/components/custom/link-customer-dialog";
import {
  CustomerAvatar,
  getInitials,
} from "@/components/custom/customer-avatar";
import { CustomerSegmentBadge } from "@/components/custom/customer-segment-badge";
import { MessageAttachments } from "@/components/custom/helpdesk/message-attachments";
import { HiddenTagsBadge, tint } from "@/components/custom/helpdesk/tag-badge";
import { TicketSlaIndicator } from "@/components/custom/helpdesk/ticket-sla";
import { CreateTicketAction } from "@/components/custom/helpdesk/create-ticket-action";
import { HelpdeskViewsMenuItems } from "@/components/custom/helpdesk/helpdesk-nav-panel";
import {
  TicketDetailsPanel,
  TicketDetailsPlaceholder,
  findLinkedOrder,
  formatMoney,
  formatTicketTime,
} from "@/components/custom/helpdesk/ticket-details-panel";
import { LoadingState } from "@/components/custom/loading-state";
import { SearchInput } from "@/components/custom/search-input";

import { extractErrorMessage } from "@/lib/form-errors";
import {
  ACTIVE_FILTER_STYLE,
  DEFAULT_HELPDESK_QUEUE,
  ENDPOINTS,
  TICKET_REPLY_MAX_LENGTH,
} from "@/lib/config";
import {
  SUPPORT_ATTACHMENT_ALLOWED_EXTENSIONS,
  prepareSupportAttachments,
} from "@/lib/support-attachment-constants";
import {
  DEFAULT_TICKET_LANGUAGE,
  CHANNEL_META,
  SUPPORTED_LANGUAGES,
  type TicketLanguage,
  type TicketSentiment,
} from "@/lib/ticket-options";
import {
  helpdeskFilterToQuery,
  helpdeskViewCount,
  helpdeskViewLabel,
  ticketBelongsToHelpdeskFilter,
} from "@/lib/helpdesk-filters";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchSupportTickets,
  refreshFilterCounts,
  setHelpdeskQueue,
  FetchSupportTicketTags,
  SupportTicketStaffAssign,
  FetchSupportTicketDetails,
  SupportTicketMessageSend,
  SupportTicketAgentDraftSave,
  SupportTicketTagAssign,
  SupportTicketTagRemove,
  // SupportMessageImprove,
  SupportTicketSnooze,
  SupportTicketMarkRead,
  SupportTicketAIMessageDraftGenerate,
  SupportTicketCustomerLink,
  SupportTicketStatusUpdate,
  SupportTicketPriorityUpdate,
  SupportTicketOrderUpdate,
  SupportTicketLanguageSentimentUpdate,
  SupportTicketMessagesTranslate,
  SupportTicketActivityFetch,
  FetchCopilotConversation,
  type SupportTicket,
  type SupportTicketActivityItem,
  type SupportTicketCreatedBy,
  type SupportTicketPriority,
  type SupportTicketMessage,
  type SupportTicketCustomer,
  type SupportTicketOrdering,
  type SupportTicketStatus,
  type HelpdeskQueue,
  type SupportTicketTagData,
  type SupportTicketFilterCounts,
  type SupportTicketFilters,
  type SupportTicketStatusCounts,
  type HelpdeskPlatform,
  type SupportSocketPayload,
} from "@/redux/api-slice/support-ticket-slice";
import {
  FetchAssignableStaff,
  FetchStaff,
  type StaffMember,
} from "@/redux/api-slice/tenancy-slice";
import { can } from "@/lib/access-rules";
import { FetchFreshdeskTicketId } from "@/redux/api-slice/thread-slice";
import {
  capitalizeText,
  endOfDay,
  formatRelativeDateTime,
  startOfDay,
} from "@/lib/helpers";
import { CopilotLauncher } from "@/components/custom/helpdesk/copilot-launcher";

import { AI_CALL_COST_LABEL } from "@/lib/config";
import { buildExtraActivity } from "@/lib/ticket-activity";

/** How a reply's delivery to the store's own helpdesk went. */
function HelpdeskDelivery({
  delivery,
}: {
  delivery: NonNullable<SupportTicketMessage["metadata"]["helpdesk_delivery"]>;
}) {
  const { status, platform, error } = delivery;
  if (status === "failed") {
    return (
      <p role="alert" className="mt-1 text-right text-xs text-destructive">
        Not sent to {platform}. {error}
      </p>
    );
  }
  return (
    <p className="mt-1 flex items-center justify-end gap-1 text-xs text-muted-foreground">
      {status === "sent" ? <IconCheck className="size-3.5" /> : null}
      {status === "sent" ? `Sent to ${platform}` : `Sending to ${platform}…`}
    </p>
  );
}

const RichTextArea = dynamic(
  () => import("@/components/custom/rich-text-area"),
  {
    ssr: false,
  },
);

// One empty list for every untagged row, so it compares equal across renders.
const NO_TAGS: SupportTicketTagData[] = [];

// Most tags a ticket row shows; the rest go behind a "+N" chip.
const MAX_ROW_TAGS = 2;

// The row's chip gap (gap-1.5), in pixels.
const ROW_TAG_GAP = 6;

/**
 * A phone: one pane at a time, list or conversation. From `md` (an iPad,
 * either way up) the list stays beside the conversation.
 */
function isPhoneWidth() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches
  );
}

/**
 * How a customer is named on screen. The API sends either a customer object
 * or a bare string, and either may be empty — an unidentified customer is a
 * "Guest", the same word the live chat uses for one.
 */
function customerLabel(
  customer: SupportTicketCustomer | null | string,
): string {
  if (!customer) return "Guest";
  if (typeof customer === "string") return customer.trim() || "Guest";
  return customer.name?.trim() || customer.email?.trim() || "Guest";
}

/** How a channel reads in a ticket row and the conversation. */
function channelLabel(channel: SupportTicket["channel"]) {
  return CHANNEL_META[channel]?.label ?? capitalizeText(channel);
}

/** A high or urgent ticket says so in its row; the others stay quiet. */
const ROW_PRIORITY_CHIP: Partial<Record<SupportTicketPriority, string>> = {
  high: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
  urgent: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
};

function RowChip({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded px-1.5 text-[11px] leading-4 font-medium whitespace-nowrap",
        className,
      )}
      style={style}
    >
      {children}
    </span>
  );
}

const HELPDESK_PLATFORM_NAMES: Record<HelpdeskPlatform, string> = {
  freshdesk: "Freshdesk",
  zendesk: "Zendesk",
  gorgias: "Gorgias",
  intercom: "Intercom",
};

/** Where a ticket was created, if it was on one of the store's helpdesks. */
function HelpdeskOriginBadge({
  origin,
}: {
  origin?: HelpdeskPlatform | "internal";
}) {
  if (!origin || origin === "internal") return null;
  const name = HELPDESK_PLATFORM_NAMES[origin] ?? origin;
  return (
    <span
      title={`Created in ${name}`}
      className="inline-flex h-4 shrink-0 items-center gap-1 rounded border bg-background px-1 text-[11px] leading-4 font-medium text-foreground/80"
    >
      {name}
    </span>
  );
}

function TicketRow({
  ticket,
  active,
  onSelect,
}: {
  ticket: SupportTicket;
  active?: boolean;
  onSelect: () => void;
}) {
  const customerName =
    ticket.customer_name?.trim() || customerLabel(ticket.customer);
  // List rows carry the order's total; a row added from the ticket's details
  // (a deep link) carries the customer's orders instead.
  const order = findLinkedOrder(
    ticket.order_id,
    ticket.customer && typeof ticket.customer === "object"
      ? ticket.customer.orders
      : null,
  );
  const orderTotal = ticket.order_total ?? order?.total_price;
  const orderCurrency = ticket.order_currency ?? order?.currency;
  const unread = !ticket.is_read;
  const priorityChip = ROW_PRIORITY_CHIP[ticket.priority];
  const tags = ticket.tags ?? NO_TAGS;

  // Whole tags only, as many as the line has room for (up to MAX_ROW_TAGS),
  // then "+N". Measured, since the room depends on the list's width and on
  // what else the line carries.
  const tagsBoxRef = useRef<HTMLSpanElement>(null);
  const tagsMeasureRef = useRef<HTMLSpanElement>(null);
  const [shownTags, setShownTags] = useState(
    Math.min(tags.length, MAX_ROW_TAGS),
  );
  useLayoutEffect(() => {
    const box = tagsBoxRef.current;
    const measure = tagsMeasureRef.current;
    if (!box || !measure) return;
    const fit = () => {
      // The measuring copy holds the first tags, then the "+N" chip.
      const widths = Array.from(
        measure.children,
        (child) => (child as HTMLElement).offsetWidth,
      );
      const plus = widths.pop() ?? 0;
      const width = (count: number) => {
        const chips = widths.slice(0, count);
        if (count < tags.length) chips.push(plus);
        return (
          chips.reduce((sum, chip) => sum + chip, 0) +
          Math.max(0, chips.length - 1) * ROW_TAG_GAP
        );
      };
      let count = Math.min(tags.length, MAX_ROW_TAGS);
      while (count > 0 && width(count) > box.clientWidth) count -= 1;
      setShownTags(count);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [tags]);

  const tagChip = (tag: SupportTicketTagData) => (
    <RowChip
      key={tag.id}
      style={
        tag.color
          ? { color: tag.color, backgroundColor: tint(tag.color, 0.12) }
          : undefined
      }
      className={tag.color ? undefined : "bg-muted text-muted-foreground"}
    >
      {tag.name}
    </RowChip>
  );

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
      className={cn(
        "relative flex w-full items-start gap-3 border-b px-4 py-3.5 text-left transition-colors",
        active ? "bg-primary/5" : "hover:bg-muted/50",
      )}
    >
      {active ? (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-[3px] bg-primary"
        />
      ) : null}
      <span className="relative shrink-0">
        <CustomerAvatar name={customerName} size="size-9" />
        {unread ? (
          <span
            aria-label="Unread"
            className="absolute -top-0.5 -left-1 size-3 rounded-[3px] bg-primary ring-2 ring-background"
          />
        ) : null}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[15px] font-semibold text-foreground">
            {customerName}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            {/* Only a ticket being worked on can be late. */}
            {ticket.status === "open" || ticket.status === "reopen" ? (
              <TicketSlaIndicator sla={ticket.sla} />
            ) : null}
            {ticket.is_snoozed ? (
              <IconAlarmSnoozeFilled className="size-3 text-primary" />
            ) : null}
            {formatRelativeDateTime(
              ticket.last_message_at || ticket.created_at,
            )}
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <p
              className={cn(
                "mt-0.5 truncate text-sm",
                unread ? "font-semibold text-foreground" : "text-foreground/80",
              )}
            >
              {ticket.subject}
            </p>
          </TooltipTrigger>
          <TooltipContent className="max-w-80">{ticket.subject}</TooltipContent>
        </Tooltip>
        <div className="mt-1.5 flex min-w-0 items-center gap-1.5 overflow-hidden text-xs text-muted-foreground">
          <span className="shrink-0">
            {ticket.order_id ? `#${ticket.order_id}` : "No Order Linked"}
            {orderTotal
              ? ` · ${formatMoney(orderTotal, orderCurrency).replace(/\.00$/, "")}`
              : ""}
          </span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{channelLabel(ticket.channel)}</span>
          <HelpdeskOriginBadge origin={ticket.origin} />
          <CustomerSegmentBadge
            segment={ticket.customer_segment}
            // The row's own chip size (RowChip), not the default badge's.
            className="h-4 rounded px-1.5 text-[11px] leading-4"
          />
          {priorityChip ? (
            <RowChip className={priorityChip}>
              {capitalizeText(ticket.priority)}
            </RowChip>
          ) : null}
          {tags.length > 0 ? (
            <span
              ref={tagsBoxRef}
              className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden"
            >
              {tags.slice(0, shownTags).map(tagChip)}
              {tags.length > shownTags ? (
                <HiddenTagsBadge
                  tags={tags.slice(shownTags)}
                  label={`+${tags.length - shownTags}`}
                />
              ) : null}
              {/* Off-screen copy the room is measured against. */}
              <span
                ref={tagsMeasureRef}
                aria-hidden
                className="pointer-events-none invisible absolute flex gap-1.5"
              >
                {tags.slice(0, MAX_ROW_TAGS).map(tagChip)}
                <Badge variant="outline">+{tags.length}</Badge>
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
}

const queues = [
  { key: "open", label: "Open" },
  { key: "reopen", label: "Reopen" },
  // Hidden for now: snoozing is not available from the UI yet.
  // { key: "snoozed", label: "Snoozed" },
] as const;

// Statuses that can be picked in the filter popover (one at a time). The
// picked one gets its own tab next to Open and Reopen until the filter is
// cleared.
const statusFilterOptions = [
  // Not a status: lists tickets of every status. First, as the widest choice.
  { key: "all", label: "All" },
  { key: "waiting_for_customer", label: "Waiting" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
] as const;

const DEFAULT_SORT_ORDER: SupportTicketOrdering = "last_updated";

const SORT_OPTIONS: { key: SupportTicketOrdering; label: string }[] = [
  { key: "last_updated", label: "Last Updated" },
  { key: "newest", label: "Newest First" },
  { key: "oldest", label: "Oldest First" },
];

/**
 * Where an agent can move a ticket from the status menu. Mirrors the API:
 * only a resolved ticket can be opened or closed and a closed one only
 * reopened, and snoozed is set from the snooze control, never from here.
 */
const STATUS_TRANSITIONS: Record<SupportTicketStatus, SupportTicketStatus[]> = {
  open: ["waiting_for_customer", "resolved"],
  reopen: ["waiting_for_customer", "resolved"],
  snoozed: ["resolved"],
  waiting_for_customer: ["open", "resolved"],
  resolved: ["open", "closed"],
  closed: ["reopen"],
};

/** Negative so an optimistic message can never collide with a server id. */
const createTempMessageId = () => -Date.now();

/** Copy for the confirmation shown before each status change. */
const STATUS_CONFIRMATIONS = {
  open: {
    title: "Open Ticket",
    description:
      "Are you sure you want to open this ticket? This will mark the ticket as open.",
    action: "Open Ticket",
  },
  waiting_for_customer: {
    title: "Waiting for Customer",
    description:
      "Are you sure you want to mark this ticket as waiting for the customer? The SLA pauses, and the ticket opens again when the customer replies.",
    action: "Mark as Waiting",
  },
  reopen: {
    title: "Reopen Ticket",
    description:
      "Are you sure you want to reopen this ticket? This will mark the ticket as reopened.",
    action: "Reopen Ticket",
  },
  resolved: {
    title: "Mark Ticket As Resolved",
    description:
      "Are you sure this issue has been resolved? This will mark the ticket as resolved.",
    action: "Mark Resolved",
  },
  closed: {
    title: "Close Ticket",
    description:
      "Are you sure you want to close this ticket? This will mark the ticket as closed.",
    action: "Close Ticket",
  },
} as const;

type TicketFilterSelection = {
  priorities: SupportTicketPriority[];
  statuses: (typeof statusFilterOptions)[number]["key"][];
  /** Created date range, API_DATE_FORMAT days; "" when not set. */
  createdFrom: string;
  createdTo: string;
};

const emptyTicketFilters: TicketFilterSelection = {
  priorities: [],
  statuses: [],
  createdFrom: "",
  createdTo: "",
};

/** The known values of a comma-separated param; a hand-edited URL may hold others. */
const pickParam = <T extends string>(param: string, known: readonly T[]) =>
  known.filter((value) => param.split(",").includes(value));

/** Who opened a ticket, as the conversation's opening card says it. */
const CREATED_BY_LABEL: Record<SupportTicketCreatedBy, string> = {
  ai: "AI Agent",
  agent: "an agent",
  email: "an email",
};

const priorityOptions: { value: SupportTicketPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

/** The open view's ticket count, for the list's title. */
function viewCount(
  filter: string,
  counts: SupportTicketFilterCounts | null,
  fallback: number,
) {
  const fixed = helpdeskViewCount(filter, counts);
  if (fixed !== undefined) return fixed;
  const [param, ...rest] = filter.split(":");
  const value = rest.join(":");
  if (param === "tags") {
    return counts?.tags.find((tag) => tag.name === value)?.count ?? fallback;
  }
  if (param === "channel") {
    return (
      counts?.channels.find((channel) => channel.value === value)?.count ??
      fallback
    );
  }
  return fallback;
}

function TicketListPanel({
  rows,
  activeTicketId,
  listStatuses,
  pickedStatuses,
  activeQueue,
  activeFilter,
  filterCounts,
  onQueueChange,
  sortOrder,
  onSortChange,
  onSelectTicket,
  isLoading,
  isLoadingMore,
  hasMore,
  onLoadMore,
  searchValue,
  onSearchChange,
  filters,
  activeFilterCount,
  isFilterOpen,
  onFilterOpenChange,
  onFiltersChange,
  onApplyFilters,
  onClearFilters,
  supportTicketStatusCount,
  className,
}: {
  /** Visibility below `lg`, where list and conversation take turns. */
  className?: string;
  rows: SupportTicket[];
  activeTicketId: number | null;
  /** The status of the selected tab; the list shows only these tickets. */
  listStatuses: SupportTicketStatus[];
  /** The selected tab. */
  activeQueue: HelpdeskQueue;
  /** The status picked in the filter, if any; it gets its own tab. */
  pickedStatuses: HelpdeskQueue[];
  /** The left panel's view (`?filter=`), which names the list. */
  activeFilter: string;
  filterCounts: SupportTicketFilterCounts | null;
  onQueueChange: (queue: HelpdeskQueue) => void;
  sortOrder: SupportTicketOrdering;
  onSortChange: (order: SupportTicketOrdering) => void;
  onSelectTicket: (ticketId: number) => void;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  filters: TicketFilterSelection;
  /** For the Filters button: what the list is filtered by, not the draft. */
  activeFilterCount: number;
  isFilterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onFiltersChange: (filters: TicketFilterSelection) => void;
  onApplyFilters: () => void;
  /** Clears the filters and applies that at once, without "Show Results". */
  onClearFilters: () => void;
  supportTicketStatusCount: SupportTicketStatusCounts;
}) {
  const subSidebar = useSubSidebar();
  const isPhone = useIsMobile();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const title = helpdeskViewLabel(activeFilter, filterCounts);
  // The queues always, plus a tab for the status picked in the filter.
  const tabs = [
    ...queues,
    ...statusFilterOptions.filter((option) =>
      pickedStatuses.includes(option.key),
    ),
  ];
  // The view's total, the same number as in the sidebar.
  const count = viewCount(
    activeFilter,
    filterCounts,
    listStatuses.reduce(
      (total, status) => total + (supportTicketStatusCount?.[status] ?? 0),
      0,
    ),
  );

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    if (!hasMore || isLoading || isLoadingMore) return;
    if (target.scrollHeight - target.scrollTop <= target.clientHeight + 120) {
      onLoadMore();
    }
  };

  const viewsMenu = (withTags: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-w-0 items-center gap-1.5 rounded-md text-left"
          // Holds "Create Ticket" when the left panel is hidden (an iPad).
          data-tour={withTags ? undefined : "helpdesk-views-menu"}
        >
          <span className="truncate text-xl font-semibold tracking-tight">
            {title}
          </span>
          <span className="text-xl font-normal text-muted-foreground">
            {count}
          </span>
          <IconChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-68 p-1.5">
        <HelpdeskViewsMenuItems
          // A phone has its own "+" button beside the menu; on an iPad, and
          // a desktop with the panel hidden, this is the only way to create.
          onCreateTicket={withTags ? undefined : () => setIsCreateOpen(true)}
          withTags={withTags}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const filterButton = (
    <Popover open={isFilterOpen} onOpenChange={onFilterOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className={cn(
            "relative",
            activeFilterCount > 0 && ACTIVE_FILTER_STYLE,
          )}
          aria-label="Filter Tickets"
        >
          <IconFilter className="size-4" />
          {activeFilterCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {activeFilterCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Filter Tickets</p>
          <button
            type="button"
            className="text-sm font-medium text-primary"
            onClick={onClearFilters}
          >
            Clear All
          </button>
        </div>
        <div
          role="group"
          aria-labelledby="ticket-filter-priority"
          className="px-4 py-3"
        >
          <p
            id="ticket-filter-priority"
            className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
          >
            Priority
          </p>
          <div className="flex flex-wrap gap-2">
            {priorityOptions.map((option) => {
              const active = filters.priorities.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      priorities: active
                        ? filters.priorities.filter(
                            (value) => value !== option.value,
                          )
                        : [...filters.priorities, option.value],
                    })
                  }
                  className={cn(
                    "h-8 rounded-md border px-3 text-sm transition-colors",
                    active
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
        <div
          role="group"
          aria-labelledby="ticket-filter-status"
          className="border-t px-4 py-3"
        >
          <p
            id="ticket-filter-status"
            className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
          >
            Status
          </p>
          <div className="flex flex-wrap gap-2">
            {statusFilterOptions.map((option) => {
              const active = filters.statuses.includes(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      // Only one status at a time, since each gets its own tab.
                      statuses: active ? [] : [option.key],
                    })
                  }
                  className={cn(
                    "h-8 rounded-md border px-3 text-sm transition-colors",
                    active
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
        <div
          role="group"
          aria-labelledby="ticket-filter-created"
          className="border-t px-4 py-3"
        >
          <p
            id="ticket-filter-created"
            className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
          >
            Created
          </p>
          {/* Opens rightward, toward the page: two months are wider than
              the panel, and lined up on the right they covered the sidebar. */}
          <DateRangePicker
            from={filters.createdFrom}
            to={filters.createdTo}
            align="start"
            // Two months are wider than a phone screen.
            numberOfMonths={isPhone ? 1 : 2}
            disabled={{ after: new Date() }}
            onRangeChange={(createdFrom, createdTo) =>
              onFiltersChange({ ...filters, createdFrom, createdTo })
            }
          />
        </div>
        <div className="flex justify-end gap-2 border-t p-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onFilterOpenChange(false)}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={onApplyFilters}>
            Show Results
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );

  return (
    <section
      className={cn(
        "h-full min-h-0 w-full min-w-0 flex-col border-r bg-background md:flex md:w-[300px] md:shrink-0 desktop:w-[340px] 2xl:w-[380px]",
        className,
      )}
    >
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 md:border-b">
        <div className="flex min-w-0 items-center gap-2">
          {/* Below xl (iPad, phone) the panel stays shut and its views live
              in this menu — with tags on a phone only, as designed. On a
              desktop they move here only once the panel is hidden. */}
          <div className="min-w-0 md:hidden">{viewsMenu(true)}</div>
          <div className="hidden min-w-0 md:block xl:hidden">
            {viewsMenu(false)}
          </div>
          <div className="hidden min-w-0 xl:block">
            {subSidebar.hidden ? (
              viewsMenu(false)
            ) : (
              <h1 className="flex items-baseline gap-1.5 text-xl font-semibold tracking-tight">
                <span className="truncate">{title}</span>
                <span className="font-normal text-muted-foreground">
                  {count}
                </span>
              </h1>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {filterButton}
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Sort tickets"
                  >
                    <IconArrowsSort className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>
                Sort: {SORT_OPTIONS.find((o) => o.key === sortOrder)?.label}
              </TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Sort By
              </DropdownMenuLabel>
              {SORT_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.key}
                  onSelect={() =>
                    option.key !== sortOrder && onSortChange(option.key)
                  }
                  className="justify-between py-2"
                >
                  {option.label}
                  {option.key === sortOrder ? (
                    <IconCheck className="size-4 text-primary" />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <CreateTicketAction variant="fab" className="md:hidden" />
        </div>
      </header>

      <div className="shrink-0 px-4 pt-1 pb-3 md:pt-3">
        <SearchInput
          className="w-full"
          value={searchValue}
          onChange={onSearchChange}
          placeholder={
            isPhone
              ? "Search name, ticket or order ID"
              : "Search name, email, ticket or order ID"
          }
          label="Search tickets"
        />
      </div>

      {/* Status tabs: a segmented control from `md`, scrolling pills on a
          phone — never a visible scrollbar or clipped labels. */}
      <div className="shrink-0 px-4 pb-3">
        <div className="hidden gap-0.5 rounded-lg bg-muted p-1 md:flex">
          {tabs.map((queue) => {
            const active = activeQueue === queue.key;
            return (
              <button
                key={queue.key}
                type="button"
                aria-pressed={active}
                onClick={() => !active && onQueueChange(queue.key)}
                className={cn(
                  // Sized to fit all four in the narrowest list (300px at `md`).
                  "flex h-8 flex-auto items-center justify-center gap-1 rounded-md px-1 text-xs whitespace-nowrap transition-colors desktop:px-1.5 desktop:text-[13px]",
                  active
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {queue.label}
                <span className={cn(active ? "text-primary" : undefined)}>
                  {supportTicketStatusCount?.[queue.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5 md:hidden">
          {tabs.map((queue) => {
            const active = activeQueue === queue.key;
            return (
              <button
                key={queue.key}
                type="button"
                aria-pressed={active}
                onClick={() => !active && onQueueChange(queue.key)}
                className={cn(
                  "flex h-9 min-w-0 flex-auto items-center justify-center gap-1 rounded-md border px-2 text-[13px] whitespace-nowrap",
                  active
                    ? "border-primary bg-primary font-medium text-primary-foreground"
                    : "bg-background text-foreground",
                )}
              >
                {queue.label} {supportTicketStatusCount?.[queue.key] ?? 0}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto border-t"
        onScroll={handleScroll}
      >
        {/* A fresh list (a search typed or cleared, another view) replaces the
            old rows, so they give way to the loader; loading more keeps them. */}
        {isLoading && (rows?.length === 0 || !isLoadingMore) ? (
          <LoadingState label="Loading tickets…" className="py-10" />
        ) : !rows || rows?.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1 px-6 py-12 text-center">
            <IconInbox className="mb-1 size-7 text-muted-foreground opacity-40" />
            <Typography variant="small" as="p">
              No Tickets Found
            </Typography>
            <Typography variant="muted">
              Try a different view, search, or filter.
            </Typography>
          </div>
        ) : (
          rows?.map((ticket, index) => (
            <TicketRow
              key={`${ticket.id}-${ticket.customer}-${index}`}
              ticket={ticket}
              active={ticket.id === activeTicketId}
              onSelect={() => onSelectTicket(ticket.id)}
            />
          ))
        )}
        {rows?.length > 0 && hasMore && isLoadingMore ? (
          <LoadingState label="Loading more tickets…" className="py-4" />
        ) : null}
      </div>

      <CreateTicketAction
        variant="dialog"
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
      />
    </section>
  );
}

/** The first message of a day says the date as well as the time. */
function messageTime(value: string, withDate: boolean) {
  const date = new Date(value);
  const time = formatTicketTime(value);
  return withDate
    ? `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`
    : time;
}

/**
 * Staff names in a note, wrapped so the markdown renderer can colour them
 * as mentions. Only real teammates' names are matched, so an email address
 * or a stray "@" stays as typed.
 */
function markMentions(text: string, names: string[]) {
  return names
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .reduce(
      (current, name) =>
        current.replace(
          new RegExp(
            `@${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w*])`,
            "g",
          ),
          `**@${name}**`,
        ),
      text,
    );
}

function ConversationPanel({
  ticket,
  messages,
  staff,
  currentUser,
  reply,
  replyError,
  attachments,
  onAttachmentsChange,
  isSending,
  onReplyChange,
  onSend,
  onSaveDraft,
  isClosed,
  onTranslate,
  isTranslating,
  translatedLanguage,
  onBack,
  onShowDetails,
  className,
}: {
  /** Opens the details drawer, for widths where the panel is not docked. */
  onShowDetails: () => void;
  /** Returns to the ticket list. Only offered below `lg`, where the two panes take turns. */
  onBack: () => void;
  className?: string;
  ticket: SupportTicket;
  messages: SupportTicketMessage[];
  /** Who wrote the agent messages and notes. */
  staff: StaffMember[];
  currentUser: { name?: string | null; email?: string | null };
  reply: string;
  replyError?: string | null;
  attachments: File[];
  onAttachmentsChange: (files: File[]) => void;
  isSending: boolean;
  onReplyChange: (value: string) => void;
  /** Reply is the default; internal note and translated reply are deliberate choices. */
  onSend: (
    mode: "reply" | "note" | "customer_language" | "reply_and_resolve",
  ) => void;
  onSaveDraft: () => void;
  isClosed: boolean;
  onTranslate: (code: string) => void;
  isTranslating: boolean;
  /** Language the messages are currently shown in, if translated. */
  translatedLanguage: { code: string; name: string } | null;
}) {
  // Send & Resolve by default; a ticket that can't be resolved falls back
  // to a plain Send (see effectiveSendMode).
  const [selectedSendMode, setSelectedSendMode] = useState<
    "reply" | "customer_language" | "reply_and_resolve"
  >("reply_and_resolve");
  const [noteMode, setNoteMode] = useState(false);
  // On a ticket synced one way the customer is answered on the helpdesk, so
  // only internal notes can be written here.
  const canReply = ticket.helpdesk_can_reply !== false;
  const writingNote = noteMode || !canReply;
  // Opening another ticket goes back to replying, so a note meant for one
  // ticket is never sent to the next one's customer by mistake, or the reverse.
  const [noteTicketId, setNoteTicketId] = useState(ticket.id);
  if (noteTicketId !== ticket.id) {
    setNoteTicketId(ticket.id);
    setNoteMode(false);
  }
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const transitions = STATUS_TRANSITIONS[ticket.status] ?? [];
  // Only offered while resolving is a legal move for the ticket's status.
  const canResolve = transitions.includes("resolved");
  // The ticket may have moved on since "send and resolve" was picked.
  const effectiveSendMode =
    selectedSendMode === "reply_and_resolve" && !canResolve
      ? "reply"
      : selectedSendMode;
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const handleAttachmentChange = (event: ChangeEvent<HTMLInputElement>) => {
    const result = prepareSupportAttachments(
      Array.from(event.target.files ?? []),
      attachments,
    );
    result.errors.forEach((error) => toast.error(error));
    onAttachmentsChange(result.files);
    event.target.value = "";
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [ticket.id, messages.length]);
  const isPhone = useIsMobile();

  // Tickets from before these fields existed come back without them.
  const ticketLanguage = ticket.language ?? DEFAULT_TICKET_LANGUAGE;
  const customerName = customerLabel(ticket.customer);
  const firstName = customerName.split(" ")[0];
  // The chat the ticket came from: live support while it is open, the
  // threads page once closed, and no link when there is none.
  const chatHref = ticket.thread
    ? ticket.thread_is_active
      ? `/support/?chat=${ticket.thread}`
      : `/threads/${ticket.thread}`
    : null;
  const staffNames = staff.map((member) =>
    `${member.first_name} ${member.last_name}`.trim(),
  );

  /** Who wrote an agent message or note. */
  const authorOf = (message: SupportTicketMessage) => {
    if (message.id < 0) return currentUser.name || "You";
    const member = staff.find((candidate) => candidate.id === message.agent);
    if (member) {
      return `${member.first_name} ${member.last_name}`.trim() || member.email;
    }
    // Support agents have no staff list; the message names its author.
    const author = message.agent_details;
    return author?.name?.trim() || author?.email || "Agent";
  };
  // Your own messages carry the accent colour; a teammate's are blue.
  const isMine = (message: SupportTicketMessage) =>
    message.id < 0 ||
    (Boolean(currentUser.email) &&
      (
        staff.find((candidate) => candidate.id === message.agent)?.email ??
        message.agent_details?.email
      )?.toLowerCase() === currentUser.email?.toLowerCase());
  // A phone has room for first names only.
  const shortName = (name: string) => (isPhone ? name.split(" ")[0] : name);

  const sendLabel = writingNote
    ? "Add Note"
    : effectiveSendMode === "customer_language"
      ? "Send In Customer's Language"
      : effectiveSendMode === "reply_and_resolve"
        ? "Send & Resolve"
        : "Send";
  // Replies on a non-English ticket are always translated, so billed.
  const sendCostsCredit =
    !writingNote &&
    (effectiveSendMode === "customer_language" ||
      ticketLanguage !== DEFAULT_TICKET_LANGUAGE);
  const composerDisabled = isSending || isClosed || isTranslating;
  // The editor's count of the reply's text. Typing stops at the limit, but
  // a saved or AI draft loads whole and may be over it until cut down.
  const [replyLength, setReplyLength] = useState(0);
  const replyTooLong = replyLength > TICKET_REPLY_MAX_LENGTH;
  // Text is required, attachments or not: a file alone is not a reply.
  const canSend = reply.trim().length > 0 && !replyTooLong;

  // Translating the conversation is an AI copilot action: plan-gated.
  const copilotIncluded = usePlanFeature("ai_copilot");

  const translateMenu = (trigger: React.ReactNode) =>
    !copilotIncluded ? null : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={isClosed || isTranslating}>
          {trigger}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 p-0">
          <div className="border-b px-3 py-2.5">
            <p className="text-sm font-semibold">Translate The Conversation</p>
            <p className="text-xs text-muted-foreground">
              Shows the messages in another language. Charged from your AI
              balance.
            </p>
          </div>
          <div className="max-h-64 overflow-y-auto p-1">
            {SUPPORTED_LANGUAGES.map((language) => (
              <DropdownMenuItem
                key={language.code}
                onSelect={() => onTranslate(language.code)}
                className="justify-between py-2"
              >
                {language.name}
                {language.code === translatedLanguage?.code ? (
                  <IconCheck className="size-4 text-primary" />
                ) : language.code === ticketLanguage ? (
                  <span className="text-xs font-medium text-primary">
                    Customer&apos;s Language
                  </span>
                ) : null}
              </DropdownMenuItem>
            ))}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  // In the ticket header, beside Details: it translates the conversation,
  // so it sits with the ticket rather than in the reply box, where it read
  // as translating the reply being typed.
  const translateButton = translateMenu(
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0"
      aria-label="Translate the conversation"
      title={
        translatedLanguage
          ? `Translated To ${translatedLanguage.name}`
          : "Translate The Conversation"
      }
    >
      {isTranslating ? (
        <Spinner className="size-4" />
      ) : (
        <IconLanguage className="size-4" />
      )}
      {/* Icon only where the header is narrow, so the subject keeps room. */}
      <span className="hidden lg:inline">
        {translatedLanguage
          ? `Translated To ${translatedLanguage.name}`
          : "Translate"}
      </span>
      <span className="hidden text-xs font-normal text-destructive xl:inline">
        {AI_CALL_COST_LABEL}
      </span>
    </Button>,
  );

  const attachButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="size-7 md:size-8"
      aria-label="Attach files"
      title="Attach Files"
      disabled={composerDisabled}
      onClick={() => attachmentInputRef.current?.click()}
    >
      <IconPaperclip className="size-4" />
    </Button>
  );

  const sendButton = (
    <ButtonGroup className="min-w-0">
      <Button
        size="sm"
        className="h-9 min-w-0 px-3 @md/composer:px-3.5"
        onClick={() => onSend(writingNote ? "note" : effectiveSendMode)}
        disabled={composerDisabled || !canSend}
        title={sendCostsCredit ? "Charged from your balance" : undefined}
      >
        {isSending ? (
          <Spinner className="size-4" />
        ) : (
          <IconSend className="hidden size-4 @md/composer:block" />
        )}
        <span className="truncate">{isSending ? "Sending…" : sendLabel}</span>
      </Button>
      {!writingNote ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-9 border-l border-primary-foreground/20 px-2"
              disabled={composerDisabled || !canSend}
              aria-label="Choose send option"
            >
              <IconChevronDown className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 p-1.5">
            {(
              [
                { mode: "reply", label: "Send", icon: IconSend },
                {
                  mode: "customer_language",
                  label: "Send In Customer's Language",
                  icon: IconLanguage,
                  credit: true,
                },
                ...(canResolve
                  ? [
                      {
                        mode: "reply_and_resolve",
                        label: "Send And Resolve",
                        icon: IconCheck,
                      },
                    ]
                  : []),
              ] as {
                mode: typeof selectedSendMode;
                label: string;
                icon: typeof IconSend;
                credit?: boolean;
              }[]
            ).map((option) => (
              <DropdownMenuItem
                key={option.mode}
                onSelect={() => {
                  // The main button now shows this option, and it sends at once.
                  setSelectedSendMode(option.mode);
                  onSend(option.mode);
                }}
                className="items-start gap-3 py-2.5"
              >
                <option.icon className="mt-0.5 size-4" />
                <span className="flex-1">
                  <span className="block text-sm">{option.label}</span>
                  {option.credit ? (
                    <span className="block text-xs text-destructive">
                      {AI_CALL_COST_LABEL}
                    </span>
                  ) : null}
                </span>
                {option.mode === effectiveSendMode ? (
                  <IconCheck className="mt-0.5 size-4 text-primary" />
                ) : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </ButtonGroup>
  );

  return (
    <main
      className={cn("min-w-0 flex-1 flex-col bg-background md:flex", className)}
    >
      {/* Desktop and tablet header. */}
      <header className="hidden h-16 shrink-0 items-center gap-3 border-b px-4 md:flex md:px-6">
        <CustomerAvatar name={customerName} size="size-9" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">{ticket.subject}</h2>
          {/* The ticket's number first, then who raised it. */}
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-mono">{ticketRef(ticket.ticket_id)}</span>
            {ticket.order_id ? ` · Order #${ticket.order_id}` : null}
            {" · "}
            <span className="truncate">{customerName}</span>
            <HelpdeskOriginBadge origin={ticket.origin} />
            <CustomerSegmentBadge
              segment={ticket.customer_segment}
              className="h-4 rounded px-1.5 text-[11px] leading-4"
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {translateButton}
          <Button
            variant="outline"
            size="sm"
            className="xl:hidden"
            onClick={onShowDetails}
          >
            <IconLayoutSidebarRight data-icon="inline-start" />
            Details
          </Button>
        </div>
      </header>

      {/* Phone header: back, the ticket, and its details. Status, priority
          and assignee live in Details only, not repeated here as chips. */}
      <header className="shrink-0 border-b md:hidden">
        <div className="flex items-center gap-2 py-2 pr-4 pl-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to ticket list"
            onClick={onBack}
          >
            <IconChevronLeft className="size-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold">
              {ticket.subject}
            </h2>
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span className="truncate">
                {ticketRef(ticket.ticket_id)}
                {ticket.order_id ? ` · Order #${ticket.order_id}` : null} ·{" "}
                {customerName}
              </span>
              <HelpdeskOriginBadge origin={ticket.origin} />
            </div>
          </div>
          {translateButton}
          {/* Same button as the tablet header, so Details looks alike on
              every size. */}
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={onShowDetails}
          >
            <IconLayoutSidebarRight data-icon="inline-start" />
            Details
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-muted/30">
        <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1 p-6 text-center">
              <IconMessageChatbot className="mb-1 size-6 text-muted-foreground opacity-40" />
              <Typography variant="small" as="p">
                No Messages Yet
              </Typography>
              <Typography variant="muted">
                Messages exchanged with the customer will appear here.
              </Typography>
            </div>
          ) : (
            messages.map((message, index) => {
              const previous = messages[index - 1];
              const newDay =
                !previous ||
                new Date(previous.created_at).toDateString() !==
                  new Date(message.created_at).toDateString();
              const time =
                message.id < 0
                  ? "Sending…"
                  : messageTime(message.created_at, newDay);
              const clock =
                message.id < 0
                  ? "Sending…"
                  : formatTicketTime(message.created_at);
              const isNote = message.message_type === "internal";
              const isAgent = !isNote && message.sender_type === "agent";
              const isSystem = message.sender_type === "system";

              const body = (
                <>
                  <MessageAttachments
                    attachments={message.attachments}
                    pendingFiles={message.pendingFiles}
                  />
                  <div className="rich-text-render markdown-tables text-[15px] leading-6 [overflow-wrap:anywhere] text-foreground">
                    <ReactMarkdown
                      remarkPlugins={[remarkTables]}
                      components={{
                        // A note's mentions read as names, in the accent colour.
                        strong: ({ children }) => {
                          const text = String(children ?? "");
                          return text.startsWith("@") ? (
                            <strong className="font-semibold text-primary">
                              {children}
                            </strong>
                          ) : (
                            <strong>{children}</strong>
                          );
                        },
                      }}
                    >
                      {isNote
                        ? markMentions(message.message, staffNames)
                        : message.message}
                    </ReactMarkdown>
                  </div>
                  {/* What the customer actually received, so a wrong
                      language is caught and fixed from the language field. */}
                  {message.metadata?.translated_message ? (
                    <div className="mt-2 border-t border-primary/20 pt-2">
                      <p className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <IconLanguage className="size-3.5" />
                        Sent in{" "}
                        {message.metadata.translated_message.language_name}
                      </p>
                      <div className="rich-text-render markdown-tables text-[15px] leading-6 [overflow-wrap:anywhere] text-foreground">
                        <ReactMarkdown remarkPlugins={[remarkTables]}>
                          {message.metadata.translated_message.message}
                        </ReactMarkdown>
                      </div>
                    </div>
                  ) : null}
                </>
              );

              // The issue a ticket opens with: the card heading the thread.
              if (isSystem && index === 0) {
                const creator = ticket.created_by_type
                  ? CREATED_BY_LABEL[ticket.created_by_type]
                  : "AI Agent";
                const source =
                  ticket.channel === "web"
                    ? ticket.thread
                      ? "a chat"
                      : "Helpdesk"
                    : channelLabel(ticket.channel);
                return (
                  <div
                    key={message.id}
                    className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 md:mr-12"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-primary">
                        <IconSparkles className="size-3.5 shrink-0" />
                        <span className="truncate">
                          {isPhone ? "Created" : "Ticket created"}{" "}
                          {ticket.created_by_type === "email"
                            ? "from an email"
                            : `by ${creator} from ${isPhone ? source.replace(/^a /, "") : source}`}{" "}
                          · {clock}
                        </span>
                      </p>
                      {chatHref ? (
                        <Link
                          href={chatHref}
                          target="_blank"
                          rel="noreferrer"
                          className="hidden shrink-0 text-xs font-medium text-primary underline md:inline"
                        >
                          View Chat
                        </Link>
                      ) : null}
                    </div>
                    {body}
                    {chatHref ? (
                      <Link
                        href={chatHref}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-sm font-medium text-primary underline md:hidden"
                      >
                        View Chat
                      </Link>
                    ) : null}
                  </div>
                );
              }

              if (isNote || isAgent) {
                const author = shortName(authorOf(message));
                return (
                  <div
                    key={message.id}
                    className="flex items-start justify-end gap-3"
                  >
                    <div
                      className={cn(
                        "min-w-0 max-w-full md:max-w-[75%]",
                        isNote
                          ? "rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10"
                          : "",
                      )}
                    >
                      {isNote ? (
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <IconLock className="size-3.5" />
                          Internal Note · {author} · {clock}
                        </p>
                      ) : (
                        <p className="mb-1 text-right text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {author}
                          </span>{" "}
                          · {time}
                        </p>
                      )}
                      {isNote ? (
                        body
                      ) : (
                        <div className="rounded-2xl bg-primary/10 px-4 py-3">
                          {body}
                        </div>
                      )}
                      {message.metadata?.helpdesk_delivery ? (
                        <HelpdeskDelivery
                          delivery={message.metadata.helpdesk_delivery}
                        />
                      ) : null}
                    </div>
                    <span className="hidden md:block">
                      <Avatar className="size-9">
                        <AvatarFallback
                          className={cn(
                            "text-xs font-semibold text-white",
                            isMine(message) ? "bg-primary" : "bg-blue-600",
                          )}
                        >
                          {getInitials(author) ?? "A"}
                        </AvatarFallback>
                      </Avatar>
                    </span>
                  </div>
                );
              }

              // The customer: their own words, or an issue the AI summarised.
              return (
                <div key={message.id} className="flex items-start gap-3">
                  <span className="hidden md:block">
                    <CustomerAvatar name={customerName} size="size-9" />
                  </span>
                  <div className="min-w-0 max-w-full md:max-w-[75%]">
                    <p className="mb-1 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {shortName(customerName)}
                      </span>{" "}
                      · {time}
                      {isSystem
                        ? " · summarised by AI Agent"
                        : ticket.channel !== "web"
                          ? ` · by ${channelLabel(ticket.channel).toLowerCase()}`
                          : ""}
                    </p>
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-3",
                        isSystem ? "bg-muted" : "border bg-background",
                      )}
                    >
                      {body}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {isClosed ? (
        <div className="shrink-0 bg-muted/30 p-4 md:px-6">
          <div className="flex items-center gap-3 rounded-xl border bg-background px-4 py-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
              <IconLock className="size-4 text-muted-foreground" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                This ticket is{" "}
                {ticket.status === "resolved" ? "resolved" : "closed"}
              </p>
              <p className="text-sm text-muted-foreground">
                {ticket.status === "resolved" ? "Open" : "Reopen"} it to reply
                to {firstName} or add an internal note.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="shrink-0 bg-muted/30 p-3 md:px-6 md:pt-0 md:pb-4">
          <div
            className={cn(
              // A container: the composer's width, not the screen's, decides
              // how compact its controls are. On an iPad the screen is
              // `md` but the composer, beside the list, is phone-narrow.
              "@container/composer overflow-hidden rounded-2xl border bg-background shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30 md:rounded-xl",
              writingNote &&
                "border-amber-300 bg-amber-50/40 dark:bg-amber-500/5",
            )}
          >
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 border-b px-3 py-2">
                {attachments.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex max-w-full items-center gap-2 rounded-md border bg-muted/40 px-2 py-1 text-sm"
                  >
                    <IconPaperclip className="size-4 shrink-0" />
                    <span className="max-w-48 truncate" title={file.name}>
                      {file.name}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove ${file.name}`}
                      disabled={isSending}
                      onClick={() =>
                        onAttachmentsChange(
                          attachments.filter(
                            (_, fileIndex) => fileIndex !== index,
                          ),
                        )
                      }
                    >
                      <IconX className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <RichTextArea
              id="ticket-reply-editor"
              value={reply}
              onChange={onReplyChange}
              maxLength={TICKET_REPLY_MAX_LENGTH}
              onLengthChange={setReplyLength}
              useMarkdown
              tables
              toolbar="compact"
              toolbarEnd={attachButton}
              disabled={composerDisabled}
              placeholder={
                writingNote
                  ? "Write an internal note…"
                  : `${isPhone ? "Reply" : "Write a reply"} to ${firstName}…`
              }
              minHeight="4.5rem"
              className="bg-transparent"
            />
            <div className="flex items-start gap-2 px-3">
              {replyTooLong ? (
                <Typography
                  variant="caption"
                  as="p"
                  className="text-destructive"
                  data-field-error
                >
                  Keep the reply to {TICKET_REPLY_MAX_LENGTH} characters.
                </Typography>
              ) : null}
              <Typography
                variant="caption"
                as="p"
                className={cn(
                  "ml-auto text-muted-foreground tabular-nums",
                  replyLength >= TICKET_REPLY_MAX_LENGTH && "text-destructive",
                )}
              >
                {replyLength}/{TICKET_REPLY_MAX_LENGTH}
              </Typography>
            </div>
            <input
              ref={attachmentInputRef}
              type="file"
              multiple
              accept={SUPPORT_ATTACHMENT_ALLOWED_EXTENSIONS.join(",")}
              className="hidden"
              aria-label="Choose attachments"
              onChange={handleAttachmentChange}
            />
            {/* Compact in a narrow composer (a phone, or an iPad beside the
                list) so Send always fits on the row. */}
            <div className="flex items-center gap-1.5 px-2.5 pt-1 pb-3 @md/composer:gap-2 @md/composer:px-3">
              <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-sm @md/composer:gap-2">
                <Switch
                  checked={writingNote}
                  onCheckedChange={setNoteMode}
                  disabled={composerDisabled || !canReply}
                  aria-label="Internal note"
                />
                <span className="hidden @md/composer:inline">
                  Internal Note
                </span>
                <span className="@md/composer:hidden">Note</span>
              </label>
              <div className="ml-auto flex min-w-0 items-center gap-1.5 @md/composer:shrink-0 @md/composer:gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 shrink-0 px-0 @md/composer:h-9 @md/composer:w-auto @md/composer:px-2.5"
                  onClick={onSaveDraft}
                  disabled={isClosed || isTranslating}
                  aria-label="Save draft"
                >
                  <IconDeviceFloppy className="size-4 @md/composer:hidden" />
                  <span className="hidden @md/composer:inline">Save Draft</span>
                </Button>
                {sendButton}
              </div>
            </div>
          </div>
          {!canReply ? (
            <Typography
              variant="caption"
              as="p"
              className="mt-1.5 px-1 text-muted-foreground"
            >
              This ticket syncs one way, so reply to {firstName} from your
              helpdesk. You can still add internal notes here.
            </Typography>
          ) : null}
          {replyError ? (
            <Typography
              variant="caption"
              as="p"
              role="alert"
              className="mt-1.5 px-1 text-destructive"
            >
              {replyError}
            </Typography>
          ) : null}
        </div>
      )}
    </main>
  );
}

export default function HelpDesk() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const activeFilter = searchParams?.get("filter") ?? "";
  /** Deep link to one ticket, e.g. from the Live Support detail panel. */
  const linkedTicketId = Number(searchParams?.get("ticket") ?? "");

  const dispatch = useAppDispatch();
  const { data: session } = useSession();

  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const { FetchSupportTicketsListData, FetchSupportTicketsLoading } =
    useAppSelector(
      (state) => state.GetSupportTicketsReducer.FetchSupportTicketsState,
    );
  const {
    FetchSupportTicketDetailsData,
    FetchSupportTicketDetailsIsLoading,
    FetchSupportTicketDetailsIsError,
  } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.FetchSupportTicketDetailsState,
  );
  const { SupportTicketMessageSendIsLoading } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.SupportTicketMessageSendState,
  );
  const { FetchSupportTicketTagsData, FetchSupportTicketTagsIsLoading } =
    useAppSelector(
      (state) => state.GetSupportTicketsReducer.FetchSupportTicketTagsState,
    );
  //  const { SupportMessageImproveIsLoading } = useAppSelector(
  //   (state) => state.GetSupportTicketsReducer.SupportMessageImproveState,
  // );
  const { SupportTicketAIMessageDraftGenerateIsLoading } = useAppSelector(
    (state) =>
      state.GetSupportTicketsReducer.SupportTicketAIMessageDraftGenerateState,
  );
  const { SyncCustomerOrdersIsLoading } = useAppSelector(
    (state) => state.GetOrderReducer.SyncCustomerOrdersState,
  );
  const { SupportTicketMessagesTranslateIsLoading } = useAppSelector(
    (state) =>
      state.GetSupportTicketsReducer.SupportTicketMessagesTranslateState,
  );
  // Everyone (for names on old messages) and who a ticket can be given to.
  const { staff, assignableStaff } = useAppSelector(
    (state) => state.GetTenancyReducer,
  );
  const { FetchFreshdeskTicketIdData, FetchFreshdeskTicketIdIsLoading } =
    useAppSelector(
      (state) => state.GetThreadReducer.FetchFreshdeskTicketIdState,
    );

  const [ticketRows, setTicketRows] = useState<SupportTicket[]>([]);
  const [page, setPage] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<number | null>(null);
  // Below `lg` there is room for one of the list and the conversation, not
  // both. This only decides which one shows there; it never touches the
  // open ticket, so the first ticket still opens on load and every
  // handler behaves exactly as it does on a wide screen. A ticket id in the
  // URL (a deep link, or a refresh after the user opened one) shows the
  // conversation; with none, it shows the list. That only holds because
  // narrow screens never open a ticket on their own — see the first-ticket
  // default in the list fetch — so an id in the URL means the user chose it.
  const [portraitView, setPortraitView] = useState<"list" | "conversation">(
    Number.isInteger(linkedTicketId) && linkedTicketId > 0
      ? "conversation"
      : "list",
  );
  // In the store rather than here: the left panel counts the tickets of this
  // tab only.
  const activeQueue = useAppSelector(
    (state) => state.GetSupportTicketsReducer.HelpdeskQueue,
  );
  const setActiveQueue = (queue: HelpdeskQueue) =>
    dispatch(setHelpdeskQueue(queue));
  // Back on "Open" next time, as it was when the tab was local to the screen.
  useEffect(
    () => () => {
      dispatch(setHelpdeskQueue(DEFAULT_HELPDESK_QUEUE));
    },
    [dispatch],
  );
  // A ticket linked with its status (`?status=`) lands on that tab. The list
  // waits for the switch, so its first load is on that tab and the linked
  // ticket stays open.
  const pendingQueueRef = useRef(
    queues.find((queue) => queue.key === searchParams?.get("status"))?.key ??
      null,
  );
  useEffect(() => {
    if (pendingQueueRef.current) {
      dispatch(setHelpdeskQueue(pendingQueueRef.current));
    }
  }, [dispatch]);
  const [supportTikcetMessages, setSupportTicketMessages] = useState<
    SupportTicketMessage[]
  >([]);
  const [activeSupportTicket, setActiveSupportTicket] =
    useState<SupportTicket | null>(null);
  const currentActiveSupportTicketIdRef = useRef<number | null>(null);
  // What the list was last filtered by, to tell a filter change from a plain
  // refetch (another page, a new sort, a different store).
  const lastFilterKeyRef = useRef<string | null>(null);
  // The filters of the last list fetch, so a socket event can refresh the
  // tabs' counts under the same filters.
  const listFiltersRef = useRef<SupportTicketFilters | null>(null);
  const supportSocketRef = useRef<WebSocket | null>(null);
  const supportSocketReconnectTimerRef = useRef<number | null>(null);

  const [showTagPicker, setShowTagPicker] = useState(false);

  // Every status change waits for a yes, since each one emails the customer.
  // Here rather than in a pane: the header, the details panel and the phone
  // chips all ask for one.
  const [pendingStatus, setPendingStatus] = useState<
    keyof typeof STATUS_CONFIRMATIONS | null
  >(null);
  const pendingConfirmation = pendingStatus
    ? STATUS_CONFIRMATIONS[pendingStatus]
    : null;
  // Changing the customer's language decides the language of every reply, so
  // it waits for a yes too.
  const [pendingLanguage, setPendingLanguage] = useState<TicketLanguage | null>(
    null,
  );
  // Taking a tag off changes the ticket's SLA, so it waits for a yes too.
  const [pendingTagRemoval, setPendingTagRemoval] = useState<{
    id: number;
    name: string;
  } | null>(null);
  // Unlinking an order waits for a yes; holds the order number shown.
  const [pendingOrderUnlink, setPendingOrderUnlink] = useState<string | null>(
    null,
  );
  const { SupportTicketOrderUpdateIsLoading: isOrderUpdating } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.SupportTicketOrderUpdateState,
  );

  // The open ticket's history, for the Activity tab. Only shown once it is
  // this ticket's.
  const [activityTicketId, setActivityTicketId] = useState<number | null>(null);
  const {
    SupportTicketActivityFetchData,
    SupportTicketActivityFetchIsLoading,
  } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.SupportTicketActivityFetchState,
  );
  const copilotConversations = useAppSelector(
    (state) =>
      state.GetSupportTicketsReducer.FetchCopilotConversationState
        .FetchCopilotConversationData,
  );
  const { FetchSupportTicketFilterCountsData } = useAppSelector(
    (state) =>
      state.GetSupportTicketsReducer.FetchSupportTicketFilterCountsState,
  );

  // Which language the open ticket's messages are being shown in. Scoped to
  // the ticket: translating rewrites the loaded messages, and opening
  // another ticket loads untranslated ones.
  const [translatedLanguage, setTranslatedLanguage] = useState<{
    code: string;
    name: string;
  } | null>(null);

  const [reply, setReply] = useState("");
  const [fieldError, setFieldError] = useState<{
    ticketId: number | null;
    message: string | null;
  } | null>(null);
  const replyError =
    fieldError?.ticketId === activeTicketId ? fieldError.message : null;

  /** Keeps the server's error for `message`, to show below the reply box. */
  const showReplyError = (error: unknown) => {
    const data = (error as { data?: { message?: unknown } } | null)?.data;
    setFieldError({
      ticketId: activeTicketId,
      message: extractErrorMessage(data?.message),
    });
  };
  const [attachmentSelection, setAttachmentSelection] = useState<{
    ticketId: number | null;
    files: File[];
  }>({ ticketId: null, files: [] });
  const attachments =
    attachmentSelection.ticketId === activeTicketId
      ? attachmentSelection.files
      : [];

  // Support Ticket Search Filters
  // One customer's tickets, from "View all" in the customer panel: their
  // email arrives as `?search=` and fills the search box.
  const [searchValue, setSearchValue] = useState(
    () => searchParams?.get("search")?.trim() ?? "",
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    () => searchParams?.get("search")?.trim() ?? "",
  );
  const [tagPage, setTagPage] = useState(1);
  const [tagSearchInput, setTagSearchInput] = useState("");
  const [tagSearch, setTagSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // The filter popover's choices and the sort live in the query string, so
  // they survive a refresh and a shared link, and stay put while the sidebar
  // view changes (its links carry them along). Read as plain strings first so
  // the objects below keep their identity until one really changes.
  const priorityParam = searchParams?.get("priority") ?? "";
  const createdFromParam = searchParams?.get("created_from") ?? "";
  const createdToParam = searchParams?.get("created_to") ?? "";
  const sortParam = searchParams?.get("sort");
  // The list reads them from state, not the URL: a tab click clears them, and
  // it has to do that in the same render that switches the tab, or the list
  // fetches the old statuses in between. The URL only keeps them over a reload.
  const [appliedStatuses, setAppliedStatuses] = useState(() =>
    pickParam(
      searchParams?.get("status") ?? "",
      statusFilterOptions.map((option) => option.key),
    ).slice(0, 1),
  );

  const appliedFilters = useMemo<TicketFilterSelection>(
    () => ({
      priorities: pickParam(
        priorityParam,
        priorityOptions.map((option) => option.value),
      ),
      statuses: appliedStatuses,
      createdFrom: createdFromParam,
      createdTo: createdToParam,
    }),
    [priorityParam, appliedStatuses, createdFromParam, createdToParam],
  );
  // The status to fetch: the selected tab's. That tab can be Open, Reopen or
  // the one added by the filter.
  const listStatuses = useMemo<SupportTicketStatus[]>(
    () =>
      activeQueue === "all"
        ? (Object.keys(STATUS_TRANSITIONS) as SupportTicketStatus[])
        : appliedFilters.statuses.some((status) => status === activeQueue)
          ? (appliedFilters.statuses as SupportTicketStatus[])
          : [activeQueue],
    [appliedFilters.statuses, activeQueue],
  );
  // The socket reads them from here: reconnecting it on every tab switch
  // dropped the events sent while it was down.
  const listStatusesRef = useRef(listStatuses);
  useEffect(() => {
    listStatusesRef.current = listStatuses;
  }, [listStatuses]);
  // On a reload or shared link with `?status=`, open that status's tab.
  useEffect(() => {
    if (appliedStatuses.length) setActiveQueue(appliedStatuses[0]);
    // First render only; after that, clicking a tab or applying the filter
    // picks the tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sortOrder: SupportTicketOrdering =
    SORT_OPTIONS.find((option) => option.key === sortParam)?.key ??
    DEFAULT_SORT_ORDER;

  /** Sets (or, with null, drops) query params, leaving the others as they are. */
  const updateQueryParams = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : (pathname ?? ""), {
      scroll: false,
    });
  };

  // Open a deep-linked ticket once. The detail request keys on the id
  // alone, so the ticket does not have to be on the loaded page — which is
  // the point, since the link may arrive from another screen entirely.
  const [seededTicketId, setSeededTicketId] = useState<number | null>(null);
  if (
    Number.isInteger(linkedTicketId) &&
    linkedTicketId > 0 &&
    seededTicketId !== linkedTicketId
  ) {
    setSeededTicketId(linkedTicketId);
    setActiveTicketId(linkedTicketId);
  }

  // A ticket belongs to a store, so switching stores cannot leave one
  // open. Guarded on the *previous* code being set: the first transition is
  // "" → the loaded store, which is initialisation, not a switch — treating
  // it as one would throw away a ticket named in the URL before its request
  // was ever made.
  const [lastStoreCode, setLastStoreCode] = useState(storeCode);
  if (lastStoreCode !== storeCode) {
    setLastStoreCode(storeCode);
    if (lastStoreCode) {
      setActiveTicketId(null);
      setPortraitView("list");
      setActiveSupportTicket(null);
      setTicketRows([]);
      setPage(1);
    }
  }

  // Switching sidebar filter resets paging. The list request keys on
  // `page`, so arriving on a filter while page 2 was loaded asked for a
  // second page that a narrower filter may not have — the API answers
  // "invalid page" and the screen shows nothing.
  const [lastActiveFilter, setLastActiveFilter] = useState(activeFilter);
  if (lastActiveFilter !== activeFilter) {
    setLastActiveFilter(activeFilter);
    setPage(1);
    setTicketRows([]);
    setPortraitView("list");
  }

  // A new filter or sort starts the list over, whether it came from the
  // controls or from the back button.
  const listParamsKey = JSON.stringify([appliedFilters, sortOrder]);
  const [lastListParamsKey, setLastListParamsKey] = useState(listParamsKey);
  if (lastListParamsKey !== listParamsKey) {
    setLastListParamsKey(listParamsKey);
    setPage(1);
    setTicketRows([]);
  }

  // The popover's choices until "Show results" puts them in the URL.
  const [draftFilters, setDraftFilters] =
    useState<TicketFilterSelection>(emptyTicketFilters);

  const ticketTags = FetchSupportTicketTagsData?.results;

  const upsertSocketTicket = useCallback(
    // `exactTags`: the event carries the ticket's tags as they are now, so
    // none means none. Other events can come without them.
    (incomingTicket: SupportTicket, exactTags = false) => {
      setTicketRows((currentRows) => {
        const existedIndex = currentRows.findIndex(
          (row) => row.id === incomingTicket.id,
        );

        if (existedIndex !== -1) {
          const existingTicket = currentRows[existedIndex];
          const updatedTicket = {
            ...existingTicket,
            ...incomingTicket,
            tags:
              exactTags || incomingTicket.tags.length
                ? incomingTicket.tags
                : existingTicket.tags,
            messages: incomingTicket.messages?.length
              ? incomingTicket.messages
              : existingTicket.messages,
            drafts: incomingTicket.drafts?.length
              ? incomingTicket.drafts
              : existingTicket.drafts,
            last_message:
              incomingTicket.last_message ??
              existingTicket.last_message ??
              incomingTicket.description,
            last_message_at:
              incomingTicket.last_message_at ??
              existingTicket.last_message_at ??
              incomingTicket.created_at,
          };

          // A status that changed on its own (a customer reply reopening a
          // closed ticket) takes the ticket out of the queue being viewed.
          if (!listStatusesRef.current.includes(updatedTicket.status)) {
            return currentRows.filter((row) => row.id !== incomingTicket.id);
          }

          return currentRows.map((row) =>
            row.id === incomingTicket.id ? updatedTicket : row,
          );
        }

        if (!listStatusesRef.current.includes(incomingTicket.status)) {
          return currentRows;
        }

        return [
          {
            ...incomingTicket,
            tags: incomingTicket.tags ?? [],
            messages: incomingTicket.messages ?? [],
            drafts: incomingTicket.drafts ?? [],
            last_message:
              incomingTicket.last_message ?? incomingTicket.description,
            last_message_at:
              incomingTicket.last_message_at ?? incomingTicket.created_at,
          },
          ...currentRows,
        ];
      });

      setActiveSupportTicket((current) => {
        if (!current || current.id !== incomingTicket.id) {
          return current;
        }

        return {
          ...current,
          ...incomingTicket,
          tags: incomingTicket.tags.length ? incomingTicket.tags : current.tags,
          messages: incomingTicket.messages?.length
            ? incomingTicket.messages
            : current.messages,
          drafts: incomingTicket.drafts?.length
            ? incomingTicket.drafts
            : current.drafts,
          last_message: incomingTicket.last_message ?? current.last_message,
          last_message_at:
            incomingTicket.last_message_at ?? current.last_message_at,
        };
      });
    },
    // The ref, not the statuses: a new callback per tab would reconnect
    // the socket.
    [listStatusesRef],
  );

  const appendSocketMessage = useCallback(
    (ticketId: number, incomingMessage: SupportTicketMessage) => {
      if (currentActiveSupportTicketIdRef.current !== ticketId) {
        return;
      }

      setSupportTicketMessages((currentMessages) =>
        currentMessages.some((message) => message.id === incomingMessage.id)
          ? currentMessages.map((message) =>
              message.id === incomingMessage.id ? incomingMessage : message,
            )
          : [...currentMessages, incomingMessage],
      );

      setActiveSupportTicket((current) => {
        if (!current || current.id !== ticketId) {
          return current;
        }

        return {
          ...current,
          messages: [...(current.messages ?? []), incomingMessage],
          last_message: incomingMessage.message,
          last_message_at: incomingMessage.created_at,
        };
      });
    },
    [],
  );

  const handleSupportTicketMarkRead = async () => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    try {
      const markReadTicket = await dispatch(
        SupportTicketMarkRead({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
        }),
      ).unwrap();

      if (markReadTicket) {
        setTicketRows((current) =>
          current.map((ticket) =>
            ticket.id === currentActiveSupportTicketIdRef.current
              ? { ...ticket, is_read: markReadTicket.is_read }
              : ticket,
          ),
        );

        setActiveSupportTicket((current) =>
          current
            ? {
                ...current,
                is_read: markReadTicket.is_read,
              }
            : current,
        );
      }
    } catch {
      //
    }
  };

  useEffect(() => {
    if (!storeCode || !session?.user?.access_token) {
      if (supportSocketRef.current) {
        supportSocketRef.current.close();
        supportSocketRef.current = null;
      }

      if (supportSocketReconnectTimerRef.current) {
        window.clearTimeout(supportSocketReconnectTimerRef.current);
        supportSocketReconnectTimerRef.current = null;
      }

      return;
    }

    let isMounted = true;

    const connectSocket = () => {
      if (!isMounted) return;

      const token = session?.user?.access_token;
      if (!token) {
        return;
      }

      if (supportSocketRef.current) {
        supportSocketRef.current.close();
        supportSocketRef.current = null;
      }

      const socketUrl = ENDPOINTS.supportSocket(storeCode, token);
      const socket = new WebSocket(socketUrl);
      supportSocketRef.current = socket;

      socket.onopen = () => {
        console.info("Support socket connected");
        if (supportSocketReconnectTimerRef.current) {
          window.clearTimeout(supportSocketReconnectTimerRef.current);
          supportSocketReconnectTimerRef.current = null;
        }
      };

      socket.onmessage = (event) => {
        let payload: SupportSocketPayload;

        try {
          payload = JSON.parse(event.data) as SupportSocketPayload;
        } catch (error) {
          console.error("Failed to parse support socket message", error);
          return;
        }

        if (!payload.ticket) return;

        // An agent's reply or a status change moved the ticket's SLA: update
        // its timers on the list and in the open ticket's header, nothing else.
        if (payload.event === "ticket_sla_updated") {
          const slaTicketId = payload.ticket.id;
          const sla = payload.ticket.sla ?? null;
          setTicketRows((currentRows) =>
            currentRows.map((row) =>
              row.id === slaTicketId ? { ...row, sla } : row,
            ),
          );
          setActiveSupportTicket((current) =>
            current && current.id === slaTicketId
              ? { ...current, sla }
              : current,
          );
          return;
        }

        // A reply's delivery to the store's helpdesk succeeded or failed:
        // only that message changes.
        if (payload.event === "message_updated") {
          const updated = payload.message;
          if (updated) {
            setSupportTicketMessages((current) =>
              current.map((message) =>
                message.id === updated.id ? updated : message,
              ),
            );
          }
          return;
        }

        dispatch(refreshFilterCounts());
        // The tabs' counts too: the event may have added a ticket or moved
        // one to another status (a customer reply reopening a closed ticket).
        if (listFiltersRef.current) {
          void dispatch(
            FetchSupportTickets({
              store_code: storeCode,
              page: 1,
              limit: 1,
              filters: listFiltersRef.current,
              statusCountsOnly: true,
            }),
          );
        }

        if (payload.event === "ticket_created") {
          upsertSocketTicket(payload.ticket);
          return;
        }

        if (payload.event === "ticket_fields_updated") {
          const {
            id,
            status,
            priority,
            tags,
            internal_assignee,
            helpdesk_platform,
            helpdesk_can_reply,
          } = payload.ticket;
          upsertSocketTicket(payload.ticket, true);
          setActiveSupportTicket((current) =>
            current && current.id === id
              ? {
                  ...current,
                  status,
                  priority,
                  tags,
                  internal_assignee,
                  helpdesk_platform,
                  helpdesk_can_reply,
                }
              : current,
          );
          return;
        }

        // "ticket_updated" is the AI adding an issue to an existing ticket:
        // same payload as a customer message, and the same consequences —
        // top of the list, unread, new preview, appended if open.
        if (
          payload.event === "customer_message" ||
          payload.event === "ticket_updated"
        ) {
          const incomingTicket = payload.ticket;
          const incomingMessage = payload.message;

          if (!incomingMessage) return;

          setTicketRows((currentRows) => {
            const existingIndex = currentRows.findIndex(
              (row) => row.id === incomingTicket.id,
            );

            if (existingIndex !== -1) {
              const existingTicket = currentRows[existingIndex];
              const updatedTicket = {
                ...existingTicket,
                ...incomingTicket,
                last_message: incomingMessage.message,
                last_message_at: incomingMessage.created_at,
                is_read: incomingTicket.is_read ?? existingTicket.is_read,
                tags: incomingTicket.tags.length
                  ? incomingTicket.tags
                  : existingTicket.tags,
                messages: existingTicket.messages ?? incomingTicket.messages,
                drafts: existingTicket.drafts ?? incomingTicket.drafts,
              };

              const rowsWithoutTicket = currentRows.filter(
                (row) => row.id !== incomingTicket.id,
              );

              // The reply may have reopened the ticket, moving it to
              // another queue.
              if (!listStatusesRef.current.includes(updatedTicket.status)) {
                return rowsWithoutTicket;
              }

              if (incomingTicket.is_snoozed) {
                return currentRows.map((row) =>
                  row.id === incomingTicket.id ? updatedTicket : row,
                );
              }

              return [updatedTicket, ...rowsWithoutTicket];
            }

            if (!listStatusesRef.current.includes(incomingTicket.status)) {
              return currentRows;
            }

            if (incomingTicket.is_snoozed) {
              return currentRows;
            }

            return [
              {
                ...incomingTicket,
                tags: incomingTicket.tags ?? [],
                messages: incomingTicket.messages ?? [],
                drafts: incomingTicket.drafts ?? [],
                last_message: incomingMessage.message,
                last_message_at: incomingMessage.created_at,
              },
              ...currentRows,
            ];
          });

          if (currentActiveSupportTicketIdRef.current === incomingTicket.id) {
            appendSocketMessage(incomingTicket.id, incomingMessage);
            void handleSupportTicketMarkRead();
            // The message may have reopened the ticket (Resolved to Open,
            // Closed to Reopen) and started a new wait for a reply: the open
            // ticket's status and header follow its list row.
            setActiveSupportTicket((current) =>
              current && current.id === incomingTicket.id
                ? {
                    ...current,
                    status: incomingTicket.status,
                    reopen_count: incomingTicket.reopen_count,
                    sla: incomingTicket.sla ?? null,
                  }
                : current,
            );
          }
        }
      };

      socket.onclose = () => {
        if (supportSocketRef.current === socket) {
          supportSocketRef.current = null;
        }

        if (!isMounted) return;

        supportSocketReconnectTimerRef.current = window.setTimeout(() => {
          connectSocket();
        }, 5000);
      };

      socket.onerror = () => {
        // console.error("Support socket error", error);
      };
    };

    connectSocket();

    return () => {
      isMounted = false;

      if (supportSocketReconnectTimerRef.current) {
        window.clearTimeout(supportSocketReconnectTimerRef.current);
        supportSocketReconnectTimerRef.current = null;
      }

      if (supportSocketRef.current) {
        supportSocketRef.current.close();
        supportSocketRef.current = null;
      }
    };
    // Reopening the socket on mark-read handler changes would churn the
    // connection; the handler is invoked with fresh state via refs.
    // Not on a tab switch either: the tab's statuses come from a ref too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appendSocketMessage,
    session?.user?.access_token,
    storeCode,
    upsertSocketTicket,
  ]);

  // Only owners and managers assign tickets to others, and only they may read the
  // staff list; fetching it as anyone else would only fail with an error toast.
  const canAssign = can(session?.user, "reassignment", { write: true });
  useEffect(() => {
    if (!storeCode || !canAssign) return;

    dispatch(FetchStaff());
    dispatch(FetchAssignableStaff(storeCode));
  }, [dispatch, storeCode, canAssign]);

  useEffect(() => {
    if (!storeCode) return;
    if (pendingQueueRef.current) {
      if (pendingQueueRef.current !== activeQueue) return;
      pendingQueueRef.current = null;
    }

    const filters: SupportTicketFilters = {
      status: listStatuses,
      ordering: sortOrder,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(appliedFilters.priorities.length
        ? { priority: appliedFilters.priorities }
        : {}),
      // The picker yields whole days; the range covers all of its last one.
      ...(appliedFilters.createdFrom
        ? { created_from: startOfDay(appliedFilters.createdFrom) }
        : {}),
      ...(appliedFilters.createdTo
        ? { created_to: endOfDay(appliedFilters.createdTo) }
        : {}),
    };
    // The "all" tab sends no status, so the API returns tickets of every
    // status.
    if (activeQueue === "all") delete filters.status;

    // The sidebar view is the narrower of the two: it replaces, rather than
    // adds to, whatever the filter panel set for the same field.
    Object.assign(filters, helpdeskFilterToQuery(activeFilter));
    listFiltersRef.current = filters;

    // Did this fetch come from changing what the list is filtered by? The
    // first fetch is not one: it must leave a deep-linked ticket alone.
    // The search is left out on purpose: searching should only filter the
    // list, and must not replace the ticket that is currently open.
    const filterKey = JSON.stringify([
      activeFilter,
      appliedFilters,
      listStatuses,
    ]);
    const isFilterChange =
      lastFilterKeyRef.current !== null &&
      lastFilterKeyRef.current !== filterKey;
    lastFilterKeyRef.current = filterKey;

    const fetchArgs = {
      store_code: storeCode,
      page,
      limit: 20,
      filters,
    };

    // A newer fetch replaced this one: its answer is for a list no longer shown.
    let isStale = false;

    const fetchTickets = async () => {
      const isLoadMore = page > 1;

      if (isLoadMore) {
        setIsLoadingMore(true);
      }

      try {
        const data = await dispatch(FetchSupportTickets(fetchArgs)).unwrap();
        if (isStale) return;

        setTicketRows((prev) =>
          page === 1 ? data.results : [...prev, ...data.results],
        );

        // Which ticket is open once the list is in.
        //
        // Nothing open: open the list's first. Applying a filter: the open
        // ticket stays if it is in the filtered list, otherwise the first of
        // that list opens, or none when the list is empty. A plain refetch
        // never swaps the ticket — this used to replace it with the first row
        // whenever it was not among the loaded ones, so every link to a
        // ticket past the first page silently landed on a different ticket.
        //
        // Not on a narrow screen: there the list is the landing view and a
        // ticket opens only when tapped, so defaulting one would put its id
        // in the URL and open it on the next refresh.
        const openId = currentActiveSupportTicketIdRef.current;
        const openTicketLeftList =
          isFilterChange &&
          openId !== null &&
          !data.results.some((ticket) => ticket.id === openId);

        if (page === 1 && (!openId || openTicketLeftList)) {
          const next = isPhoneWidth() ? null : (data.results[0] ?? null);
          setActiveTicketId(next?.id ?? null);
          setActiveSupportTicket(next);
        }
      } finally {
        if (isLoadMore) {
          setIsLoadingMore(false);
        }
      }
    };

    fetchTickets();
    return () => {
      isStale = true;
    };
  }, [
    dispatch,
    storeCode,
    page,
    listStatuses,
    activeQueue,
    activeFilter,
    debouncedSearch,
    appliedFilters,
    sortOrder,
  ]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = searchValue.trim();
      if (nextSearch === debouncedSearch) return;

      setDebouncedSearch(nextSearch);
      setPage(1);
    }, 800);

    return () => window.clearTimeout(timeout);
  }, [searchValue, debouncedSearch]);

  // Keep `?search=` in step with the search box, so a refresh or a shared
  // link shows the same results. Skipped when it already matches, so it
  // cannot loop.
  useEffect(() => {
    if (!pathname) return;

    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if ((params.get("search") ?? "") === debouncedSearch) return;

    if (debouncedSearch) params.set("search", debouncedSearch);
    else params.delete("search");

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [debouncedSearch, pathname, router, searchParams]);

  // Debounced like the ticket search above, and back to the first page: the
  // tags already loaded say nothing about which ones match.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = tagSearchInput.trim();
      if (nextSearch === tagSearch) return;

      setTagSearch(nextSearch);
      setTagPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [tagSearchInput, tagSearch]);

  useEffect(() => {
    if (!storeCode) return;
    const request = dispatch(
      FetchSupportTicketTags({
        storeCode,
        page: tagPage,
        limit: 15,
        search: tagSearch,
        append: tagPage > 1,
      }),
    );

    // A slower answer to an earlier search must not overwrite a newer one.
    return () => request.abort();
  }, [dispatch, storeCode, tagPage, tagSearch]);

  // Mirror the open ticket into the query string, so a refresh, a shared
  // link and the back button all land on the same ticket. `replace`, not
  // `push`: clicking down a queue should not bury the previous page under
  // twenty history entries.
  useEffect(() => {
    if (!pathname) return;

    const params = new URLSearchParams(searchParams?.toString() ?? "");
    const current = params.get("ticket");
    const next = activeTicketId ? String(activeTicketId) : null;
    if (current === next) return;

    if (next) params.set("ticket", next);
    else params.delete("ticket");

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [activeTicketId, pathname, router, searchParams]);

  useEffect(() => {
    currentActiveSupportTicketIdRef.current = activeTicketId || null;
    if (!storeCode || !activeTicketId) return;

    dispatch(
      FetchSupportTicketDetails({ storeCode, ticketId: activeTicketId }),
    );
    // `storeCode` belongs in here, not just in the guard above. A ticket
    // deep-linked in the address bar is selected on the very first render,
    // before the store list has resolved — so this effect ran once, bailed
    // on the empty store code, and never ran again. The list masked it:
    // it used to overwrite the selection when its rows arrived, which
    // re-fired this effect by accident, on the wrong ticket.
  }, [dispatch, storeCode, activeTicketId]);

  useEffect(() => {
    // Only the open ticket's details: an answer that lands after a store
    // switch (or after another ticket was opened) must not bring the old
    // ticket back into the list, conversation and sidebar.
    if (
      !FetchSupportTicketDetailsData ||
      FetchSupportTicketDetailsData.id !==
        currentActiveSupportTicketIdRef.current
    ) {
      return;
    }

    startTransition(() => {
      setActiveSupportTicket(FetchSupportTicketDetailsData);
      setSupportTicketMessages(FetchSupportTicketDetailsData.messages ?? []);

      // Followed from a link, it may belong to another queue or sit ten
      // pages down. Put it at the head of the list so the open ticket is
      // visible and selected there, rather than leaving the list with
      // nothing highlighted while the pane shows a conversation.
      setTicketRows((rows) =>
        rows.some((row) => row.id === FetchSupportTicketDetailsData.id)
          ? rows
          : [FetchSupportTicketDetailsData, ...rows],
      );

      const agentDraft = FetchSupportTicketDetailsData.drafts?.find(
        (draft) => draft.draft_type === "manual",
      );

      if (agentDraft?.message) {
        setReply(agentDraft.message);
      }
    });

    if (!FetchSupportTicketDetailsData.is_read) {
      handleSupportTicketMarkRead();
    }
    // Mark-read should fire once per loaded ticket payload, not when the
    // handler identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [FetchSupportTicketDetailsData]);

  // Loaded with the ticket, not on opening the tab: its count heads the tab.
  const loadActivity = useCallback(
    (ticketId: number) => {
      if (!storeCode) return undefined;
      const request = dispatch(
        SupportTicketActivityFetch({ storeCode, ticketId }),
      );
      // Marked as this ticket's once it has arrived, so another ticket's
      // history never shows while this one loads.
      void request.then((result) => {
        if (SupportTicketActivityFetch.fulfilled.match(result)) {
          setActivityTicketId(ticketId);
        }
      });
      return request;
    },
    [dispatch, storeCode],
  );

  useEffect(() => {
    if (!activeTicketId) return;
    const request = loadActivity(activeTicketId);
    // A slower answer for the previous ticket must not land on this one.
    return () => request?.abort();
  }, [activeTicketId, loadActivity]);

  // Load the open ticket's Copilot answers so they join the timeline.
  useEffect(() => {
    if (!storeCode || !activeTicketId) return;
    dispatch(FetchCopilotConversation({ storeCode, ticketId: activeTicketId }));
  }, [dispatch, storeCode, activeTicketId]);

  const agentName = useCallback(
    (id: number) => {
      const member = staff.find((candidate) => candidate.id === id);
      if (member) {
        return (
          `${member.first_name} ${member.last_name}`.trim() || member.email
        );
      }
      if (session?.user?.user_id === id) {
        return session.user.name ?? session.user.email ?? null;
      }
      return null;
    },
    [staff, session],
  );

  // The API's entries plus messages, Copilot actions and SLA breaches, built
  // from data already loaded for this ticket. Newest first.
  const ticketActivity = useMemo<SupportTicketActivityItem[]>(() => {
    if (
      activityTicketId !== activeTicketId ||
      SupportTicketActivityFetchIsLoading
    ) {
      return [];
    }
    const ticket =
      activeSupportTicket?.id === activeTicketId ? activeSupportTicket : null;
    const copilot = activeTicketId
      ? (copilotConversations[activeTicketId]?.messages ?? [])
      : [];
    const extra = buildExtraActivity(
      ticket,
      supportTikcetMessages,
      copilot,
      agentName,
    );
    return [...SupportTicketActivityFetchData, ...extra].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [
    activityTicketId,
    activeTicketId,
    SupportTicketActivityFetchIsLoading,
    SupportTicketActivityFetchData,
    activeSupportTicket,
    supportTikcetMessages,
    copilotConversations,
    agentName,
  ]);

  // A link can name a ticket that was deleted, belongs to another store,
  // or was simply mistyped. Saying so beats "no ticket selected", which
  // reads as though nothing was asked for.
  const linkedTicketMissing =
    Boolean(activeTicketId) &&
    !FetchSupportTicketDetailsIsLoading &&
    Boolean(FetchSupportTicketDetailsIsError) &&
    activeSupportTicket?.id !== activeTicketId;

  // The customer behind the open ticket, and their other tickets. No
  // session data is requested: a ticket can arrive by email, phone or
  // social, so there is no browsing session behind it to report.
  const ticketCustomer =
    activeSupportTicket?.customer &&
    typeof activeSupportTicket.customer === "object"
      ? activeSupportTicket.customer
      : null;

  useEffect(() => {
    if (!storeCode || !ticketCustomer?.id) return;
    dispatch(
      FetchFreshdeskTicketId({
        threadId: ticketCustomer.thread_id ?? "",
        customerId: ticketCustomer.id,
        storeCode,
      }),
    );
  }, [dispatch, storeCode, ticketCustomer?.id, ticketCustomer?.thread_id]);

  // The ticket being read is not "another ticket from this customer" — it
  // is the one on screen, and listing it beside itself is noise.
  const otherCustomerTickets = (FetchFreshdeskTicketIdData ?? []).filter(
    (ticket) => ticket.id !== activeSupportTicket?.id,
  );

  // Linking a customer to a guest ticket. Offered only when there is none
  // attached — once linked, the panel shows the record instead.
  const [isLinkCustomerOpen, setIsLinkCustomerOpen] = useState(false);
  // Below `xl` the customer details open as a sheet from the header.
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const { SupportTicketCustomerLinkIsLoading } = useAppSelector(
    (state) => state.GetSupportTicketsReducer.SupportTicketCustomerLinkState,
  );

  const handleLinkCustomer = async (customerId: number) => {
    if (!storeCode || !activeTicketId) return;
    const result = await dispatch(
      SupportTicketCustomerLink({
        storeCode,
        ticketId: activeTicketId,
        customerId,
      }),
    );
    if (SupportTicketCustomerLink.fulfilled.match(result)) {
      setIsLinkCustomerOpen(false);
      // Refetch rather than patching locally: linking changes the orders
      // and ticket history the panel shows, not just the name on it.
      dispatch(
        FetchSupportTicketDetails({ storeCode, ticketId: activeTicketId }),
      );
    }
  };

  const handleSelectTicket = (ticketId: number) => {
    const nextTicket = ticketRows.find((ticket) => ticket.id === ticketId);
    if (!nextTicket) return;
    setActiveTicketId(ticketId);
    setPortraitView("conversation");
    setReply("");
    setTranslatedLanguage(null);
    setAttachmentSelection({ ticketId: null, files: [] });
  };

  const handleQueueChange = (queue: HelpdeskQueue) => {
    // Switching tabs keeps the filter: its tab stays until the filter is
    // cleared.
    setActiveQueue(queue);
    setPage(1);
    setActiveTicketId(null);
    setPortraitView("list");
    setAttachmentSelection({ ticketId: null, files: [] });
    setTicketRows([]);
    toast.info(`${queue[0].toUpperCase()}${queue.slice(1)} tickets loaded`, {
      description: "Fetching support tickets for the selected queue.",
    });
  };

  const handleSortChange = (order: SupportTicketOrdering) => {
    updateQueryParams({ sort: order === DEFAULT_SORT_ORDER ? null : order });
  };

  const handleAiDraftGenerate = async () => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    try {
      const generatedDraft = await dispatch(
        SupportTicketAIMessageDraftGenerate({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
        }),
      ).unwrap();

      if (generatedDraft && generatedDraft?.draft_type === "ai") {
        setActiveSupportTicket((current) => {
          if (!current) return current;

          const drafts = current.drafts ?? [];

          const aiDraftIndex = drafts.findIndex(
            (draft) => draft.draft_type === "ai",
          );

          if (aiDraftIndex === -1) {
            return {
              ...current,
              drafts: [...drafts, generatedDraft],
            };
          }

          const updatedDrafts = [...drafts];
          updatedDrafts[aiDraftIndex] = generatedDraft;

          return {
            ...current,
            drafts: updatedDrafts,
          };
        });

        // Straight into the composer. Generating and then using it were
        // two clicks on the same button: the first produced a draft and a
        // toast about it, and the agent had to press again to see it —
        // having asked for a draft, they are not asking to be told one
        // exists. Taken from the response rather than read back out of
        // state, which has not been updated yet this tick.
        setReply(generatedDraft.message);

        toast.success("AI draft ready", {
          description: "It is in the composer — edit it before sending.",
        });
      } else {
        toast.error("Draft generate", {
          description: "Failed to generate ai draft. Please try again.",
        });
      }
    } catch {
      //
    }
  };

  const handleAcceptDraft = () => {
    const aiDraft = activeSupportTicket?.drafts?.find(
      (draft) => draft.draft_type === "ai",
    );

    if (aiDraft?.message) {
      setReply(aiDraft.message);
      toast.success("AI draft added to the composer");
    } else {
      toast.info("AI generated draft not found", {
        description: "Click on Generate draft to accept ai generated draft.",
      });
    }
  };

  const closeTagPicker = () => {
    setShowTagPicker(false);
    setTagSearchInput("");
  };

  const handleToggleTagPicker = () => {
    if (showTagPicker) {
      closeTagPicker();
    } else {
      setShowTagPicker(true);
    }
  };

  const handleAddTag = async (tagId: number) => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    try {
      const assignedTag = await dispatch(
        SupportTicketTagAssign({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          tagId,
        }),
      ).unwrap();

      if (assignedTag && assignedTag?.id === tagId) {
        setTicketRows((current) =>
          current.map((ticket) =>
            ticket.id === currentActiveSupportTicketIdRef.current &&
            !ticket.tags.some((existing) => existing.id === assignedTag.id)
              ? {
                  ...ticket,
                  tags: [...ticket.tags, assignedTag],
                  sla: assignedTag.ticket_sla ?? null,
                }
              : ticket,
          ),
        );

        setActiveSupportTicket((current) => {
          if (!current) return current;

          if (current.tags.some((tag) => tag.id === assignedTag.id)) {
            return current;
          }

          return {
            ...current,
            tags: [...current.tags, assignedTag],
            // The tag may change which SLA the ticket follows.
            sla: assignedTag.ticket_sla ?? null,
          };
        });

        // The change is now part of the ticket's history.
        if (currentActiveSupportTicketIdRef.current) {
          loadActivity(currentActiveSupportTicketIdRef.current);
        }

        closeTagPicker();

        toast.success(`Tag assigned: ${assignedTag.name}`);
      } else {
        toast.error("Failed to assign tag", {
          description: "The tag could not be assigned. Please try again.",
        });
      }
    } catch {
      //
    }
  };

  const handleRemoveTag = async (tagId: number) => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    try {
      const assignedTag = await dispatch(
        SupportTicketTagRemove({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          tagId,
        }),
      ).unwrap();

      if (assignedTag && assignedTag?.id === tagId) {
        setTicketRows((current) =>
          current.map((ticket) =>
            ticket.id === currentActiveSupportTicketIdRef.current
              ? {
                  ...ticket,
                  tags: ticket.tags.filter((tag) => tag.id !== tagId),
                  sla: assignedTag.ticket_sla ?? null,
                }
              : ticket,
          ),
        );

        setActiveSupportTicket((current) =>
          current
            ? {
                ...current,
                tags: current.tags.filter((tag) => tag.id !== assignedTag.id),
                sla: assignedTag.ticket_sla ?? null,
              }
            : current,
        );

        // The change is now part of the ticket's history.
        if (currentActiveSupportTicketIdRef.current) {
          loadActivity(currentActiveSupportTicketIdRef.current);
        }

        closeTagPicker();

        toast.success("Tag removed");
      } else {
        toast.error("Failed to remove tag", {
          description: "The tag could not be removed. Please try again.",
        });
      }
    } catch {
      //
    }
  };

  /**
   * Applies an edit to a ticket in the list. When the edit takes it out of
   * the view being shown (assigned from "Unassigned", re-rated out of
   * "Negative sentiment") or the filter popover's priority, the row leaves the list and, if it was the open
   * one, the next row opens, rather than waiting for a refetch.
   */
  const applyTicketRowUpdate = (
    ticketId: number,
    patch: Partial<SupportTicket>,
  ) => {
    setTicketRows((current) => {
      const index = current.findIndex((ticket) => ticket.id === ticketId);
      if (index === -1) return current;

      const updated = { ...current[index], ...patch };
      const matchesPriority =
        appliedFilters.priorities.length === 0 ||
        appliedFilters.priorities.includes(updated.priority);
      if (
        matchesPriority &&
        ticketBelongsToHelpdeskFilter(
          activeFilter,
          updated,
          session?.user?.email,
        )
      ) {
        return current.map((ticket) =>
          ticket.id === ticketId ? updated : ticket,
        );
      }

      if (ticketId === currentActiveSupportTicketIdRef.current) {
        // Both ids: the conversation pane shows `activeSupportTicket`, so
        // clearing only the id left the ticket open beside an empty list.
        const nextTicket = current[index + 1] ?? current[index - 1] ?? null;
        setActiveTicketId(nextTicket?.id ?? null);
        setActiveSupportTicket(nextTicket);
      }
      return current.filter((ticket) => ticket.id !== ticketId);
    });

    // The open ticket takes the edit too (a no-op if it was just replaced by
    // the next row above).
    setActiveSupportTicket((current) =>
      current?.id === ticketId ? { ...current, ...patch } : current,
    );
  };

  const handleStaffAssign = async (staffId: number | null) => {
    const ticketId = currentActiveSupportTicketIdRef.current;
    if (!storeCode || !ticketId) return;

    try {
      const payload = {
        internal_assignee: staffId,
      };

      await dispatch(
        SupportTicketStaffAssign({
          storeCode,
          ticketId,
          payload,
        }),
      ).unwrap();

      const assignedStaff = assignableStaff.find(
        (member) => member.id === staffId,
      );
      // An agent taking a ticket has no staff list; they are the assignee.
      const currentUser = session?.user;
      const tookIt = staffId !== null && staffId === currentUser?.user_id;

      applyTicketRowUpdate(ticketId, {
        internal_assignee: assignedStaff
          ? {
              id: assignedStaff.id,
              name: `${assignedStaff.first_name} ${assignedStaff.last_name}`,
              email: assignedStaff.email,
            }
          : tookIt
            ? {
                id: staffId,
                name: currentUser?.name ?? currentUser?.email ?? "",
                email: currentUser?.email ?? "",
              }
            : null,
      });
      // The assignment is now part of the ticket's history.
      if (currentActiveSupportTicketIdRef.current === ticketId) {
        loadActivity(ticketId);
      }

      toast.success(
        staffId === null
          ? "Staff unassigned successfully."
          : "Staff assigned successfully.",
      );
    } catch {
      //
    }
  };

  const handleSaveDraft = async () => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    const trimmedReply = reply.trim();

    if (!trimmedReply) {
      toast.info("Nothing to save", {
        description: "Type a message before saving a draft.",
      });
      return;
    }

    setFieldError(null);

    try {
      const payload = {
        message: trimmedReply,
      };

      const savedDraft = await dispatch(
        SupportTicketAgentDraftSave({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          payload,
        }),
      ).unwrap();

      if (
        savedDraft &&
        savedDraft?.draft_type === "manual" &&
        savedDraft?.message
      ) {
        setReply(savedDraft.message);
      }

      toast.success("Draft saved", {
        description: "Your reply has been saved as a draft.",
      });
    } catch (error) {
      showReplyError(error);
    }
  };

  const handleSend = async (
    mode:
      | "reply"
      | "note"
      | "customer_language"
      | "reply_and_resolve" = "reply",
  ) => {
    if (!storeCode || SupportTicketMessageSendIsLoading) return;

    const trimmedReply = reply.trim();
    if (!trimmedReply) {
      toast.error("Write a reply first", {
        description: "Type your reply in the composer before sending.",
      });
      return;
    }

    const ticketId = currentActiveSupportTicketIdRef.current;
    if (!ticketId) {
      toast.error("No ticket selected to send a reply.");
      return;
    }

    const tempId = createTempMessageId();
    const selectedFiles = attachments;
    const draftReply = reply;
    const optimisticMessage: SupportTicketMessage = {
      id: tempId,
      sender_type: "agent",
      message: trimmedReply,
      message_type: mode === "note" ? "internal" : "external",
      agent: tempId,
      message_direction: "outgoing",
      platform: "internal",
      channel: "web",
      content_type: selectedFiles.length ? "multipart" : "text/plain",
      metadata: {},
      attachments: [],
      pendingFiles: selectedFiles,
      created_at: new Date().toISOString(),
    };
    setSupportTicketMessages((current) => [...current, optimisticMessage]);
    setFieldError(null);
    setReply("");
    setAttachmentSelection({ ticketId: null, files: [] });

    try {
      const formData = new FormData();
      formData.append("message", trimmedReply);
      selectedFiles.forEach((file) => formData.append("attachments", file));

      if (mode === "note") {
        formData.append("message_type", "internal");
      }
      if (mode === "customer_language") {
        formData.append("translate_message", "true");
      }

      const sentMessage = await dispatch(
        SupportTicketMessageSend({
          storeCode,
          ticketId,
          formData,
        }),
      ).unwrap();

      if (currentActiveSupportTicketIdRef.current !== ticketId) return;

      if (mode !== "note") {
        setTicketRows((rows) => {
          const row = rows.find((item) => item.id === ticketId);
          if (!row || row.is_snoozed) return rows;
          return [
            {
              ...row,
              last_message: sentMessage.message,
              last_message_at: sentMessage.created_at,
            },
            ...rows.filter((item) => item.id !== ticketId),
          ];
        });
      }

      setSupportTicketMessages((current) => {
        const messages = current.filter(
          (message) => message.id !== sentMessage.id,
        );
        return messages.some((message) => message.id === tempId)
          ? messages.map((message) =>
              message.id === tempId ? sentMessage : message,
            )
          : [...messages, sentMessage];
      });

      toast.success(mode === "note" ? "Internal note added" : "Reply sent");

      // The server assigns an unassigned ticket to the agent who replies.
      const currentUser = session?.user;
      if (
        mode !== "note" &&
        currentUser?.user_id &&
        activeSupportTicket?.id === ticketId &&
        !activeSupportTicket.internal_assignee
      ) {
        applyTicketRowUpdate(ticketId, {
          internal_assignee: {
            id: currentUser?.user_id,
            name: currentUser?.name ?? currentUser?.email ?? "",
            email: currentUser?.email ?? "",
          },
        });
        dispatch(refreshFilterCounts());
        loadActivity(ticketId);
      }
    } catch (error) {
      if (currentActiveSupportTicketIdRef.current !== ticketId) return;
      showReplyError(error);
      setSupportTicketMessages((current) =>
        current.filter((message) => message.id !== tempId),
      );
      setReply(draftReply);
      setAttachmentSelection({ ticketId, files: selectedFiles });
      return;
    }

    // Only reached once the reply is out: a failed send leaves the ticket as is.
    if (mode === "reply_and_resolve") {
      await handleSupportTicketStatusUpdate("resolved", ticketId);
    }
  };

  /*
  const handleMessageImprove = async (action: string) => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    const trimmedReply = reply.trim();

    if (!trimmedReply) {
      toast.info("Nothing to improve", {
        description: "Type a message before before imrove a message.",
      });
      return;
    }

    try {
      const payload = {
        message: trimmedReply,
        action: action,
      };

      const improvedMessage = await dispatch(
        SupportMessageImprove({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          payload,
        }),
      ).unwrap();

      if (improvedMessage && improvedMessage?.message) {
        setReply(improvedMessage?.message);
      }

      toast.success("Message improved", {
        description: "Your message has been improved by AI.",
      });
    } catch {
      //
    }
  };
  */

  const handleTicketSnooze = async (snoozeTime: number | null) => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    try {
      const payload = {
        snoozed_until: snoozeTime
          ? new Date(Date.now() + snoozeTime).toISOString()
          : null,
      };

      const ticketSnoozed = await dispatch(
        SupportTicketSnooze({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          payload,
        }),
      ).unwrap();

      if (ticketSnoozed) {
        const isUnsnoozed = !ticketSnoozed?.snoozed_until;

        // When removing a snooze while the "Snoozed" filter is active, the
        // ticket no longer belongs in this view — pull it out of the list and
        // clear the active ticket so the panel resets to "No ticket selected".
        if (isUnsnoozed && activeFilter === "snoozed") {
          setTicketRows((current) =>
            current.filter(
              (ticket) => ticket.id !== currentActiveSupportTicketIdRef.current,
            ),
          );
          setActiveSupportTicket(null);
          setActiveTicketId(null);
        } else {
          setTicketRows((current) =>
            current.map((ticket) =>
              ticket.id === currentActiveSupportTicketIdRef.current
                ? { ...ticket, is_snoozed: isUnsnoozed ? false : true }
                : ticket,
            ),
          );

          setActiveSupportTicket((current) =>
            current
              ? {
                  ...current,
                  is_snoozed: !isUnsnoozed,
                  snoozed_until: ticketSnoozed?.snoozed_until,
                }
              : current,
          );
        }

        toast.success(
          snoozeTime === null ? "Snooze removed" : "Ticket snoozed",
          {
            description:
              snoozeTime === null
                ? "The ticket is no longer snoozed."
                : "The ticket has been snoozed successfully.",
          },
        );
      } else {
        toast.success("Ticket snooze", {
          description: "Failed to snooze this ticket.",
        });
      }
    } catch {
      //
    }
  };

  // Links one of the customer's orders to the open ticket, changes it, or
  // (with null) unlinks it.
  const handleSupportTicketOrderUpdate = async (orderId: number | null) => {
    const ticketId = currentActiveSupportTicketIdRef.current;
    if (!storeCode || !ticketId) return;
    const customer = activeSupportTicket?.customer;
    const customerOrders =
      customer && typeof customer === "object" ? customer.orders : null;

    try {
      const updated = await dispatch(
        SupportTicketOrderUpdate({ storeCode, ticketId, order: orderId }),
      ).unwrap();
      const linked = updated.order
        ? findLinkedOrder(null, customerOrders, updated.order)
        : null;

      applyTicketRowUpdate(ticketId, { order: updated.order });
      // The change is now part of the ticket's history.
      if (currentActiveSupportTicketIdRef.current === ticketId) {
        loadActivity(ticketId);
      }

      toast.success("Linked order", {
        description: updated.order
          ? linked?.order_number
            ? `Order #${linked.order_number} linked to this ticket.`
            : "Order linked to this ticket."
          : "Order unlinked from this ticket.",
      });
    } catch {
      // The thunk already showed why.
    }
  };

  // Addressed by the customer rather than the ticket: the ticket-scoped
  // route resolved to this same shopper before doing anything, and a ticket
  // raised by a guest has nobody to refresh.
  const handleCustomerOrderSync = async () => {
    if (!storeCode || !ticketCustomer?.id) return;

    try {
      const syncedOrders = await dispatch(
        SyncCustomerOrders({ storeCode, customerId: ticketCustomer.id }),
      ).unwrap();

      if (syncedOrders) {
        setActiveSupportTicket((current) =>
          current
            ? {
                ...current,
                customer:
                  current.customer && typeof current.customer !== "string"
                    ? {
                        ...current.customer,
                        orders: syncedOrders,
                      }
                    : current.customer,
              }
            : current,
        );

        toast.success("Order sync", {
          description: "Customer orders synced successfully.",
        });
      }
    } catch {
      //
    }
  };

  const handleSupportTicketStatusUpdate = async (
    status: SupportTicketStatus,
    // Passed by callers that act on a ticket that may no longer be the
    // active one by the time they get here.
    targetTicketId?: number,
  ) => {
    const ticketId = targetTicketId ?? currentActiveSupportTicketIdRef.current;
    if (!storeCode || !ticketId) return;

    try {
      const payload = {
        status: status,
      };

      // Read before the update: the queue counts move from this status.
      const previousStatus =
        ticketRows.find((ticket) => ticket.id === ticketId)?.status ??
        activeSupportTicket?.status;

      const updatedStatus = await dispatch(
        SupportTicketStatusUpdate({
          storeCode,
          ticketId,
          payload,
          previousStatus,
        }),
      ).unwrap();

      if (updatedStatus && listStatuses.includes(updatedStatus.status)) {
        // The new status is the one this tab shows (e.g. a ticket opened from
        // a link and moved to this tab's status), so keep it in the list.
        applyTicketRowUpdate(ticketId, { status: updatedStatus.status });
      } else if (updatedStatus) {
        setTicketRows((current) => {
          const remainingRows = current.filter(
            (ticket) => ticket.id !== ticketId,
          );

          // Narrow screens go back to the list rather than opening the
          // next ticket unasked.
          const narrow = isPhoneWidth();
          if (narrow && ticketId === currentActiveSupportTicketIdRef.current) {
            setPortraitView("list");
          }
          const nextTicket =
            ticketId === currentActiveSupportTicketIdRef.current
              ? narrow
                ? null
                : (remainingRows[0] ?? null)
              : undefined;

          if (nextTicket !== undefined) {
            setActiveSupportTicket((activeCurrent) =>
              activeCurrent && activeCurrent.id === ticketId
                ? nextTicket
                : activeCurrent,
            );

            setActiveTicketId((activeIdCurrent) =>
              activeIdCurrent === ticketId
                ? (nextTicket?.id ?? null)
                : activeIdCurrent,
            );
          }

          return remainingRows;
        });
      }

      if (updatedStatus) {
        toast.success("Ticket status", {
          description: `Ticket status updated to ${updatedStatus.status}.`,
        });
      }
    } catch {
      //
    }
  };

  const handleSupportTicketPriorityUpdate = async (
    priority: SupportTicketPriority,
  ) => {
    const ticketId = currentActiveSupportTicketIdRef.current;
    if (!storeCode || !ticketId) return;

    try {
      const payload = {
        priority: priority,
      };

      const updatedPriority = await dispatch(
        SupportTicketPriorityUpdate({ storeCode, ticketId, payload }),
      ).unwrap();

      if (updatedPriority) {
        applyTicketRowUpdate(ticketId, { priority: updatedPriority.priority });
        // The change is now part of the ticket's history.
        if (currentActiveSupportTicketIdRef.current === ticketId) {
          loadActivity(ticketId);
        }

        toast.success("Ticket priority", {
          description: `Ticket priority updated to ${updatedPriority.priority}.`,
        });
      }
    } catch {
      //
    }
  };

  const handleSupportTicketLanguageSentimentUpdate = async (payload: {
    language?: TicketLanguage;
    sentiment?: TicketSentiment;
  }) => {
    const ticketId = currentActiveSupportTicketIdRef.current;
    if (!storeCode || !ticketId) return;

    try {
      const updated = await dispatch(
        SupportTicketLanguageSentimentUpdate({ storeCode, ticketId, payload }),
      ).unwrap();

      if (updated) {
        applyTicketRowUpdate(ticketId, updated);
        // The change is now part of the ticket's history.
        if (currentActiveSupportTicketIdRef.current === ticketId) {
          loadActivity(ticketId);
        }

        toast.success("Ticket updated", {
          description: "Ticket language and sentiment saved.",
        });
      }
    } catch {
      //
    }
  };

  const handleSupportTicketMessagesTranslate = async (code: string) => {
    if (!storeCode || !currentActiveSupportTicketIdRef.current) return;

    if (supportTikcetMessages?.length === 0) {
      toast.success("Messages translation", {
        description: "No messages to translate.",
      });
      return;
    }

    const language = SUPPORTED_LANGUAGES.find(
      (language) => language.code === code,
    );

    if (!language) return;

    try {
      const payload = {
        language_code: language.code,
        language_name: language.name,
      };

      const translatedMessages = await dispatch(
        SupportTicketMessagesTranslate({
          storeCode,
          ticketId: currentActiveSupportTicketIdRef.current,
          payload,
        }),
      ).unwrap();

      setTranslatedLanguage({ code: language.code, name: language.name });

      if (translatedMessages?.messages?.length) {
        const translatedMessageMap = new Map<string, string>(
          translatedMessages.messages.map((message) => [
            String(message.id),
            message.message,
          ]),
        );

        const applyTranslations = (messages: SupportTicketMessage[] = []) =>
          messages.map((message) => {
            const translatedMessage = translatedMessageMap.get(
              String(message.id),
            );

            return translatedMessage
              ? {
                  ...message,
                  message: translatedMessage,
                }
              : message;
          });

        setSupportTicketMessages((currentMessages) =>
          applyTranslations(currentMessages),
        );

        setActiveSupportTicket((current) =>
          current
            ? {
                ...current,
                messages: applyTranslations(current.messages),
              }
            : current,
        );

        toast.success("Messages translated", {
          description: `Translated to ${language.name}.`,
        });
      }
    } catch {
      //
    }
  };

  /** Opens another of the customer's tickets, from the Customer tab. */
  const handleOpenOtherTicket = (ticketId: number) => {
    setIsDetailsOpen(false);
    setPortraitView("conversation");
    setReply("");
    setTranslatedLanguage(null);
    setAttachmentSelection({ ticketId: null, files: [] });
    setActiveTicketId(ticketId);
  };

  // Support Ticket Filter Utilities
  const handleFilterOpenChange = (open: boolean) => {
    setIsFilterOpen(open);
    if (open) {
      setDraftFilters(appliedFilters);
    }
  };

  const handleApplyFilters = (selection: TicketFilterSelection) => {
    updateQueryParams({
      priority: selection.priorities.join(",") || null,
      status: selection.statuses.join(",") || null,
      created_from: selection.createdFrom || null,
      created_to: selection.createdTo || null,
    });
    setAppliedStatuses(selection.statuses);
    // Switch to the status just picked. If it was cleared while its tab was
    // open, go back to the Open tab, since that tab no longer exists.
    if (selection.statuses.length) {
      setActiveQueue(selection.statuses[0]);
    } else if (appliedStatuses.some((status) => status === activeQueue)) {
      setActiveQueue(DEFAULT_HELPDESK_QUEUE);
    }
    setIsFilterOpen(false);
  };

  // On a phone the conversation pane (and its placeholders) show only when
  // a ticket is open and the user has chosen it; otherwise the list does.
  const showConversationBelowLg =
    portraitView === "conversation" && activeTicketId !== null;
  const conversationPaneClass = showConversationBelowLg ? "flex" : "hidden";

  const ticketIsClosed =
    activeSupportTicket?.status === "closed" ||
    activeSupportTicket?.status === "resolved";
  // Resolving needs an agent reply to the customer first; internal notes
  // don't count. Send & Resolve is unaffected: it sends that reply itself.
  const hasAgentReply = supportTikcetMessages.some(
    (message) =>
      message.sender_type === "agent" && message.message_type !== "internal",
  );

  return (
    <div className="flex h-app-screen min-h-0 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        <TicketListPanel
          className={showConversationBelowLg ? "hidden" : "flex"}
          rows={ticketRows}
          activeTicketId={activeSupportTicket?.id ?? null}
          listStatuses={listStatuses}
          activeQueue={activeQueue}
          pickedStatuses={appliedFilters.statuses}
          activeFilter={activeFilter}
          filterCounts={FetchSupportTicketFilterCountsData}
          onQueueChange={handleQueueChange}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          onSelectTicket={handleSelectTicket}
          // Loading while the tickets are fetched, and also during the 800ms
          // after typing or clearing the search, before that fetch starts.
          // Without this, the old results would stay on screen with no
          // spinner for that moment, as if the search did nothing.
          isLoading={
            FetchSupportTicketsLoading || searchValue.trim() !== debouncedSearch
          }
          isLoadingMore={isLoadingMore}
          hasMore={Boolean(FetchSupportTicketsListData?.next)}
          onLoadMore={() => {
            if (Boolean(FetchSupportTicketsListData?.next)) {
              setPage((current) => current + 1);
            }
          }}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filters={draftFilters}
          activeFilterCount={
            appliedFilters.priorities.length +
            appliedFilters.statuses.length +
            (appliedFilters.createdFrom || appliedFilters.createdTo ? 1 : 0)
          }
          isFilterOpen={isFilterOpen}
          onFilterOpenChange={handleFilterOpenChange}
          onFiltersChange={setDraftFilters}
          onApplyFilters={() => handleApplyFilters(draftFilters)}
          onClearFilters={() => {
            setDraftFilters(emptyTicketFilters);
            handleApplyFilters(emptyTicketFilters);
          }}
          supportTicketStatusCount={FetchSupportTicketsListData.status_counts}
        />
        {(FetchSupportTicketsLoading || FetchSupportTicketDetailsIsLoading) &&
        activeSupportTicket?.id !== activeTicketId ? (
          <div
            className={cn(
              "min-w-0 flex-1 items-center justify-center bg-muted/30 md:flex",
              conversationPaneClass,
            )}
          >
            <LoadingState label="Loading conversation…" />
          </div>
        ) : linkedTicketMissing ? (
          <div
            className={cn(
              "min-w-0 flex-1 flex-col items-center justify-center gap-1 bg-muted/30 px-6 text-center md:flex",
              conversationPaneClass,
            )}
          >
            <IconInbox className="mb-1 size-7 text-muted-foreground opacity-40" />
            <Typography variant="small" as="p">
              Ticket Not Found
            </Typography>
            <Typography variant="muted">
              This ticket could not be opened. It may belong to another store,
              or have been removed.
            </Typography>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => setActiveTicketId(null)}
            >
              Back To Inbox
            </Button>
          </div>
        ) : !activeSupportTicket ? (
          <div
            className={cn(
              "min-w-0 flex-1 flex-col items-center justify-center gap-1 bg-muted/30 px-6 text-center md:flex",
              conversationPaneClass,
            )}
          >
            <IconInbox className="mb-1 size-7 text-muted-foreground opacity-40" />
            <Typography variant="small" as="p">
              No Ticket Selected
            </Typography>
            <Typography variant="muted">
              Open a ticket from the list to see its conversation.
            </Typography>
          </div>
        ) : (
          <ConversationPanel
            className={conversationPaneClass}
            onBack={() => {
              // Closes the ticket, not just the pane: leaving it open would
              // keep its id in the URL, and a refresh would reopen it.
              setPortraitView("list");
              setActiveTicketId(null);
            }}
            onShowDetails={() => setIsDetailsOpen(true)}
            ticket={activeSupportTicket}
            messages={supportTikcetMessages}
            staff={staff}
            currentUser={{
              name: session?.user?.name,
              email: session?.user?.email,
            }}
            reply={reply}
            replyError={replyError}
            attachments={attachments}
            onAttachmentsChange={(files) =>
              setAttachmentSelection({ ticketId: activeTicketId, files })
            }
            isSending={SupportTicketMessageSendIsLoading}
            onReplyChange={(value) => {
              setReply(value);
              setFieldError(null);
            }}
            onSend={handleSend}
            onSaveDraft={handleSaveDraft}
            isClosed={ticketIsClosed}
            onTranslate={handleSupportTicketMessagesTranslate}
            isTranslating={SupportTicketMessagesTranslateIsLoading}
            translatedLanguage={translatedLanguage}
          />
        )}
        {(FetchSupportTicketsLoading || FetchSupportTicketDetailsIsLoading) &&
        activeSupportTicket?.id !== activeTicketId ? (
          <TicketDetailsPlaceholder loading label="Loading ticket details…" />
        ) : !activeSupportTicket ? (
          <TicketDetailsPlaceholder label="Select a ticket to see its details." />
        ) : (
          <TicketDetailsPanel
            open={isDetailsOpen}
            onOpenChange={setIsDetailsOpen}
            ticket={activeSupportTicket}
            copilot={
              storeCode
                ? {
                    storeCode,
                    ticketId: activeSupportTicket.id,
                    refreshKey: activeSupportTicket.status,
                    onInsertDraft: setReply,
                  }
                : undefined
            }
            isClosed={ticketIsClosed}
            allowedStatuses={(
              STATUS_TRANSITIONS[activeSupportTicket.status] ?? []
            ).filter((status) => status !== "resolved" || hasAgentReply)}
            onRequestStatus={(status) =>
              status !== "snoozed" && setPendingStatus(status)
            }
            onPriorityChange={handleSupportTicketPriorityUpdate}
            staff={assignableStaff}
            canAssign={canAssign}
            onAssign={handleStaffAssign}
            onLanguageSentimentChange={(payload) =>
              payload.language
                ? setPendingLanguage(payload.language)
                : handleSupportTicketLanguageSentimentUpdate(payload)
            }
            availableTags={ticketTags ?? []}
            isTagPickerOpen={showTagPicker}
            onTagPickerOpenChange={(open) =>
              open !== showTagPicker && handleToggleTagPicker()
            }
            tagsLoading={FetchSupportTicketTagsIsLoading}
            isLoadingMoreTags={FetchSupportTicketTagsIsLoading && tagPage > 1}
            hasMoreTags={Boolean(FetchSupportTicketTagsData?.next)}
            onLoadMoreTags={() => {
              if (FetchSupportTicketTagsData?.next) {
                setTagPage((current) => current + 1);
              }
            }}
            tagSearch={tagSearchInput}
            onTagSearchChange={setTagSearchInput}
            onAddTag={handleAddTag}
            onRequestTagRemoval={(tagId) => {
              const tag = activeSupportTicket.tags?.find(
                (candidate) => candidate.id === tagId,
              );
              setPendingTagRemoval({
                id: tagId,
                name: tag?.name ?? "this tag",
              });
            }}
            customer={ticketCustomer}
            customerName={customerLabel(activeSupportTicket.customer)}
            ordersLoading={FetchSupportTicketDetailsIsLoading}
            onOrdersSync={handleCustomerOrderSync}
            orderSyncLoading={SyncCustomerOrdersIsLoading}
            ordersDisabled={ticketIsClosed}
            onOrderChange={handleSupportTicketOrderUpdate}
            onRequestOrderUnlink={() =>
              setPendingOrderUnlink(activeSupportTicket.order_id ?? "")
            }
            orderUpdating={isOrderUpdating}
            otherTickets={otherCustomerTickets}
            otherTicketsLoading={FetchFreshdeskTicketIdIsLoading}
            onLinkCustomer={() => setIsLinkCustomerOpen(true)}
            onOpenTicket={handleOpenOtherTicket}
            activity={ticketActivity}
            activityLoading={
              SupportTicketActivityFetchIsLoading ||
              activityTicketId !== activeTicketId
            }
          />
        )}
      </div>

      {storeCode && activeSupportTicket ? (
        <CopilotLauncher
          storeCode={storeCode}
          ticketId={activeSupportTicket.id}
          refreshKey={activeSupportTicket.status}
          onInsertDraft={setReply}
        />
      ) : null}

      {storeCode ? (
        <LinkCustomerDialog
          open={isLinkCustomerOpen}
          onOpenChange={setIsLinkCustomerOpen}
          storeCode={storeCode}
          linking={SupportTicketCustomerLinkIsLoading}
          onLink={(customer) => handleLinkCustomer(customer.id)}
        />
      ) : null}

      <AlertDialog
        open={pendingStatus !== null}
        onOpenChange={(open) => {
          if (!open) setPendingStatus(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingConfirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingConfirmation?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0" />A mail will be
            sent to the customer to let them know about this change.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={pendingStatus === "closed" ? "destructive" : "default"}
              onClick={() => {
                if (pendingStatus)
                  handleSupportTicketStatusUpdate(pendingStatus);
              }}
            >
              {pendingConfirmation?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingLanguage !== null}
        onOpenChange={(open) => {
          if (!open) setPendingLanguage(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Change Customer&apos;s Language?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The customer&apos;s language will change to{" "}
              <span className="font-semibold text-foreground">
                {SUPPORTED_LANGUAGES.find(
                  (language) => language.code === pendingLanguage,
                )?.name ?? pendingLanguage}
              </span>
              . Replies sent in the customer&apos;s language will go out in this
              language.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingLanguage)
                  handleSupportTicketLanguageSentimentUpdate({
                    language: pendingLanguage,
                  });
              }}
            >
              Change Language
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingTagRemoval !== null}
        onOpenChange={(open) => {
          if (!open) setPendingTagRemoval(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove This Tag?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-semibold text-foreground">
                {pendingTagRemoval?.name}
              </span>{" "}
              will be taken off this ticket. If it set the ticket&apos;s SLA,
              the SLA is recalculated from the ticket&apos;s remaining tags, or
              removed when none sets one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingTagRemoval) handleRemoveTag(pendingTagRemoval.id);
              }}
            >
              Remove Tag
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingOrderUnlink !== null}
        onOpenChange={(open) => {
          if (!open) setPendingOrderUnlink(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlink This Order?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingOrderUnlink ? (
                <span className="font-semibold text-foreground">
                  Order #{pendingOrderUnlink}
                </span>
              ) : (
                "The order"
              )}{" "}
              will no longer be linked to this ticket. You can link it, or
              another of the customer&apos;s orders, again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => handleSupportTicketOrderUpdate(null)}
            >
              Unlink Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
