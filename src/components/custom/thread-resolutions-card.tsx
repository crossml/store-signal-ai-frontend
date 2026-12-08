import { IconCircleCheckFilled, IconCircleXFilled } from "@tabler/icons-react";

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
 * Each customer issue the AI found when the chat closed, and whether it was
 * resolved — numbered in chat order. Clicking one makes its question and
 * the reply that settled it glow in the transcript (and shows why).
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
  const resolvedCount = resolutions.filter(
    (resolution) => resolution.status === "resolved",
  ).length;

  return (
    <ThreadCard
      title={
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            Resolutions
            <InfoIcon text="Each customer issue in this chat and whether it was resolved, judged by AI when the chat closed. Click one to see its question and answer in the conversation." />
          </span>
          {resolutions.length ? (
            <span className="text-sm font-normal text-muted-foreground">
              {resolvedCount} of {resolutions.length} Resolved
            </span>
          ) : null}
        </div>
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
            : "No customer issues were found in this chat."}
        </p>
      ) : (
        <ol className="divide-y">
          {resolutions.map((resolution, index) => {
            const resolved = resolution.status === "resolved";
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
                      (resolved
                        ? "bg-emerald-50/70 hover:bg-emerald-50 dark:bg-emerald-950/30"
                        : "bg-amber-50/70 hover:bg-amber-50 dark:bg-amber-950/30"),
                  )}
                >
                  {/* pl-9 lines every row up with the question, right of
                      the number. */}
                  <span className="pl-9">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-px text-xs font-semibold",
                        resolved
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
                      )}
                    >
                      {resolved ? (
                        <IconCircleCheckFilled className="size-3.5" />
                      ) : (
                        <IconCircleXFilled className="size-3.5" />
                      )}
                      {resolved ? "Resolved" : "Not Resolved"}
                    </span>
                  </span>
                  <span className="flex items-start gap-3">
                    <span
                      className={cn(
                        "-mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
                        resolved ? "bg-emerald-600" : "bg-amber-500",
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="line-clamp-2 text-sm font-medium">
                      {resolution.query}
                    </span>
                  </span>
                  {resolved ? (
                    <span className="pl-9 text-xs text-muted-foreground">
                      {byAgent
                        ? `By agent ${resolution.resolved_by_name || ""}`.trim()
                        : "By AI"}
                      {time ? ` · ${time}` : ""}
                    </span>
                  ) : null}
                  {/* Why: shown for the selected issue, and always when
                      it wasn't resolved — that is the part worth reading. */}
                  {resolution.reason && (selected || !resolved) ? (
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
