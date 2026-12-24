"use client";

import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCalendar,
  IconCalendarEvent,
  IconCircleCheckFilled,
  IconCrown,
  IconRefresh,
  IconSparkles,
} from "@tabler/icons-react";

import {
  formatDate,
  formatMoney,
} from "@/components/custom/billing/billing-format";
import { InfoIcon } from "@/components/custom/info-icon";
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
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
        {children}
      </div>
    </div>
  );
}

/** One icon + label / value: a row on phones, a column cell from `sm` up. */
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
    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-start sm:justify-start sm:gap-0.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-4 shrink-0" />
        <Typography variant="caption" as="dt" className="whitespace-nowrap">
          {label}
        </Typography>
      </div>
      <dd className="font-medium whitespace-nowrap tabular-nums">{value}</dd>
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
  deactivated,
  onTurnOff,
  canKeep,
  onKeepPlan,
  onActivate,
  onKeepTrial,
}: {
  credits: CreditStatus | null;
  overview: BillingOverview | null;
  busy: boolean;
  /** The store is deactivated: its own banner says why the chat is off. */
  deactivated: boolean;
  onTurnOff: () => void;
  /** The plan in force can be bought again to go on (backend: "renew"). */
  canKeep: boolean;
  /** Keep the current plan (instead of a scheduled change, or after it stops renewing). */
  onKeepPlan: () => void;
  /** Start the trial's plan today (only given during the free trial). */
  onActivate?: () => void;
  /** Keep the trial's plan from the trial's end, after it was cancelled. */
  onKeepTrial?: () => void;
}) {
  if (!credits || !overview) {
    return <Skeleton className="h-44 rounded-xl desktop:col-span-2" />;
  }

  const autoRenew = overview.auto_renew;
  const yearly = overview.yearly_plan;
  const scheduled = overview.scheduled_change;
  const grace = overview.grace;
  // A renewal Razorpay is retrying or gave up on (it restarts once the card
  // works), or a Shopify plan on hold because the Shopify bill is unpaid.
  const failing =
    autoRenew?.status === "pending" || autoRenew?.status === "halted";
  const onShopify = overview.provider === "shopify";
  const trial = credits.is_trial;
  // The trial goes on into the paid plan unless the owner cancelled it.
  const trialRenews = Boolean(autoRenew && !autoRenew.cancel_at_cycle_end);
  // Badge: where the renewal stands.
  const status: { label: string; tone: BadgeTone } | null = failing
    ? { label: "Payment Failing", tone: "danger" }
    : trial
      ? null
      : autoRenew && !autoRenew.cancel_at_cycle_end
        ? { label: "Auto-Renew On", tone: "success" }
        : autoRenew
          ? { label: "Auto-Renew Off", tone: "neutral" }
          : yearly
            ? { label: "Paid For The Year", tone: "info" }
            : null;

  const planPrice = autoRenew
    ? `${formatMoney(autoRenew.amount, autoRenew.currency)} / ${
        autoRenew.billing_cycle === "yearly" ? "year" : "month"
      }`
    : yearly
      ? `${formatMoney(yearly.amount, yearly.currency)} / year`
      : credits.is_free
        ? "Free"
        : null;
  // In the trial the title says "Free Trial"; the plan and its price come
  // after it, in the notice below.
  const price = trial ? null : planPrice;
  const planLabel =
    trial && autoRenew
      ? `${credits.plan?.name} (${planPrice})`
      : credits.plan?.name;

  // The three facts shown in the row below, each with an icon.
  const startDate = credits.start_date ? formatDate(credits.start_date) : "—";
  // In its grace days the renewal day has passed unpaid: no past date.
  const nextRenewal = trial
    ? credits.trial_ends_on
      ? formatDate(credits.trial_ends_on)
      : "—"
    : grace
      ? "Unpaid"
      : autoRenew && !autoRenew.cancel_at_cycle_end && autoRenew.next_charge_on
        ? formatDate(autoRenew.next_charge_on)
        : // A cancelled plan, yearly too, is not charged again.
          yearly && !autoRenew?.cancel_at_cycle_end
          ? formatDate(yearly.ends_on)
          : credits.plan
            ? "Not renewing"
            : "—";
  // In the trial the last fact says what happens when it ends.
  // A yearly plan's own month only adds that month's balance: the plan runs
  // to the end of its paid year.
  const endDate = trial
    ? trialRenews
      ? "Plan Starts"
      : "Store Pauses"
    : yearly
      ? formatDate(yearly.ends_on)
      : credits.end_date
        ? formatDate(credits.end_date)
        : overview.paid_until
          ? formatDate(overview.paid_until)
          : "—";
  // A plan that renews, or a change that can still be undone, can be cancelled.
  // A deactivated store (app uninstalled) is read only: its banner says
  // how to activate it, and no plan action works until then.
  const actionsOff = busy || !overview.payments_enabled || deactivated;
  const canCancel =
    !deactivated &&
    Boolean(
      (autoRenew && !autoRenew.cancel_at_cycle_end) || scheduled?.can_cancel,
    );

  return (
    <Card className="desktop:col-span-2">
      <CardContent className="flex flex-col gap-4 py-5">
        {/* Plan name, badges and price */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex">
              <IconCrown className="size-5" />
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Typography variant="h4" as="h3">
                  {trial ? "Free Trial" : (credits.plan?.name ?? "No Plan")}
                </Typography>
                {price && (
                  <Typography
                    variant="muted"
                    as="span"
                    className="tabular-nums"
                  >
                    {price}
                  </Typography>
                )}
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
              {!credits.has_quota && !deactivated && (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <span
                    className="size-2 shrink-0 rounded-full bg-destructive"
                    aria-hidden
                  />
                  {trial
                    ? "Trial balance used up, so your chat widget is offline. Activate your plan to turn it back on."
                    : credits.plan
                      ? "Balance used up, so your chat widget is offline. Add balance to turn it back on."
                      : "Your chat widget is offline. Choose a plan to turn it back on."}
                </p>
              )}
            </div>
          </div>
          {canCancel && (
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 shrink-0 text-muted-foreground hover:text-destructive"
              disabled={busy}
              onClick={onTurnOff}
            >
              Cancel Plan
            </Button>
          )}
        </div>

        {/* Key facts */}
        <dl className="grid grid-cols-1 gap-2 rounded-xl bg-muted/50 px-4 py-3 sm:grid-cols-3 sm:gap-3">
          <Fact icon={IconCalendar} label="Start Date" value={startDate} />
          <Fact
            icon={IconRefresh}
            label={trial ? "Trial Ends" : "Next Renewal"}
            value={nextRenewal}
          />
          <Fact
            icon={IconCalendarEvent}
            label={trial ? "After Trial" : "End Date"}
            value={endDate}
          />
        </dl>

        {/* What needs attention, or what comes next */}
        {!overview.payments_enabled && (
          <Notice tone="warning" icon={IconAlertTriangle}>
            {onShopify
              ? "Our Shopify app isn't installed on your store. Install it again to change your plan or add balance."
              : "Online payments are not set up yet. Contact support to change your plan."}
          </Notice>
        )}
        {/* Free trial: the owner can start the plan today, or keep it
            from the trial's end once nothing follows the trial. */}
        {trial && onActivate && !deactivated && (
          <Notice tone="info" icon={IconSparkles}>
            <span>
              {trialRenews
                ? `${planLabel} starts when the trial ends. Activate it now to pay today and get its full balance.`
                : `${planLabel} won't start after the trial. Start it when the trial ends, or activate it now to pay today.`}
            </span>
            {!trialRenews && onKeepTrial && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-inherit underline"
                disabled={actionsOff}
                onClick={onKeepTrial}
              >
                Start After Trial
              </Button>
            )}
            <Button
              size="sm"
              className="-my-1 h-7"
              disabled={actionsOff}
              onClick={onActivate}
            >
              Activate Now
            </Button>
          </Notice>
        )}
        {/* Unpaid renewal: the store keeps working until it pauses. */}
        {grace && (
          <Notice tone="danger" icon={IconAlertTriangle}>
            <span>
              {grace.reason === "shopify_frozen"
                ? grace.pay_url
                  ? "Shopify froze this plan because your Shopify bill is unpaid."
                  : "Shopify froze this plan because your Shopify bill is unpaid. Pay it in Shopify to keep the plan."
                : grace.reason === "payment_failed"
                  ? grace.pay_url
                    ? "Your renewal payment failed. Razorpay is trying your card again. Pay now or update your card."
                    : "Your renewal payment failed and Razorpay stopped trying. Choose your plan again to keep it."
                  : "Your plan has ended. Choose a plan to keep this store running."}{" "}
              This store pauses on{" "}
              <span className="font-semibold">
                {formatDate(grace.locks_on)}
              </span>
              .
            </span>
            {grace.pay_url ? (
              // -my-1: the 28px button keeps the row one text line tall, so
              // the text lines up with the icon.
              <Button
                size="sm"
                variant="destructive"
                className="-my-1 h-7"
                asChild
              >
                <a
                  href={grace.pay_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {grace.reason === "shopify_frozen"
                    ? "Pay In Shopify"
                    : "Pay Now"}
                </a>
              </Button>
            ) : (
              canKeep && (
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-inherit underline"
                  disabled={actionsOff}
                  onClick={onKeepPlan}
                >
                  Keep {credits.plan?.name}
                </Button>
              )
            )}
          </Notice>
        )}
        {/* Stops renewing, nothing booked after it: offer to keep it. */}
        {!grace && !scheduled && canKeep && (
          <Notice tone="warning" icon={IconCalendarEvent}>
            <span>
              {credits.plan?.name} won&apos;t renew. This store pauses on its
              end date.
            </span>
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-inherit underline"
              disabled={actionsOff}
              onClick={onKeepPlan}
            >
              Keep {credits.plan?.name}
            </Button>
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
                disabled={actionsOff}
                onClick={onKeepPlan}
              >
                Keep {credits.plan?.name}
              </Button>
            ) : (
              <span className="text-xs opacity-80">
                Already paid, so it can&apos;t be cancelled online.
              </span>
            )}
          </Notice>
        )}
      </CardContent>
    </Card>
  );
}

