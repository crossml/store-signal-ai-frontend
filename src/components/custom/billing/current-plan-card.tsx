"use client";

import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBolt,
  IconCalendar,
  IconCalendarEvent,
  IconCircleCheckFilled,
  IconCrown,
  IconRefresh,
  IconUsers,
} from "@tabler/icons-react";

import {
  formatCredits,
  formatDate,
  formatMoney,
} from "@/components/custom/billing/billing-format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES, type BadgeTone } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import type { CreditStatus } from "@/redux/api-slice/ai-usage-slice";
import type { BillingOverview } from "@/redux/api-slice/billing-slice";

/** A coloured note inside the card (scheduled change, failing payment…). */
function Notice({
  tone,
  icon: Icon,
  children,
}: {
  tone: BadgeTone;
  icon: typeof IconCalendarEvent;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        BADGE_TONE_STYLES[tone],
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        {children}
      </div>
    </div>
  );
}

/** One icon + label / value cell in the plan facts row. */
function Fact({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof IconCalendar;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-4 shrink-0" />
        <Typography variant="caption" as="dt">
          {label}
        </Typography>
      </div>
      <dd className="font-medium tabular-nums">{value}</dd>
      {note && (
        <Typography variant="caption" as="dd">
          {note}
        </Typography>
      )}
    </div>
  );
}

/**
 * The store's plan as it stands: name, price, renewal, what changes next,
 * and the actions on it. Built from the credit status and the billing
 * overview; it decides nothing itself.
 */
