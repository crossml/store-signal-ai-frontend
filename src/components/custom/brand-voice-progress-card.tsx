"use client";

import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { IconCircleCheck, IconCircleDashed } from "@tabler/icons-react";

import { Card, CardContent } from "@/components/ui/card";
import { Typography, typographyVariants } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";

export type BrandVoiceStep = {
  key: string;
  /** Shown on the step's chip — the heading of the field it stands for. */
  label: string;
  done: boolean;
};

/** How long the bar and the percentage take to reach a new value. */
const FILL_DURATION_S = 0.7;

const chipClassName =
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-300 ease-out";

/**
 * How far a brand-voice screen is filled in: a count of the steps that are
 * done, a bar, and a chip per step — green check when done, amber when not.
 *
 * The bar and the percentage are driven by one motion value, so they move
 * together and never jump: on mount they fill up from zero, and when a step
 * flips they ease out from wherever they are to the new share. Only the
 * motion value changes per frame — nothing here re-renders while it runs.
 */
export function BrandVoiceProgressCard({
  subject,
  steps,
}: {
  /** Leads the heading, e.g. "Your persona" → "Your persona is 3 of 5 steps ready". */
  subject: string;
  steps: BrandVoiceStep[];
}) {
  const total = steps.length;
  const done = steps.filter((step) => step.done).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const complete = total > 0 && done === total;

  // Easing towards a value is exactly the motion "reduce motion" asks us to
  // drop, so that setting lands on the new value at once.
  const reduceMotion = useReducedMotion();
  const shown = useMotionValue(0);
  const barOffset = useTransform(shown, (value) => `${value - 100}%`);
  const shownLabel = useTransform(shown, (value) => `${Math.round(value)}%`);

  useEffect(() => {
    // Starts from the current value, so a step flipping mid-fill redirects
    // the bar instead of restarting it.
    const controls = animate(
      shown,
      percent,
      reduceMotion
        ? { duration: 0 }
        : { duration: FILL_DURATION_S, ease: "easeOut" },
    );
    return () => controls.stop();
  }, [shown, percent, reduceMotion]);

  const stepsReady = `${done} of ${total} steps ready`;

  return (
    <Card>
      <CardContent className="gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <Typography
              variant="small"
              as="p"
              aria-live="polite"
              className="leading-snug font-semibold"
            >
              {complete ? `${subject} is ready` : `${subject} is ${stepsReady}`}
            </Typography>
            <Typography variant="caption" as="p">
              {complete
                ? "Every step is done, so shoppers see your brand, not a generic bot."
                : "Finish the remaining steps so shoppers see your brand, not a generic bot."}
            </Typography>
          </div>
          {/* The progressbar below carries the value for screen readers;
              this copy counts through every number on the way there. */}
          <motion.span
            aria-hidden
            className={cn(
              typographyVariants({ variant: "h4" }),
              "shrink-0 tabular-nums",
            )}
          >
            {shownLabel}
          </motion.span>
        </div>

        <div
          role="progressbar"
          aria-label={`${subject} setup`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={stepsReady}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          {/* Slid in from the left rather than scaled, so the rounded end
              keeps its shape at every width. */}
          <motion.div
            className="size-full rounded-full bg-primary"
            style={{ x: barOffset }}
          />
        </div>

        <ul className="flex flex-wrap gap-2">
          {steps.map((step) => (
            <li
              key={step.key}
              className={cn(
                chipClassName,
                step.done
                  ? "border-border bg-background text-foreground"
                  : BADGE_TONE_STYLES.warning,
              )}
            >
              {step.done ? (
                <IconCircleCheck
                  aria-hidden
                  className="size-3.5 text-emerald-600 dark:text-emerald-400"
                />
              ) : (
                <IconCircleDashed aria-hidden className="size-3.5" />
              )}
              <span className="sr-only">{step.done ? "Done:" : "To do:"}</span>
              {step.label}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
