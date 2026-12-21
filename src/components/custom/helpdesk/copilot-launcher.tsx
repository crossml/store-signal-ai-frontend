"use client";

import { useEffect, useState } from "react";
import { IconCrown, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { TicketCopilotPanel } from "@/components/custom/ticket-copilot-panel";
import { useCan } from "@/hooks/use-can";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePlanFeature } from "@/hooks/use-plan-feature";
import { cn } from "@/lib/utils";
import Image from "next/image";
<Image src="/copilot-logo.svg" alt="" width={20} height={20} />;
export function CopilotLauncher({
  storeCode,
  ticketId,
  refreshKey,
  onInsertDraft,
  className,
}: {
  storeCode: string;
  ticketId: number;
  refreshKey: string;
  onInsertDraft: (text: string) => void;
  className?: string;
}) {
  const canUseCopilot = useCan("copilot");
  // Without the plan the icon shows a crown and the panel an upgrade card,
  // as the old tab did.
  const planIncluded = usePlanFeature("ai_copilot");
  const isPhone = useIsMobile();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!canUseCopilot) return null;

  return open ? (
    <section
      aria-label="Copilot"
      className={cn(
        "fixed inset-x-3 bottom-20 z-40 flex h-[min(640px,calc(100dvh-6rem))] flex-col overflow-hidden rounded-2xl border bg-background shadow-xl md:inset-x-auto md:right-6 md:bottom-6 md:w-[400px]",
        className,
      )}
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Image src="/copilot-logo.svg" alt="" width={20} height={20} />
          Copilot
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close Copilot"
          onClick={() => setOpen(false)}
        >
          <IconX className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        <TicketCopilotPanel
          key={ticketId}
          storeCode={storeCode}
          ticketId={ticketId}
          refreshKey={refreshKey}
          onInsertDraft={(text) => {
            onInsertDraft(text);
            // On a phone the panel covers the composer.
            if (isPhone) setOpen(false);
          }}
        />
      </div>
    </section>
  ) : (
    <Button
      type="button"
      variant="outline"
      aria-label="Open Copilot"
      onClick={() => setOpen(true)}
      className={cn(
        "fixed right-4 bottom-20 z-40 size-14 shrink-0 rounded-full border-2 border-primary/40 bg-background p-0 shadow-lg hover:bg-primary/5",
        "md:right-6 md:bottom-56",
        "xl:bottom-6",
        className,
      )}
    >
      {planIncluded ? (
        <Image
          src="/copilot-logo.svg"
          alt=""
          width={28}
          height={28}
          className="size-7 shrink-0"
        />
      ) : (
        <IconCrown
          className="size-6 text-primary"
          aria-label="Needs a plan upgrade"
        />
      )}
    </Button>
  );
}