export function CurrentPlanCard({
  credits,
  overview,
  busy,
  teamUsed,
  teamLimit,
  onChangePlan,
  onTurnOff,
  onCancelChange,
}: {
  credits: CreditStatus | null;
  overview: BillingOverview | null;
  busy: boolean;
  /** Current team members (staff count), for the Team Members fact. */
  teamUsed?: number;
  /** The plan's helpdesk-user limit; null/undefined means unlimited. */
  teamLimit?: number | null;
  onChangePlan: () => void;
  onTurnOff: () => void;
  onCancelChange: () => void;
}) {
  if (!credits || !overview) {
    return <Skeleton className="h-64 rounded-xl desktop:col-span-2" />;
  }

  const autoRenew = overview.auto_renew;
  const yearly = overview.yearly_plan;
  const scheduled = overview.scheduled_change;
  const onPaidPlan = Boolean(credits.plan && !credits.is_free);
  // A renewal Razorpay is retrying or gave up on (it restarts once the card
  // works), or a Shopify plan on hold because the Shopify bill is unpaid.
  const failing =
    autoRenew?.status === "pending" || autoRenew?.status === "halted";
  const onShopify = overview.provider === "shopify";

  // Badges: billing cycle, then where the renewal stands.
  const cycleText = yearly
    ? "Yearly"
    : autoRenew
      ? "Monthly"
      : credits.is_free
        ? "Free"
        : credits.billing_cycle === "yearly"
          ? "Yearly"
          : "Monthly";
  const status: { label: string; tone: BadgeTone } | null = failing
    ? { label: "Payment failing", tone: "danger" }
    : autoRenew && !autoRenew.cancel_at_cycle_end
      ? { label: "Auto-renew on", tone: "success" }
      : autoRenew
        ? { label: "Auto-renew off", tone: "neutral" }
        : yearly
          ? { label: "Paid for the year", tone: "info" }
          : null;

  const price = autoRenew
    ? `${formatMoney(autoRenew.amount, autoRenew.currency)} / ${
        autoRenew.billing_cycle === "yearly" ? "year" : "month"
      }`
    : yearly
      ? `${formatMoney(yearly.amount, yearly.currency)} / year`
      : credits.is_free
        ? "Free"
        : null;

  // The four facts shown in the row below, each with an icon.
  const startDate = credits.start_date ? formatDate(credits.start_date) : "—";
  const nextRenewal =
    autoRenew && !autoRenew.cancel_at_cycle_end && autoRenew.next_charge_on
      ? formatDate(autoRenew.next_charge_on)
      : yearly
        ? formatDate(yearly.ends_on)
        : "Not renewing";
  const endDate = credits.end_date
    ? formatDate(credits.end_date)
    : overview.paid_until
      ? formatDate(overview.paid_until)
      : "—";
  const teamValue =
    teamLimit === null || teamLimit === undefined
      ? `${teamUsed ?? 0} / ∞`
      : `${teamUsed ?? 0} / ${teamLimit}`;

  return (
    <Card className="desktop:col-span-2">
      <CardContent className="flex flex-col gap-4 py-5">
        {/* Plan name, badges and price */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <IconCrown className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <Typography variant="caption" as="p">
                Current plan
              </Typography>
              <div className="flex flex-wrap items-center gap-2">
                <Typography variant="h4" as="h3">
                  {credits.plan?.name ?? "No plan"}
                </Typography>
                <Badge className={BADGE_TONE_STYLES.neutral}>{cycleText}</Badge>
                {status && (
                  <Badge
                    className={cn("gap-1", BADGE_TONE_STYLES[status.tone])}
                  >
                    {status.tone === "success" && (
                      <IconCircleCheckFilled className="size-3.5" />
                    )}
                    {status.label}
                  </Badge>
                )}
              </div>
              {price && (
                <Typography variant="muted" className="tabular-nums">
                  {price}
                </Typography>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!overview.payments_enabled}
              onClick={onChangePlan}
              data-tour="billing-change-plan"
            >
              {onPaidPlan ? "Change plan" : "Choose a plan"}
            </Button>
          </div>
        </div>

        {/* Key facts */}
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 sm:grid-cols-4">
          <Fact icon={IconCalendar} label="Start date" value={startDate} />
          <Fact icon={IconRefresh} label="Next renewal" value={nextRenewal} />
          <Fact icon={IconCalendarEvent} label="End date" value={endDate} />
          <Fact icon={IconUsers} label="Team members" value={teamValue} />
        </dl>

        {/* What needs attention, or what comes next */}
        {!overview.payments_enabled && (
          <Notice tone="warning" icon={IconAlertTriangle}>
            {onShopify
              ? "Our Shopify app isn't installed on your store. Install it again to change your plan or buy credits."
              : "Online payments are not set up yet. Contact support to change your plan."}
          </Notice>
        )}
        {failing && (
          <Notice tone="danger" icon={IconAlertTriangle}>
            {onShopify
              ? "Shopify has paused this plan because your Shopify bill is unpaid. It restarts once the bill is paid; until then the AI stops when your plan month ends."
              : "Razorpay couldn't take this month's payment and is trying again. If it keeps failing, the AI stops when your plan month ends."}
          </Notice>
        )}
        {scheduled && (
          <Notice tone="info" icon={IconCalendarEvent}>
            <span>
              <span className="font-semibold">{scheduled.plan.name}</span> (
              {scheduled.billing_cycle}) starts on{" "}
              <span className="font-semibold">
                {formatDate(scheduled.starts_on)}
              </span>
              . Until then you keep {credits.plan?.name}.
            </span>
            {scheduled.can_cancel ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-inherit underline"
                disabled={busy}
                onClick={onCancelChange}
              >
                Cancel this change
              </Button>
            ) : (
              <span className="text-xs opacity-80">
                Already paid, so it can&apos;t be cancelled online.
              </span>
            )}
          </Notice>
        )}
        {!onPaidPlan && (
          <Typography variant="muted">
            You&apos;re on the free plan. Pick a plan below to get AI credits
            every month.
          </Typography>
        )}

        {autoRenew && !autoRenew.cancel_at_cycle_end && (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive"
              disabled={busy}
              onClick={onTurnOff}
            >
              Cancel plan
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** A small circular progress ring with the percentage in the middle. */
function UsageRing({ percent }: { percent: number }) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  return (
    <svg
      width="52"
      height="52"
      viewBox="0 0 52 52"
      className="shrink-0"
      role="img"
      aria-label={`${percent}% of monthly credits left`}
    >
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        strokeWidth="5"
        className="stroke-primary/15"
      />
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        className="stroke-primary"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 26 26)"
      />
      <text
        x="26"
        y="27"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground text-[11px] font-semibold"
      >
        {percent}%
      </text>
    </svg>
  );
}

/** Credits left, a usage ring and bar, and where to buy more. */
export function CreditsCard({
  credits,
  canBuy,
  onBuyCredits,
}: {
  credits: CreditStatus | null;
  canBuy: boolean;
  onBuyCredits: () => void;
}) {
  if (!credits) return <Skeleton className="h-64 rounded-xl" />;
  const monthly = credits.monthly_credits ?? 0;
  // Share of this month's allocation still available (capped for carry-over).
  const percent =
    monthly > 0
      ? Math.min(100, Math.round((credits.balance / monthly) * 100))
      : credits.balance > 0
        ? 100
        : 0;
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-3 py-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <IconBolt className="size-4.5" />
            </div>
            <Typography variant="small" as="h3">
              AI credits
            </Typography>
          </div>
          {monthly > 0 && <UsageRing percent={percent} />}
        </div>

        <div>
          <div className="flex items-baseline gap-2">
            <Typography variant="h2" as="p" className="tabular-nums">
              {formatCredits(credits.balance)}
            </Typography>
            {monthly > 0 && (
              <span className="text-sm text-muted-foreground">
                / {monthly.toLocaleString()} credits
              </span>
            )}
          </div>
          {monthly > 0 && (
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-primary/15">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
          {!credits.has_quota && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
              <span
                className="size-2 shrink-0 rounded-full bg-destructive"
                aria-hidden
              />
              {credits.balance > 0
                ? "No active plan — the AI has stopped replying. Choose a plan to restart it."
                : "Out of credits — the AI has stopped replying."}
            </p>
          )}
        </div>

        {monthly > 0 ? (
          <Typography variant="caption" as="p">
            {formatCredits(credits.balance)} of {monthly.toLocaleString()}{" "}
            monthly credits left. Paid credits carry forward.
          </Typography>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={!canBuy}
            onClick={onBuyCredits}
            data-tour="billing-buy-credits"
          >
            Buy credits
          </Button>
          <Button variant="link" size="sm" asChild>
            <Link href="/settings/ai-usage">
              See usage <IconArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
