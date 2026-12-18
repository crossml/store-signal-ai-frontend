"use client";

import Link from "next/link";
import { IconArrowRight, IconSparkles } from "@tabler/icons-react";

import {
  formatDate,
  formatMoney,
} from "@/components/custom/billing/billing-format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CreditStatus } from "@/redux/api-slice/ai-usage-slice";
import type { BillingOverview } from "@/redux/api-slice/billing-slice";

type AttentionLevel = BillingOverview["attention"]["level"];

/**
 * How each attention level looks: calm brand tint while all is well, then
 * light danger red that grows stronger step by step as the plan's end or
 * the last credits come near (the backend picks the level). Always light:
 * a tint and a border, never a dark solid block.
 */
const LEVEL_STYLES: Record<
  AttentionLevel,
  {
    surface: string;
    title: string;
    muted: string;
    accent: string;
    button: string;
  }
> = {
  0: {
    surface: "from-primary/[0.06] via-card to-card ring-foreground/10",
    title: "text-foreground",
    muted: "text-muted-foreground",
    accent: "text-primary",
    button: "",
  },
  1: {
    surface:
      "from-destructive/[0.08] via-destructive/[0.03] to-card ring-destructive/20",
    title: "text-foreground",
    muted: "text-muted-foreground",
    accent: "text-destructive",
    button: "border-destructive/30 text-destructive hover:text-destructive",
  },
  2: {
    surface:
      "from-destructive/[0.15] via-destructive/[0.07] to-destructive/[0.03] ring-destructive/35",
    title: "text-foreground",
    muted: "text-muted-foreground",
    accent: "text-destructive",
    button: "bg-destructive text-white hover:bg-destructive/90",
  },
  3: {
    surface:
      "from-destructive/[0.24] via-destructive/[0.13] to-destructive/[0.07] ring-destructive/55 shadow-sm shadow-destructive/15",
    title: "text-foreground",
    muted: "text-foreground/70",
    accent: "text-destructive",
    button: "bg-destructive text-white hover:bg-destructive/90",
  },
};

/** Credits left as a ring (a gauge only; the numbers are in the text). */
function CreditsRing({
  left,
  total,
  accent,
}: {
  left: number;
  total: number;
  accent: string;
}) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const share = total > 0 ? Math.min(1, Math.max(0, left / total)) : 1;
  return (
    <div
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center",
        accent,
      )}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth="4.5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
        />
      </svg>
      <IconSparkles className="size-4" aria-hidden />
    </div>
  );
}

/**
 * Quiet art on the banner's right, in the level's colour: a fading dot
 * grid, signal rings and a rising usage line. Decoration only; hidden on
 * small screens.
 */