/** Credits left, a bar of how much of the month's credits is left, and where to buy more. */
export function CreditsCard({
  credits,
  canBuy,
  onBuyCredits,
}: {
  credits: CreditStatus | null;
  canBuy: boolean;
  onBuyCredits: () => void;
}) {
  if (!credits) return <Skeleton className="h-44 rounded-2xl" />;
  const monthly = credits.monthly_credits ?? 0;
  // Share of this month's allocation still available (capped for carry-over).
  // Rounded down, so a month with any credits used never shows as full.
  const percent =
    monthly > 0
      ? Math.min(100, Math.floor((credits.balance / monthly) * 100))
      : credits.balance > 0
        ? 100
        : 0;

  return (
    <Card>
      <CardContent className="flex flex-1 flex-col gap-4 py-5">
        {/* AI Balance heading */}
        <div className="flex items-start justify-between gap-3">
          <Typography variant="h4" as="h3">
            AI Balance
          </Typography>
        </div>

        {/* Available balance */}
        <div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <Typography variant="h2" as="p" className="tabular-nums">
              {formatMoney(credits.balance, credits.currency)}
            </Typography>

            {monthly > 0 && (
              <>
                <span className="text-sm text-muted-foreground">
                  / {formatMoney(monthly, credits.currency)}
                </span>
                <InfoIcon
                  text="Unused balance carries forward."
                  className="ml-auto self-center"
                />
              </>
            )}
          </div>

          {/* Monthly balance progress */}
          {monthly > 0 && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-primary/15">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={!canBuy}
            onClick={onBuyCredits}
            data-tour="billing-buy-credits"
          >
            Add Balance
          </Button>
          <Button variant="link" size="sm" asChild>
            <Link href="/settings/ai-usage">
              See Usage <IconArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
