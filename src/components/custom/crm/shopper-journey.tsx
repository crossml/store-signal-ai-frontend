"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  IconChevronRight,
  IconCreditCard,
  IconExternalLink,
  IconEye,
  IconHandClick,
  IconMessageChatbot,
  IconPhoto,
  IconRepeat,
  IconSearch,
  IconShoppingBag,
  IconShoppingCart,
  type Icon,
} from "@tabler/icons-react";

import {
  Panel,
  PanelSwitch,
  Row,
  TonePill,
  activityTime,
} from "@/components/custom/crm/detail-panels";
import {
  DEFAULT_DASHBOARD_FILTERS,
  DashboardRangeFilter,
  RANGE_OPTIONS,
  resolveDashboardRange,
  type DashboardFilterState,
} from "@/components/custom/dashboard-filters";
import { LoadingState } from "@/components/custom/loading-state";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Spinner } from "@/components/ui/spinner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  capitalizeText,
  custructTimeInHumanReadableFormat,
  endOfDay,
  formatDateTime,
  formatPrice,
  getThreadHref,
  startOfDay,
} from "@/lib/helpers";
import type { BadgeTone } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import {
  FetchShopperJourney,
  type JourneyEvent,
  type JourneyProduct,
  type JourneySummary,
  type JourneyVisit,
  type Shopper,
} from "@/redux/api-slice/customer-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/** Engaged time as "45s", "2m 10s" or "1h 5m". */
export function formatEngaged(ms: number) {
  const seconds = Math.round(ms / 1000);
  return seconds < 3600
    ? custructTimeInHumanReadableFormat(seconds, "seconds")
    : custructTimeInHumanReadableFormat(Math.round(seconds / 60), "minutes");
}

/** The product's name; the backend sends null once it left the store. */
function productName(product: JourneyProduct) {
  return product ? product.name : "Product No Longer Available";
}

/** UTM tags that plain title case gets wrong ("Cpc", "Youtube"). */
const UTM_NAMES: Record<string, string> = {
  fb: "Facebook",
  ig: "Instagram",
  yt: "YouTube",
  youtube: "YouTube",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  cpc: "Paid Search",
  ppc: "Paid Search",
  paid_social: "Paid Social",
  sms: "SMS",
};

/** One UTM tag as people say it: "winter_sale" → "Winter Sale". */
function utmLabel(tag: string) {
  const key = tag.trim().toLowerCase();
  return UTM_NAMES[key] ?? capitalizeText(key);
}

/**
 * Where the visit came from, readable: "Instagram (Social) · Winter Sale
 * Campaign" from its UTM tags, else the referring site, else "Direct".
 */