function BannerArt({ accent }: { accent: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 420 80"
      preserveAspectRatio="xMaxYMid meet"
      className={cn(
        "pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[420px] md:block",
        accent,
      )}
    >
      <defs>
        <pattern
          id="plan-dots"
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1" fill="currentColor" fillOpacity="0.16" />
        </pattern>
        <linearGradient id="plan-fade" x1="0" x2="1">
          <stop offset="0.15" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" stopOpacity="1" />
        </linearGradient>
        <mask id="plan-mask">
          <rect width="420" height="80" fill="url(#plan-fade)" />
        </mask>
      </defs>
      <g mask="url(#plan-mask)">
        <rect width="420" height="80" fill="url(#plan-dots)" />
        <circle
          cx="380"
          cy="40"
          r="62"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeWidth="14"
        />
        <circle
          cx="380"
          cy="40"
          r="32"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeWidth="9"
        />
        <path
          d="M110 76 C 160 74, 186 52, 222 56 S 290 30, 420 10"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** "3 days", "1 day", "today". */
const inDays = (days: number) =>
  days === 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`;

/**
 * The plan at a glance on the dashboard: AI credits left, the plan and when
 * it renews or ends, and one way to Plans & Billing. Calm while all is well;
 * its colour grows stronger, level by level, as the plan's end or the last
 * AI credits come near, so the owner can't miss it. The backend decides the
 * level (billing.payments.plan_attention); this only shows it.
 */
export function PlanSummaryCard({
  credits,
  overview,
}: {
  credits: CreditStatus | null;
  overview: BillingOverview | null;
}) {
  if (!credits || !overview) return null;

  const autoRenew = overview.auto_renew;
  const scheduled = overview.scheduled_change;
  const attention = overview.attention ?? {
    level: 0,
    reason: "",
    days_left: null,
    credits_left_percent: null,
  };
  const style = LEVEL_STYLES[attention.level];
  const noPlan = !credits.plan;
  const onTrial = Boolean(credits.plan && credits.is_free);
  const renews = Boolean(autoRenew && !autoRenew.cancel_at_cycle_end);
  // In its grace days the renewal day has passed unpaid; the grace banner
  // above the page already says when the store pauses.
  const endsOn = overview.grace
    ? null
    : credits.is_trial
      ? credits.trial_ends_on
      : renews
        ? autoRenew?.next_charge_on
        : credits.end_date;
  const monthly = credits.monthly_credits ?? 0;
  const balance = Number(credits.balance);
  const days = attention.days_left;

  const title = noPlan
    ? "No Active Plan"
    : onTrial
      ? "Free Trial"
      : credits.plan?.name;
  const cycle =
    noPlan || onTrial
      ? null
      : credits.billing_cycle === "yearly"
        ? "Yearly"
        : "Monthly";

  // The lead says why it needs a look, in the level's colour; the facts
  // after it never repeat it (each thing is said once).
  const endDate = endsOn ? formatDate(endsOn) : null;
  const creditsText =
    monthly > 0
      ? `${formatMoney(balance, credits.currency)} of ${formatMoney(monthly, credits.currency)}`
      : formatMoney(balance, credits.currency);
  let lead: string | null = null;
  let facts: (string | null)[];
  if (noPlan) {
    lead = "Your chat widget is offline.";
    facts = ["Choose a plan to turn it back on."];
  } else if (attention.reason === "credits") {
    lead = `Only ${attention.credits_left_percent}% of balance left`;
    facts = [
      creditsText,
      endDate && `${renews ? "Renews" : "Ends"} ${endDate}`,
    ];
  } else if (days !== null && (onTrial || attention.reason === "expiry")) {
    lead = `${onTrial ? "Trial" : "Plan"} ends ${inDays(days)}${endDate ? `, ${endDate}` : ""}`;
    facts = [`${creditsText} balance left`];
  } else {
    facts = [
      `${creditsText} balance left`,
      endDate && `${renews ? "Renews" : "Ends"} ${endDate}`,
    ];
  }
  if (scheduled) {
    facts.push(
      `${scheduled.plan.name} from ${formatDate(scheduled.starts_on)}`,
    );
  }
  const factLine = facts.filter(Boolean).join(" · ");

  // Show only when: (a) balance is low, (b) plan is about to expire, (c) no plan.
  const lowBalance = attention.reason === "credits";
  const expiring =
    attention.reason === "expiry" || (onTrial && attention.level > 0);
  if (!noPlan && !lowBalance && !expiring) return null;
  // The one action, named for what fixes it.
  // A trial of a chosen plan (SA-608) can only be started now.
  const action = credits.is_trial
    ? "Activate Now"
    : noPlan || onTrial
      ? "Choose A Plan"
      : attention.reason === "credits"
        ? "Add Balance"
        : attention.reason === "expiry"
          ? "Renew Plan"
          : "Manage Plan";
  // Level 1 is always the red outline (its red text needs a light button);
  // a calm trial or no plan gets the solid brand button.
  const variant =
    attention.level >= 2 || (attention.level === 0 && (noPlan || onTrial))
      ? "default"
      : "outline";

  return (
    <section
      aria-label="Your plan"
      className={cn(
        "relative overflow-hidden rounded-2xl bg-gradient-to-r ring-1 transition-colors duration-300",
        style.surface,
      )}
    >
      <BannerArt accent={style.accent} />
      <div className="relative flex items-center gap-3.5 px-4 py-3 sm:px-5">
        {!noPlan && (
          <CreditsRing left={balance} total={monthly} accent={style.accent} />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2
            className={cn(
              "flex items-center gap-2 text-[17px] leading-6 font-semibold tracking-[-0.01em]",
              style.title,
            )}
          >
            {/* At the last level, a gentle pulse (still for reduced motion). */}
            {attention.level === 3 && (
              <span className={cn("relative flex size-2", style.accent)}>
                <span className="absolute inline-flex size-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-current" />
              </span>
            )}
            {title}
            {cycle && (
              <span
                className={cn(
                  "text-[13px] font-normal tracking-normal",
                  style.muted,
                )}
              >
                {cycle}
              </span>
            )}
          </h2>
          <p
            className={cn(
              "truncate text-[13px] leading-5 tabular-nums",
              style.muted,
            )}
          >
            {lead && (
              <span
                className={cn(
                  attention.level === 3 ? "font-semibold" : "font-medium",
                  attention.level > 0 ? style.accent : "text-foreground",
                )}
              >
                {lead}
              </span>
            )}
            {lead && factLine && (noPlan ? " " : " · ")}
            {factLine}
          </p>
        </div>

        <Button
          asChild
          size="sm"
          variant={variant}
          className={cn(
            "shrink-0",
            variant === "outline" && "bg-background/80 backdrop-blur-sm",
            style.button,
          )}
        >
          <Link href="/settings/billing">
            {action}
            <IconArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
