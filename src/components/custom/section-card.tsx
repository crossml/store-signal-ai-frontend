import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SectionCardProps = {
  title?: string;
  description?: string;
  className?: string;
  children: ReactNode;
};

/** Bordered Figma block with an optional heading and divider. */
export function SectionCard({
  title,
  description,
  className,
  children,
}: SectionCardProps) {
  return (
    <section
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-border bg-card p-5",
        className,
      )}
    >
      {(title || description) && (
        <header className="-mx-5 flex flex-col gap-1 border-b border-border px-5 pb-4">
          {title && <h3 className="text-sm font-semibold">{title}</h3>}
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </header>
      )}
      {children}
    </section>
  );
}
