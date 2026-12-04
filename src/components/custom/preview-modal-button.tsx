"use client";

import { useState } from "react";
import { IconEye } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * A "Preview" button that opens the live preview in a modal, for screens too
 * narrow to dock it beside the form (below `desktop`).
 *
 * The preview is passed as children, so the modal shows exactly what the
 * docked pane shows and keeps updating from the same unsaved form values.
 * Children mount only while the modal is open.
 */
export function PreviewModalButton({
  title = "Preview",
  floating = true,
  className,
  children,
}: {
  title?: string;
  /**
   * Floats over the page's bottom-right corner. Turn it off to place the
   * button yourself, e.g. in a save bar beside Save changes, where it is a
   * light purple tint so Save's solid purple stays the main action.
   */
  floating?: boolean;
  /** For the button, e.g. to lift a floating one above a pinned save bar. */
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="desktop:hidden">
      <Button
        type="button"
        size="lg"
        variant={floating ? "default" : "ghost"}
        className={cn(
          floating
            ? "fixed right-6 bottom-6 z-30 rounded-full shadow-lg"
            : "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/20 dark:hover:bg-primary/25",
          className,
        )}
        onClick={() => setOpen(true)}
      >
        <IconEye data-icon="inline-start" />
        Preview
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] gap-0 overflow-y-auto p-3 sm:max-w-md">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Updates as you edit. Nothing is saved until you save your changes.
          </DialogDescription>
          {children}
        </DialogContent>
      </Dialog>
    </div>
  );
}
