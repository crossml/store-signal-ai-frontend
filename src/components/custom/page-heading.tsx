import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

/**
 * The title and one-line description at the top of a page.
 *
 * The single source for that block — every screen renders it through this,
 * so the heading level, spacing and muted description can't drift apart
 * between pages. `action` holds anything that belongs on the same line as
 * the title, such as a filter or a primary button; it drops below the text
 * on narrow screens instead of squeezing it.
 *
 * Copy follows the Portal style (SA-650):
 * - Title: Title Case, every word capitalized; short; the same words as the
 *   sidebar entry and the browser tab. No abbreviations (KB, DM), IDs or
 *   internal names.
 * - Description: one sentence in sentence case, ending in a full stop,
 *   speaking to the user ("you", "your AI assistant") and saying what they
 *   can do here. At most one more sentence, for a rule they need to know.
 *   "StoreSignal" is one word; spelling is US English.
 */
export function PageHeading({
  title,
  description,
  action,
  className,
  descriptionClassName,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Extra classes for the description, e.g. to hide it on small screens. */
  descriptionClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <Typography variant="h4" as="h2">
          {title}
        </Typography>
        {description && (
          <Typography variant="muted" className={descriptionClassName}>
            {description}
          </Typography>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