function visitSource(visit: JourneyVisit) {
  const [source, medium] = [visit.utm_source, visit.utm_medium].map((tag) =>
    tag ? utmLabel(tag) : "",
  );
  const from = source && medium ? `${source} (${medium})` : source || medium;
  const campaign = visit.utm_campaign ? utmLabel(visit.utm_campaign) : "";
  const utm = [
    from,
    campaign && !/campaign$/i.test(campaign)
      ? `${campaign} Campaign`
      : campaign,
  ]
    .filter(Boolean)
    .join(" · ");
  if (utm) return utm;
  if (!visit.referrer) return "Direct";
  try {
    return new URL(visit.referrer).hostname.replace(/^www\./, "");
  } catch {
    return visit.referrer;
  }
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** A country code as its name, "IN" → "India"; the code if unknown. */
export function countryName(code: string | null | undefined) {
  if (!code) return "";
  try {
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

/** A browser language as its name, "en-IN" → "English (India)". */
function languageName(code: string) {
  if (!code) return "";
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** A product's picture, or a placeholder when it has none. */
export function ProductThumb({
  image,
  className,
}: {
  image?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground",
        className,
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <IconPhoto className="size-4" />
      )}
    </span>
  );
}

/** The header badge for a shopper who came back; the backend decides. */
export function ReturningBadge({
  summary,
}: {
  summary: JourneySummary | null;
}) {
  if (!summary?.returning) return null;
  return (
    <TonePill tone="info">
      <IconRepeat />
      Returning
    </TonePill>
  );
}

const CART_ACTIONS: Record<string, { label: string; tone: BadgeTone }> = {
  add: { label: "Added To Cart", tone: "success" },
  remove: { label: "Removed From Cart", tone: "danger" },
  update: { label: "Changed Cart", tone: "neutral" },
};

/** What one event says; null for a type this screen doesn't know yet. */
function eventText(event: JourneyEvent): {
  icon: Icon;
  title: string;
  detail: string;
  href?: string;
  /** A short coloured label, e.g. what happened to the cart. */
  tag?: { label: string; tone: BadgeTone };
} | null {
  switch (event.type) {
    case "page_view":
      return {
        icon: IconEye,
        title:
          event.page_type === "product"
            ? productName(event.product)
            : `${capitalizeText(event.page_type)} Page`,
        detail: [
          `Viewed for ${formatEngaged(event.engaged_ms)}`,
          event.size_chart_opens > 0
            ? `Opened Size Chart${event.size_chart_opens > 1 ? ` ×${event.size_chart_opens}` : ""}`
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "search":
      return {
        icon: IconSearch,
        title: `Searched “${event.term}”`,
        detail: `${event.results_count} result${event.results_count === 1 ? "" : "s"}`,
      };
    case "cart_change":
      return {
        icon: IconShoppingCart,
        title: productName(event.product),
        tag: CART_ACTIONS[event.action] ?? {
          label: capitalizeText(event.action),
          tone: "neutral",
        },
        detail: [
          event.variant?.name,
          `Qty ${event.quantity}`,
          formatPrice(event.unit_price, event.currency),
          event.source === "page" ? null : `via ${event.source}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "checkout_step":
      return {
        icon: IconCreditCard,
        title: `Checkout ${capitalizeText(event.step)}`,
        detail: event.order_external_id
          ? `Order ${event.order_external_id}`
          : "",
      };
    case "chat":
      return {
        icon: IconMessageChatbot,
        title: "Started A Chat",
        detail: event.message,
        href: getThreadHref(event.thread_id, event.is_active),
      };
    case "suggestion":
      return {
        icon: IconHandClick,
        title: "Tapped Suggestion",
        detail: [
          event.suggestion,
          event.surface ? `on ${capitalizeText(event.surface)}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "order":
      // Just the name and a link: the Orders panel shows the total.
      return {
        icon: IconShoppingBag,
        title: `Placed Order ${event.name}`,
        detail: "",
        href: event.order_id ? `/crm/orders/${event.order_id}` : undefined,
      };
    default:
      return null;
  }
}

function JourneyEventItem({ event }: { event: JourneyEvent }) {
  const text = eventText(event);
  if (!text) return null;
  const Icon = text.icon;
  const product = eventProduct(event);
  const productView =
    event.type === "page_view" && event.page_type === "product" ? event : null;

  const body = (
    <>
      {product !== undefined ? (
        <ProductThumb image={product?.image} />
      ) : (
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-3.5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{text.title}</span>
        {text.detail ? (
          <span className="block truncate text-xs text-muted-foreground">
            {text.detail}
          </span>
        ) : null}
        {text.tag || productView?.variants.length || productView?.hesitated ? (
          <span className="mt-1 flex flex-wrap gap-1">
            {text.tag ? (
              <TonePill tone={text.tag.tone}>{text.tag.label}</TonePill>
            ) : null}
            {productView?.hesitated ? (
              <TonePill tone="warning">Hesitated</TonePill>
            ) : null}
            {productView?.variants.map((variant, index) => (
              <TonePill key={`${variant.external_id}-${index}`} tone="neutral">
                {variant.name} · {formatEngaged(variant.engaged_ms)}
              </TonePill>
            ))}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <li>
      {text.href ? (
        <Link
          href={text.href}
          className="flex items-start gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60"
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 px-2 py-1.5">{body}</div>
      )}
    </li>
  );
}

function VisitItem({ visit }: { visit: JourneyVisit }) {
  return (
    <Collapsible asChild>
      <li>
        <CollapsibleTrigger className="group flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60">
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">
              {formatDateTime(visit.started_at)}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {[
                capitalizeText(visit.device_type),
                countryName(visit.country),
                visitSource(visit),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span className="shrink-0 text-sm tabular-nums">
            <span className="sr-only">Time on site </span>
            {formatEngaged(visit.engaged_ms)}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ol className="flex flex-col pr-2 pb-3 pl-9">
            {visit.events.map((event, index) => (
              <JourneyEventItem key={`${event.type}-${index}`} event={event} />
            ))}
          </ol>
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}

/** Every tracked event type as a row under the chart, in shopping order. */
const EVENT_ROWS: { type: JourneyEvent["type"]; label: string; icon: Icon }[] =
  [
    { type: "page_view", label: "Page Views", icon: IconEye },
    { type: "search", label: "Searches", icon: IconSearch },
    { type: "suggestion", label: "Suggestions", icon: IconHandClick },
    { type: "chat", label: "Chats", icon: IconMessageChatbot },
    { type: "cart_change", label: "Cart", icon: IconShoppingCart },
    { type: "checkout_step", label: "Checkout", icon: IconCreditCard },
    { type: "order", label: "Orders", icon: IconShoppingBag },
  ];

type EventFilter = JourneyEvent["type"] | "all";

// The chart's y-axis width; event row labels use the same width so each
// event icon sits right under its day on the line.
const CHART_AXIS_WIDTH = 88;
const CHART_RIGHT_MARGIN = 16;
// The journey's periods: no "Today", a one-day chart says little.
const JOURNEY_RANGE_OPTIONS = RANGE_OPTIONS.filter(
  (option) => option.value !== "today",
);
// Past this many days the icons get smaller and drop their count bubble,
// so neighbouring days don't overlap; the hover card still has the count.
const COMPACT_CHART_DAYS = 14;
// Events shown when hovering an event icon; a click shows them all.
const HOVER_PREVIEW_COUNT = 3;
// ponytail: the chart reads one page; a range with more visits than this
// charts only the newest, until "Load More".
const JOURNEY_RANGE_PAGE_SIZE = 100;

type DayPoint = {
  day: string;
  label: string;
  minutes: number;
  visits: number;
  events: JourneyEvent[];
};

const engagementConfig = {
  minutes: { label: "Time On Site", color: "var(--chart-3)" },
} satisfies ChartConfig;

function emptyDay(day: string): DayPoint {
  return {
    day,
    label: format(parseISO(day), "MMM d"),
    minutes: 0,
    visits: 0,
    events: [],
  };
}

/** Minutes on site and events per day, for every day of the range. */
function engagementByDay(
  visits: JourneyVisit[],
  from: string,
  to: string,
): DayPoint[] {
  const byDay = new Map<string, DayPoint>();
  for (const visit of visits) {
    const day = format(parseISO(visit.started_at), "yyyy-MM-dd");
    const point = byDay.get(day) ?? emptyDay(day);
    point.minutes += visit.engaged_ms / 60000;
    point.visits += 1;
    point.events.push(...visit.events);
    byDay.set(day, point);
  }
  if (!from || !to) return [];

  // Days without a visit sit at zero, so gaps between visits show.
  return eachDayOfInterval({ start: parseISO(from), end: parseISO(to) }).map(
    (date) => {
      const point = byDay.get(format(date, "yyyy-MM-dd"));
      if (!point) return emptyDay(format(date, "yyyy-MM-dd"));
      return {
        ...point,
        minutes: Math.round(point.minutes * 10) / 10,
        events: [...point.events].sort((a, b) => a.at.localeCompare(b.at)),
      };
    },
  );
}

/** The product an event is about; undefined when it isn't about one. */
function eventProduct(event: JourneyEvent): JourneyProduct | undefined {
  if (event.type === "cart_change") return event.product;
  if (event.type === "page_view" && event.page_type === "product") {
    return event.product;
  }
  return undefined;
}

function EngagementTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: DayPoint }[];
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  const rows = [
    { label: "Time On Site", value: formatEngaged(point.minutes * 60000) },
    { label: "Visits", value: point.visits.toString() },
    ...EVENT_ROWS.map((row) => ({
      label: row.label,
      value: point.events.filter((event) => event.type === row.type).length,
    }))
      .filter((row) => row.value > 0)
      .map((row) => ({ ...row, value: row.value.toString() })),
  ];
  return (
    <div className="grid min-w-36 gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="font-medium">{format(parseISO(point.day), "EEE, MMM d")}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{row.label}</span>
          <span className="font-medium tabular-nums">{row.value}</span>
        </p>
      ))}
      {point.visits ? (
        <p className="text-muted-foreground">Click to see full details</p>
      ) : null}
    </div>
  );
}

/** The product photo, or the event's icon when it isn't about a product. */
function EventImage({
  event,
  icon: EventIcon,
  className,
}: {
  event: JourneyEvent;
  icon: Icon;
  className?: string;
}) {
  const product = eventProduct(event);
  return product !== undefined ? (
    <ProductThumb image={product?.image} className={className} />
  ) : (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground",
        className,
      )}
    >
      <EventIcon className="size-4" />
    </span>
  );
}

/** One event in the hover card: photo, what happened, when. */
function EventPreview({ event }: { event: JourneyEvent }) {
  const text = eventText(event);
  if (!text) return null;
  return (
    <li className="flex items-center gap-2.5">
      <EventImage event={event} icon={text.icon} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{text.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {[format(parseISO(event.at), "h:mm a"), text.tag?.label, text.detail]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </li>
  );
}

/** One event in the day panel, with every detail we have. */
function EventCard({ event }: { event: JourneyEvent }) {
  const text = eventText(event);
  if (!text) return null;
  const product = eventProduct(event);
  const pageView = event.type === "page_view" ? event : null;

  return (
    <li className="flex gap-3 rounded-lg border p-3">
      <EventImage event={event} icon={text.icon} className="size-16" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium">{text.title}</p>
          <time
            dateTime={event.at}
            className="shrink-0 text-xs text-muted-foreground tabular-nums"
          >
            {format(parseISO(event.at), "h:mm a")}
          </time>
        </div>
        {text.detail ? (
          <p className="text-xs text-muted-foreground">{text.detail}</p>
        ) : null}
        {text.tag || pageView?.hesitated || pageView?.variants.length ? (
          <div className="flex flex-wrap gap-1">
            {text.tag ? (
              <TonePill tone={text.tag.tone}>{text.tag.label}</TonePill>
            ) : null}
            {pageView?.hesitated ? (
              <TonePill tone="warning">Hesitated</TonePill>
            ) : null}
            {pageView?.variants.map((variant, index) => (
              <TonePill key={`${variant.external_id}-${index}`} tone="neutral">
                {variant.name} · {formatEngaged(variant.engaged_ms)}
              </TonePill>
            ))}
          </div>
        ) : null}
        {product?.url ? (
          <a
            href={product.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-fit items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            View On Store
            <IconExternalLink className="size-3.5" />
          </a>
        ) : text.href ? (
          <Link
            href={text.href}
            className="w-fit text-xs font-medium text-primary hover:underline"
          >
            {event.type === "chat" ? "Open Chat" : "Open Order"}
          </Link>
        ) : null}
      </div>
    </li>
  );
}

/** A side panel with one day's events in full, filterable by type. */
function JourneyDaySheet({
  point,
  open,
  type,
  onTypeChange,
  onClose,
}: {
  point: DayPoint | undefined;
  open: boolean;
  type: EventFilter;
  onTypeChange: (type: EventFilter) => void;
  onClose: () => void;
}) {
  const filters = point
    ? [
        { value: "all" as EventFilter, label: `All (${point.events.length})` },
        ...EVENT_ROWS.map((row) => ({
          value: row.type as EventFilter,
          label: row.label,
          count: point.events.filter((event) => event.type === row.type).length,
        }))
          .filter((row) => row.count > 0)
          .map((row) => ({
            value: row.value,
            label: `${row.label} (${row.count})`,
          })),
      ]
    : [];
  const events = point
    ? point.events.filter((event) => type === "all" || event.type === type)
    : [];

  return (
    <Sheet open={open && !!point} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:sm:max-w-md"
      >
        {point ? (
          <>
            <SheetHeader className="gap-3 border-b">
              <div>
                <SheetTitle>
                  {format(parseISO(point.day), "EEEE, MMM d")}
                </SheetTitle>
                <SheetDescription>
                  {formatEngaged(point.minutes * 60000)} On Site ·{" "}
                  {point.visits} Visit{point.visits === 1 ? "" : "s"}
                </SheetDescription>
              </div>
              <PanelSwitch
                options={filters}
                value={type}
                onChange={onTypeChange}
              />
            </SheetHeader>
            <ol className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
              {events.map((event, index) => (
                <EventCard key={`${event.type}-${index}`} event={event} />
              ))}
            </ol>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/** A row per tracked event type, an icon under each day it happened. */
function EventRows({
  points,
  onOpen,
}: {
  points: DayPoint[];
  onOpen: (day: string, type: EventFilter) => void;
}) {
  const compact = points.length > COMPACT_CHART_DAYS;
  const rows = EVENT_ROWS.filter((row) =>
    points.some((point) =>
      point.events.some((event) => event.type === row.type),
    ),
  );

  return (
    <div className="flex flex-col pb-2">
      {rows.map((row) => {
        const RowIcon = row.icon;
        return (
          <div key={row.type} className="flex h-8 items-center">
            <span
              className="shrink-0 truncate pr-4 text-right text-xs text-muted-foreground"
              style={{ width: CHART_AXIS_WIDTH }}
            >
              {row.label}
            </span>
            <div
              className="relative h-full flex-1 border-t border-dashed"
              style={{ marginRight: CHART_RIGHT_MARGIN }}
            >
              {points.map((point, index) => {
                const events = point.events.filter(
                  (event) => event.type === row.type,
                );
                if (!events.length) return null;
                const more = events.length - HOVER_PREVIEW_COUNT;
                // The line's days are evenly spaced edge to edge; one day sits
                // in the middle.
                const left =
                  points.length > 1 ? (index / (points.length - 1)) * 100 : 50;
                return (
                  <HoverCard key={point.day} openDelay={100} closeDelay={100}>
                    <HoverCardTrigger asChild>
                      <button
                        type="button"
                        aria-label={`${row.label} on ${point.label}: ${events.length}`}
                        onClick={() => onOpen(point.day, row.type)}
                        className={cn(
                          "absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-background hover:bg-muted",
                          compact ? "size-5" : "size-6",
                        )}
                        style={{ left: `${left}%` }}
                      >
                        <RowIcon className={compact ? "size-3" : "size-3.5"} />
                        {events.length > 1 && !compact ? (
                          <span className="absolute -top-1.5 -right-2.5 rounded-full bg-foreground px-1 text-[10px] leading-4 text-background tabular-nums">
                            {events.length}
                          </span>
                        ) : null}
                      </button>
                    </HoverCardTrigger>
                    <HoverCardContent className="flex w-80 flex-col gap-3 p-3">
                      <p className="text-xs font-medium text-muted-foreground">
                        {format(parseISO(point.day), "EEE, MMM d")} ·{" "}
                        {row.label}
                      </p>
                      <ul className="flex flex-col gap-2.5">
                        {events
                          .slice(0, HOVER_PREVIEW_COUNT)
                          .map((event, eventIndex) => (
                            <EventPreview key={eventIndex} event={event} />
                          ))}
                      </ul>
                      <p className="border-t pt-2 text-xs text-muted-foreground">
                        {more > 0 ? `+${more} more · ` : ""}Click to see full
                        details
                      </p>
                    </HoverCardContent>
                  </HoverCard>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Time on site per day as a line, with every tracked event under it. */
function EngagementChart({
  points,
  onOpen,
}: {
  points: DayPoint[];
  onOpen: (day: string, type: EventFilter) => void;
}) {
  return (
    <div className="border-b px-4 pt-3">
      <ChartContainer
        config={engagementConfig}
        className="h-48 w-full [&_.recharts-surface]:cursor-pointer"
      >
        <AreaChart
          accessibilityLayer
          data={points}
          margin={{ top: 12, right: CHART_RIGHT_MARGIN, left: 0 }}
          // A click on a day opens all of its events.
          onClick={(state) => {
            if (state?.activeTooltipIndex == null) return;
            const point = points[Number(state.activeTooltipIndex)];
            if (point?.visits) onOpen(point.day, "all");
          }}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={24}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={CHART_AXIS_WIDTH}
            allowDecimals={false}
            tickFormatter={(value) => `${value}m`}
          />
          <ChartTooltip content={<EngagementTooltip />} />
          <Area
            type="monotone"
            dataKey="minutes"
            stroke="var(--color-minutes)"
            strokeWidth={2}
            fill="var(--color-minutes)"
            fillOpacity={0.1}
            dot={(props: {
              cx?: number;
              cy?: number;
              index?: number;
              payload?: DayPoint;
            }) => (
              <circle
                key={`dot-${props.index}`}
                cx={props.cx}
                cy={props.cy}
                r={props.payload?.visits ? 4 : 0}
                fill="var(--color-minutes)"
                stroke="var(--background)"
                strokeWidth={2}
              />
            )}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--background)" }}
          />
        </AreaChart>
      </ChartContainer>
      <EventRows points={points} onOpen={onOpen} />
    </div>
  );
}

/** The shopper's visits in a date range: a day-by-day chart, then the visits. */
export function ShoppingJourneyPanel({
  storeCode,
  shopper,
  summary,
  summaryFailed,
}: {
  storeCode: string;
  shopper: Shopper;
  summary: JourneySummary | null;
  summaryFailed: boolean;
}) {
  const dispatch = useAppDispatch();
  const {
    FetchShopperJourneyData: journey,
    FetchShopperJourneyIsLoading: isLoading,
    FetchShopperJourneyIsSuccess: isSuccess,
    FetchShopperJourneyIsError: error,
    FetchShopperJourneyPage: page,
  } = useAppSelector(
    (state) => state.GetCustomerReducer.FetchShopperJourneyState,
  );
  const visits = journey.results;
  const [range, setRange] = useState<DashboardFilterState>(
    DEFAULT_DASHBOARD_FILTERS,
  );
  const [daySheet, setDaySheet] = useState<{
    day: string;
    type: EventFilter;
    open: boolean;
  }>({ day: "", type: "all", open: false });
  const { from, to } = resolveDashboardRange(range);
  const points = engagementByDay(visits, from, to);

  // Load the range's visits again whenever the shopper or the range changes.
  useEffect(() => {
    if (!storeCode || !from || !to) return;
    dispatch(
      FetchShopperJourney({
        storeCode,
        shopper,
        pageSize: JOURNEY_RANGE_PAGE_SIZE,
        startedFrom: startOfDay(from),
        startedTo: endOfDay(to),
      }),
    );
  }, [dispatch, storeCode, shopper, from, to]);

  const facts = summary?.first_seen
    ? [
        { label: "First Seen", value: activityTime(summary.first_seen) },
        {
          label: "Last Seen",
          value: summary.last_seen ? activityTime(summary.last_seen) : "—",
        },
        { label: "Visits", value: summary.visits.toLocaleString() },
        { label: "Time On Site", value: formatEngaged(summary.engaged_ms) },
      ]
    : [];

  return (
    <Panel
      title="Shopping Journey"
      action={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DashboardRangeFilter
            filters={range}
            onChange={setRange}
            numberOfMonths={1}
            options={JOURNEY_RANGE_OPTIONS}
          />
        </div>
      }
    >
      {facts.length ? (
        <dl className="grid grid-cols-2 gap-3 border-b px-4 py-3 sm:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-sm font-medium tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {summaryFailed ? (
        <p className="border-b px-4 py-2 text-xs text-muted-foreground">
          Couldn&apos;t load the journey numbers, product interest and insights.
        </p>
      ) : null}

      {visits.length ? (
        <>
          <EngagementChart
            points={points}
            onOpen={(day, type) => setDaySheet({ day, type, open: true })}
          />
          <ul className="divide-y">
            {visits.map((visit) => (
              <VisitItem key={visit.id} visit={visit} />
            ))}
          </ul>
          {error ? (
            <p className="px-4 pt-3 text-center text-sm text-destructive">
              Couldn&apos;t load more visits.
            </p>
          ) : null}
          {journey.next ? (
            <div className="flex justify-center border-t px-4 py-3">
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() =>
                  dispatch(
                    FetchShopperJourney({
                      storeCode,
                      shopper,
                      page: page + 1,
                      pageSize: JOURNEY_RANGE_PAGE_SIZE,
                      startedFrom: startOfDay(from),
                      startedTo: endOfDay(to),
                    }),
                  )
                }
              >
                {isLoading ? <Spinner data-icon="inline-start" /> : null}
                Load More
              </Button>
            </div>
          ) : null}
        </>
      ) : error ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          Couldn&apos;t load this shopper&apos;s journey.
        </p>
      ) : isSuccess ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {summary?.visits
            ? "No visits in this period."
            : "No tracked visits yet."}
        </p>
      ) : (
        <LoadingState label="Loading journey…" />
      )}

      <JourneyDaySheet
        point={points.find((point) => point.day === daySheet.day)}
        open={daySheet.open}
        type={daySheet.type}
        onTypeChange={(type) =>
          setDaySheet((current) => ({ ...current, type }))
        }
        onClose={() => setDaySheet((current) => ({ ...current, open: false }))}
      />
    </Panel>
  );
}

/** Most-viewed products, what they viewed next, and what they searched. */
export function ProductInterestPanel({ summary }: { summary: JourneySummary }) {
  const { products, flow, searches } = summary;
  if (!products.length && !flow.length && !searches.length) return null;

  return (
    <Panel title="Product Interest">
      {products.length ? (
        <ul className="divide-y">
          {products.map((item, index) => {
            const top = item.variants[0]?.variant;
            return (
              <li key={index} className="flex items-center gap-3 px-4 py-3">
                <ProductThumb image={item.product?.image} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {productName(item.product)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[
                      `${item.views} view${item.views === 1 ? "" : "s"}`,
                      `last ${activityTime(item.last_viewed_at)}`,
                      top ? `mostly ${top.name}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium tabular-nums">
                  {formatEngaged(item.engaged_ms)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {flow.length ? (
        <div className="border-t px-4 py-3">
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Viewed Next
          </h4>
          <ul className="flex flex-col gap-2">
            {flow.map((pair, index) => (
              <li key={index} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {productName(pair.from)} → {productName(pair.to)}
                </span>
                <TonePill tone={pair.same_category ? "info" : "misc"}>
                  {pair.same_category ? "Compared" : "Paired With"}
                </TonePill>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  ×{pair.times}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {searches.length ? (
        <div className="border-t px-4 py-3">
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Searches
          </h4>
          <ul className="flex flex-col gap-2">
            {searches.map((search) => (
              <li key={search.term} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{search.term}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  ×{search.times} · {activityTime(search.last_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}

/** value_label, else number + unit, else the free text. */
function insightValue(insight: JourneySummary["insights"][number]) {
  if (insight.value_label) return insight.value_label;
  if (insight.number !== null) {
    return `${insight.number.toLocaleString()} ${insight.unit}`.trim();
  }
  return insight.text;
}

/** "$10.00 – $50.00", or one price when both ends are the same. */
function priceRange(range: NonNullable<JourneySummary["price_range"]>) {
  const min = formatPrice(range.min, range.currency);
  const max = formatPrice(range.max, range.currency);
  return min === max ? min : `${min} – ${max}`;
}

/**
 * Who the shopper is, at a glance: why they didn't buy (pinned, linked to the
 * chat), their tastes, the proactive messages they clicked and what their
 * chats revealed.
 */
export function ShopperInsightsPanel({ summary }: { summary: JourneySummary }) {
  const {
    not_bought_reason: reason,
    // Defaults keep the page up against a backend without these lists yet.
    favourite_categories: categories = [],
    usual_size: size,
    price_range: prices,
    proactive_that_worked: proactive = [],
    insights,
  } = summary;
  const hasFacts = Boolean(categories.length || size || prices);
  if (!reason && !hasFacts && !proactive.length && !insights.length) {
    return null;
  }

  return (
    <Panel title="Shopper Insights">
      {reason ? (
        <Link
          href={`/threads/${reason.thread_id}`}
          className="flex items-center gap-3 border-b bg-amber-50/60 px-4 py-3 hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
        >
          {reason.product ? (
            <ProductThumb image={reason.product.image} />
          ) : null}
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">
              Why They Didn&apos;t Buy
            </span>
            <span className="block text-sm font-medium">
              {reason.value_label}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {[
                reason.product ? productName(reason.product) : null,
                activityTime(reason.at),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {hasFacts ? (
        <div className="flex flex-col gap-2.5 px-4 py-3">
          {categories.length ? (
            <Row label="Favourite Categories">
              {categories.map((category) => category.name).join(", ")}
            </Row>
          ) : null}
          {size ? (
            <Row label="Usual Size">
              {size.value}
              <span className="text-muted-foreground">
                {size.from === "orders" ? " from orders" : " from cart adds"}
              </span>
            </Row>
          ) : null}
          {prices ? <Row label="Price Range">{priceRange(prices)}</Row> : null}
        </div>
      ) : null}

      {proactive.length ? (
        <div className={cn("px-4 py-3", hasFacts && "border-t")}>
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Proactive Messages That Worked
          </h4>
          <ul className="flex flex-col gap-2">
            {proactive.map((message) => (
              <li
                key={message.suggestion}
                className="flex items-center gap-2 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">
                  {message.suggestion}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {message.clicks} click{message.clicks === 1 ? "" : "s"} ·{" "}
                  {activityTime(message.last_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {insights.length ? (
        <ul
          className={cn(
            "flex flex-wrap gap-1.5 px-4 py-3",
            (hasFacts || proactive.length > 0) && "border-t",
          )}
        >
          {insights.map((insight) => {
            const text = `${insight.label}: ${insightValue(insight)}`;
            return (
              <li key={insight.key} className="max-w-full">
                <Link
                  href={`/threads/${insight.thread_id}`}
                  title={text}
                  className="flex max-w-full rounded-md hover:underline"
                >
                  <TonePill tone="topic" className="max-w-full">
                    <span className="min-w-0 truncate">{text}</span>
                  </TonePill>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Panel>
  );
}

/** The IP, place, device and browser of the shopper's newest visit. */
export function VisitorDetailsPanel({ summary }: { summary: JourneySummary }) {
  const visit = summary.last_visit;
  if (!visit) return null;
  const location = [visit.city, countryName(visit.country)]
    .filter(Boolean)
    .join(", ");
  const device = [capitalizeText(visit.device_type), visit.os]
    .filter(Boolean)
    .join(" · ");
  const language = languageName(visit.language);

  return (
    <Panel
      title="Visitor Details"
      action={<span className="text-xs text-muted-foreground">Last Visit</span>}
    >
      <div className="flex flex-col gap-2.5 px-4 py-3">
        <Row label="IP Address">{visit.ip_address || "Not Recorded"}</Row>
        {location ? <Row label="Location">{location}</Row> : null}
        {device ? <Row label="Device">{device}</Row> : null}
        {visit.browser ? <Row label="Browser">{visit.browser}</Row> : null}
        {language ? <Row label="Language">{language}</Row> : null}
        {visit.currency ? <Row label="Currency">{visit.currency}</Row> : null}
      </div>
    </Panel>
  );
}
