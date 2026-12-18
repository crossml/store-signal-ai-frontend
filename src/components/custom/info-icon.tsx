"use client";

import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconInfoCircle } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

export const InfoIcon = ({
  text,
  className,
}: {
  /** Plain string, or richer content (a short list) when prose won't scan. */
  text: React.ReactNode;
  /** Overrides the muted default — e.g. `text-inherit` inside a tinted strip. */
  className?: string;
}) => {
  // Radix tooltips ignore taps, so touch devices toggle it manually.
  const [open, setOpen] = React.useState(false);
  const pointerType = React.useRef("mouse");

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <IconInfoCircle
          onPointerDown={(e) => {
            pointerType.current = e.pointerType;
            // Stop Radix closing the tooltip before the tap toggle runs.
            if (e.pointerType !== "mouse") e.preventDefault();
          }}
          onClick={() => {
            if (pointerType.current !== "mouse") setOpen((o) => !o);
          }}
          className={cn(
            "h-4 w-4 cursor-pointer text-muted-foreground",
            className,
          )}
        />
      </TooltipTrigger>
      <TooltipContent>
        {typeof text === "string" ? <p>{text}</p> : text}
      </TooltipContent>
    </Tooltip>
  );
};
