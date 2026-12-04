import { ThreadCard } from "@/components/custom/thread-card";
import type { ThreadAICost } from "@/redux/api-slice/thread-slice";

/** "$0.006229": AI costs are fractions of a cent, so six decimals. */
function formatUsd(value: string | undefined) {
  return `$${Number(value ?? 0).toFixed(6)}`;
}

/**
 * What the AI spent on this chat, in USD: every AI reply, plus the close
 * analysis (resolutions + tags) and any insights. For our own team only:
 * the card is in the page but hidden with CSS (display: none); show it from
 * the browser's dev tools (#thread-ai-cost).
 */
export function ThreadAICostCard({
  cost,
  loading,
  failed,
}: {
  cost: ThreadAICost | null;
  loading: boolean;
  failed: boolean;
}) {
  return (
    <div id="thread-ai-cost" className="hidden">
      <ThreadCard title="AI Cost">
        {loading ? (
          <p className="p-5 text-sm text-muted-foreground">Loading…</p>
        ) : failed || !cost ? (
          <p className="p-5 text-sm text-muted-foreground">
            Couldn&apos;t load the AI cost.
          </p>
        ) : !cost.lines.length ? (
          <p className="p-5 text-sm text-muted-foreground">
            No AI was used in this chat.
          </p>
        ) : (
          <ul className="divide-y">
            {cost.lines.map((line) => (
              <li
                key={line.feature}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
              >
                <span>
                  {line.label}
                  <span className="text-muted-foreground"> × {line.calls}</span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatUsd(line.cost)}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 px-5 py-3 text-sm font-semibold">
              <span>
                Total
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {cost.calls} AI calls
                </span>
              </span>
              <span className="tabular-nums">{formatUsd(cost.total_cost)}</span>
            </li>
          </ul>
        )}
      </ThreadCard>
    </div>
  );
}
