import { IconCircleCheckFilled } from "@tabler/icons-react";

import { InfoIcon } from "@/components/custom/info-icon";
import { ThreadCard } from "@/components/custom/thread-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ThreadResolution } from "@/redux/api-slice/thread-slice";

/** "10:42 AM", or "" when there is no time. */
function formatTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
}

/**
 * Each customer issue resolved in the chat (the API leaves out the ones that
 * weren't), numbered in chat order, with the workflow that answered it.
 * Clicking one makes its question and the reply that settled it glow in the
 * transcript (and shows why).
 */
export function ThreadResolutionsCard({
  resolutions,
  loading,
  failed,
  isOpen,
  selectedId,
  onSelect,
}: {
  resolutions: ThreadResolution[];
  loading: boolean;
  failed: boolean;
  /** The chat is still going: issues are judged only when it closes. */
  isOpen: boolean;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <ThreadCard
      title={
        <span className="flex items-center gap-1.5">
          Resolutions
          <InfoIcon text="Each customer issue resolved in this chat, judged by AI when the chat closed. Click one to see its question and answer in the conversation." />
        </span>
      }
    >
      {loading ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : failed ? (
        <p className="p-5 text-sm text-muted-foreground">
          Couldn&apos;t load the resolutions. Refresh to try again.
        </p>
      ) : !resolutions.length ? (
        <p className="p-5 text-sm text-muted-foreground">
          {isOpen
            ? "Each customer issue is judged when the chat closes."
            : "No customer issues were resolved in this chat."}
        </p>
      ) : (
        <ol className="divide-y">
          {resolutions.map((resolution, index) => {
            const selected = resolution.id === selectedId;
            const byAgent = resolution.resolved_by === "agent";
            const time = formatTime(resolution.resolved_at);
            return (
              <li key={resolution.id}>
                <button
                  type="button"
                  aria-expanded={selected}
                  onClick={() => onSelect(resolution.id)}
                  className={cn(
                    "flex w-full flex-col gap-1.5 px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    selected &&
                      "bg-emerald-50/70 hover:bg-emerald-50 dark:bg-emerald-950/30",
                  )}
                >
                  {/* pl-9 lines every row up with the question, right of
                      the number. */}
                  <span className="flex flex-wrap items-center gap-1.5 pl-9">
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-px text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                      <IconCircleCheckFilled className="size-3.5" />
                      Resolved
                    </span>
                    {resolution.workflow_name ? (
                      <span className="rounded-md border px-2 py-px text-xs font-medium text-muted-foreground">
                        {resolution.workflow_name}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-start gap-3">
                    <span className="-mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="line-clamp-2 text-sm font-medium">
                      {resolution.query}
                    </span>
                  </span>
                  <span className="pl-9 text-xs text-muted-foreground">
                    {byAgent
                      ? `By agent ${resolution.resolved_by_name || ""}`.trim()
                      : "By AI Agent"}
                    {time ? ` · ${time}` : ""}
                  </span>
                  {/* Why: shown for the selected issue. */}
                  {resolution.reason && selected ? (
                    <span className="pl-9 text-xs leading-5 text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        Why:{" "}
                      </span>
                      {resolution.reason}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </ThreadCard>
  );
}
