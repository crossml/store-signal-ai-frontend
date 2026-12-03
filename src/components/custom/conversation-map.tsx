import { IconCheck } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import type {
  ThreadMessage,
  ThreadResolution,
} from "@/redux/api-slice/thread-slice";

type Marker = {
  minute: number;
  tone: string;
  label: string;
  shape?: "diamond" | "check";
  /** A resolved issue's marker: clicking it selects that issue. */
  resolutionId?: number;
};

type ConversationMapProps = {
  messages: ThreadMessage[];
  rate: number;
  startedAt?: string | null;
  endedAt?: string | null;
  cartCount: number;
  issueCount: number;
  /** Judged issues (SA-542); only resolved ones get a marker. */
  resolutions?: ThreadResolution[];
  onSelectResolution?: (id: number) => void;
};

export default function ConversationMap({
  messages,
  rate,
  startedAt,
  endedAt,
  cartCount,
  issueCount,
  resolutions = [],
  onSelectResolution,
}: ConversationMapProps) {
  const validDate = (value?: string | null) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const messageDates = messages
    .map((message) => validDate(message.created_at))
    .filter((date): date is Date => date !== null);
  // Some historical sessions contain a stale `ended_at` that predates the
  // messages. Build the range from every valid event instead of trusting that
  // one field, so a short chat cannot render as a long timeline.
  const rangeDates = [
    validDate(startedAt),
    validDate(endedAt),
    ...messageDates,
  ].filter((date): date is Date => date !== null);
  const first = rangeDates.length
    ? new Date(Math.min(...rangeDates.map((date) => date.getTime())))
    : null;
  const last = rangeDates.length
    ? new Date(Math.max(...rangeDates.map((date) => date.getTime())))
    : first;
  const minutes =
    first && last
      ? Math.max(1, Math.ceil((last.getTime() - first.getTime()) / 60000))
      : 1;
  const volume = Array.from(
    { length: minutes },
    (_, minute) =>
      messages.filter(
        (message) =>
          first &&
          Math.floor(
            (new Date(message.created_at).getTime() - first.getTime()) / 60000,
          ) === minute,
      ).length,
  );
  const max = Math.max(...volume, 1);
  const markers = messages.flatMap<Marker>((message) => {
    if (!first) return [];
    const minute = Math.floor(
      (new Date(message.created_at).getTime() - first.getTime()) / 60000,
    );
    if (minute < 0 || minute >= minutes) return [];
    if (
      message.json_content?.products?.length ||
      message.json_content?.related_products?.length
    ) {
      return [
        { minute, tone: "bg-primary ring-primary", label: "Products shown" },
      ];
    }
    if (
      message.json_content?.cart_action ||
      message.json_content?.cart_details ||
      (message.message_type === "ai_action" &&
        /(?:view(?:ed)?|show(?:ed)?)\s+(?:the )?cart/i.test(message.message))
    ) {
      // The reply text names the product ("Stain Remover added…"), so trust the
      // structured action; only `update` needs the text (quantity 0 = removed).
      const cartAction = message.json_content?.cart_action;
      const action = (
        cartAction && cartAction !== "update"
          ? cartAction
          : `${cartAction ?? ""} ${message.message}`
      ).toLowerCase();
      const isRemoval = action.includes("remove") || action.includes("clear");
      const isCartView =
        action.includes("view") ||
        action.includes("show cart") ||
        action.includes("cart viewed");
      const isCheckout = action.includes("checkout");
      return [
        {
          minute,
          tone: isRemoval
            ? "bg-amber-500 ring-amber-500"
            : isCartView
              ? "bg-sky-500 ring-sky-500"
              : isCheckout
                ? "bg-primary ring-primary"
                : "bg-emerald-500 ring-emerald-500",
          label: isRemoval
            ? "Removed from cart"
            : isCartView
              ? "Cart viewed"
              : isCheckout
                ? "Checkout started"
                : "Added to cart",
        },
      ];
    }
    return [];
  });
  // One marker per event type per minute; different events in the same minute
  // are spread across that minute's column below rather than dropped.
  const dedupedMarkers = markers.filter(
    (marker, index) =>
      markers.findIndex(
        (item) => item.minute === marker.minute && item.label === marker.label,
      ) === index,
  );
  // A green check at the reply that settled each resolved issue, labelled
  // with its number in the Resolutions card ("#2 Resolved") so several can
  // be told apart; issues in the same minute spread across that minute.
  const resolvedMarkers = resolutions.flatMap<Marker>((resolution, index) => {
    const at = validDate(resolution.resolved_at);
    if (resolution.status !== "resolved" || !at || !first) return [];
    const minute = Math.min(
      minutes - 1,
      Math.max(0, Math.floor((at.getTime() - first.getTime()) / 60000)),
    );
    return [
      {
        minute,
        tone: "bg-green-600 ring-green-600",
        label:
          resolution.resolved_by === "agent"
            ? `#${index + 1} Resolved by Agent`
            : `#${index + 1} Resolved`,
        shape: "check",
        resolutionId: resolution.id,
      },
    ];
  });
  // AI issues carry no timestamp, so the diamond sits on the AI reply it was
  // least sure about (the last reply when none has a score), on a free minute.
  const issueReply = messages
    .filter((message) => message.role === "assistant" && !message.agent_name)
    .reduce<
      ThreadMessage | undefined
    >((worst, message) => (!worst || (message.confidence ?? 1) <= (worst.confidence ?? 1) ? message : worst), undefined);
  const issueMarkers: Marker[] = [];
  if (issueCount > 0 && issueReply && first) {
    const taken = new Set([
      ...dedupedMarkers.map((marker) => marker.minute),
      ...resolvedMarkers.map((marker) => marker.minute),
      minutes - 1, // the "Closed" marker
    ]);
    let minute = Math.min(
      minutes - 1,
      Math.max(
        0,
        Math.floor(
          (new Date(issueReply.created_at).getTime() - first.getTime()) / 60000,
        ),
      ),
    );
    const step = minute >= minutes - 1 ? -1 : 1;
    while (taken.has(minute) && minute + step >= 0 && minute + step < minutes) {
      minute += step;
    }
    issueMarkers.push({
      minute,
      tone: "bg-red-600 ring-red-600",
      label: "AI issue",
      shape: "diamond",
    });
  }
  const visibleMarkers = [
    ...dedupedMarkers,
    ...resolvedMarkers,
    ...issueMarkers,
  ].map((marker, _, all) => {
    const sameMinute = all.filter((item) => item.minute === marker.minute);
    const slot = (sameMinute.indexOf(marker) + 1) / (sameMinute.length + 1);
    return { ...marker, position: ((marker.minute + slot) / minutes) * 100 };
  });
  const removedCount = markers.filter(
    (marker) => marker.label === "Removed from cart",
  ).length;
  const timeTicks = [0, 0.25, 0.5, 0.75, 1].map((position) => {
    const timestamp =
      first && last
        ? first.getTime() + (last.getTime() - first.getTime()) * position
        : null;
    return {
      position,
      label: timestamp
        ? new Date(timestamp).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          })
        : "—",
    };
  });

  return (
    <section className="hidden overflow-hidden rounded-xl border bg-background lg:block">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
        <h2 className="text-sm font-semibold">Conversation Map</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            <i className="mr-2 inline-block size-2 rounded-full bg-primary" />
            Products shown
          </span>
          <span>
            <i className="mr-2 inline-block size-2 rounded-full bg-emerald-500" />
            Added to cart
          </span>
          <span>
            <i className="mr-2 inline-block size-2 rounded-full bg-amber-500" />
            Removed from cart
          </span>
          <span>
            <i className="mr-2 inline-block size-2 rounded-full bg-sky-500" />
            Cart viewed
          </span>
          <span className="inline-flex items-center">
            <i className="mr-1.5 inline-flex size-3 items-center justify-center rounded-full bg-green-600 text-white">
              <IconCheck className="size-2" stroke={4} />
            </i>
            Resolved
          </span>
          <span>
            <i className="mr-2 inline-block size-2 rotate-45 rounded-[2px] bg-red-600" />
            AI issue
          </span>
        </div>
      </div>
      <div className="mx-5 mt-4 grid grid-cols-4 overflow-hidden rounded-lg border">
        {[
          ["Resolution Score", `${rate || "—"}%`, "text-primary"],
          ["Cart", `${cartCount} Items`, ""],
          ["Removed By AI", `${removedCount} Items`, ""],
          ["AI Issues", String(issueCount), "text-red-600"],
        ].map(([label, value, color]) => (
          <div key={label} className="border-r px-3 py-2.5 last:border-r-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={cn("text-lg font-bold leading-tight", color)}>
              {value}
            </p>
          </div>
        ))}
      </div>
      <div className="relative mx-5 mt-5 h-28 pb-1">
        {last ? (
          <div className="absolute top-0 bottom-1 right-2 z-10 w-px">
            <span className="absolute right-0 top-5 whitespace-nowrap text-[10px] font-medium text-foreground">
              Closed
            </span>
            <span className="absolute bottom-1 left-0 top-9 w-px bg-border" />
            <span className="absolute bottom-0.5 left-1/2 size-4 -translate-x-1/2 rounded-[5px] border-2 border-background bg-muted-foreground ring-1 ring-muted-foreground" />
          </div>
        ) : null}
        {visibleMarkers.map(({ position, ...marker }, index) => {
          const labelTop = [0, 22, 44][index % 3];
          // Centre the label over its marker; only at the very edges
          // pin it to one side so it isn't cut off.
          const labelClass =
            position > 94
              ? "right-0"
              : position < 6
                ? "left-0"
                : "left-1/2 -translate-x-1/2";

          return (
            <div
              key={`${marker.minute}-${marker.label}`}
              className="absolute top-0 bottom-1 z-10 w-px -translate-x-1/2"
              style={{ left: `${position}%` }}
            >
              <span
                className={cn(
                  "absolute whitespace-nowrap text-[10px] font-medium text-foreground",
                  labelClass,
                )}
                style={{ top: `${labelTop}px` }}
              >
                {marker.label}
              </span>
              <span
                className="absolute bottom-1 w-px bg-border"
                style={{ top: `${labelTop + 17}px` }}
              />
              {marker.resolutionId !== undefined && onSelectResolution ? (
                <button
                  type="button"
                  title={`${marker.label} — show in conversation`}
                  aria-label={`${marker.label}, show in conversation`}
                  onClick={() => onSelectResolution(marker.resolutionId!)}
                  className={cn(
                    "absolute bottom-0 left-1/2 flex size-5 -translate-x-1/2 items-center justify-center rounded-full border-2 border-background text-white ring-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 motion-reduce:transition-none",
                    marker.tone,
                  )}
                >
                  <IconCheck className="size-3" stroke={3} />
                </button>
              ) : (
                <span
                  title={marker.label}
                  aria-label={marker.label}
                  className={cn(
                    "absolute bottom-0.5 left-1/2 size-4 -translate-x-1/2 rounded-[5px] border-2 border-background ring-1",
                    marker.shape === "diamond" && "rotate-45 rounded-[2px]",
                    marker.tone,
                  )}
                />
              )}
            </div>
          );
        })}
        <div className="flex h-full items-end gap-1">
          {volume.map((count, index) => (
            <span
              key={index}
              className="min-w-0 flex-1 rounded-t-sm bg-primary/20"
              style={{ height: `${Math.max(5, (count / max) * 65)}%` }}
            />
          ))}
        </div>
        {timeTicks.map((tick) => (
          <span
            key={tick.position}
            className="absolute bottom-[-1.25rem] whitespace-nowrap text-xs text-muted-foreground"
            style={{
              left: `${tick.position * 100}%`,
              transform:
                tick.position === 0
                  ? "none"
                  : tick.position === 1
                    ? "translateX(-100%)"
                    : "translateX(-50%)",
            }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="h-14" />
    </section>
  );
}
