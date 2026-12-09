"use client";

import { IconCheck, IconMinus } from "@tabler/icons-react";

import {
  actionLabel,
  formatDate,
  formatMoney,
  type Cycle,
} from "@/components/custom/billing/billing-format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import type { BillingPlan, PlanChoice } from "@/redux/api-slice/billing-slice";

/** The plan highlighted as "Most popular" in the grid. */
const POPULAR_PLAN_CODE = "pro";

/** The biggest yearly saving across plans, e.g. 17 for "Save 17%". */
function bestYearlySaving(plans: BillingPlan[]) {
  const savings = plans
    .filter((plan) => plan.yearly_price && Number(plan.monthly_price) > 0)
    .map(
      (plan) =>
        1 - Number(plan.yearly_price) / (12 * Number(plan.monthly_price)),
    );
  const best = Math.max(0, ...savings);
  return Math.round(best * 100);
}

/** Where "Contact us" goes for a custom-priced plan. */
const SALES_EMAIL = "info@storesignal.ai";

/** The small line under a plan's button: when it starts, or why it can't. */
function choiceHint(choice: PlanChoice, cycle: Cycle) {
  if (choice.action === "contact") return "Priced for your brands and stores";
  if (choice.action === "current") {
    return cycle === "monthly" ? "Renews automatically" : "Your plan";
  }
  if (choice.action === "unavailable") return choice.reason;
  if (choice.starts_today) return "Starts today";
  return choice.starts_on ? `Starts on ${formatDate(choice.starts_on)}` : "";
}

/**
 * Every plan as a card, for one billing cycle, with the Monthly / Yearly
 * switch. What each button does (upgrade, downgrade, current…) and when it
 * starts come from the backend; this only draws them.
 */
export default function PlanGrid({
  plans,
  isLoading,
  cycle,
  onCycleChange,
  currentCycle,
  disabled,
  onChoose,
}: {
  plans: BillingPlan[];
  isLoading: boolean;
  cycle: Cycle;
  onCycleChange: (cycle: Cycle) => void;
  /** The cycle the store pays on now, if any. */
  currentCycle: string | null;
  /** Payments off, or a payment already in progress. */
  disabled: boolean;
  onChoose: (plan: BillingPlan, choice: PlanChoice) => void;
}) {
  const saving = bestYearlySaving(plans);
  const shown = plans.filter((plan) => plan.choices?.[cycle]);
  // "Recommended" only helps a store picking its first plan; once it pays
  // for one (either cycle), only its current card stands out.
  const onPaidPlan = plans.some(
    (plan) =>
      plan.choices?.monthly?.is_current || plan.choices?.yearly?.is_current,
  );

  return (
    <section id="plans" className="flex scroll-mt-4 flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Typography variant="h5" as="h3">
            Plans
          </Typography>
          <Typography variant="muted">
            A higher plan starts today. A smaller plan starts when your current
            plan&apos;s paid period ends.
          </Typography>
        </div>
        <Tabs
          value={cycle}
          onValueChange={(value) => onCycleChange(value as Cycle)}
        >
          <TabsList>
            <TabsTrigger value="monthly" className="px-3">
              Monthly
            </TabsTrigger>
            <TabsTrigger value="yearly" className="px-3">
              Yearly
              {saving > 0 && (
                <Badge className={cn("ml-1", BADGE_TONE_STYLES.success)}>
                  Save {saving}%
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 pt-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        {isLoading &&
          !plans.length &&
          [0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-80 rounded-xl" />
          ))}

        {shown.map((plan) => {
          const choice = plan.choices![cycle]!;
          const price = Number(choice.amount);
          const yearly = cycle === "yearly";
          const yearlySaving = Number(plan.monthly_price) * 12 - price;
          const changesCycle = Boolean(currentCycle && currentCycle !== cycle);
          const primary =
            choice.action === "upgrade" || choice.action === "subscribe";
          const locked =
            choice.action === "current" || choice.action === "unavailable";
          const popular = plan.code === POPULAR_PLAN_CODE && !onPaidPlan;
          const custom = choice.action === "contact";
          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col gap-5 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/10",
                popular && "ring-2 ring-primary shadow-md",
                choice.is_current && "ring-2 ring-primary",
              )}
            >
              {popular && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap border-transparent bg-primary px-3 text-primary-foreground shadow-sm">
                  Recommended
                </Badge>
              )}

              {/* Name and the current-plan tag */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Typography variant="h6" as="h4">
                    {plan.name}
                  </Typography>
                  {plan.description && (
                    <Typography variant="caption" as="p">
                      {plan.description}
                    </Typography>
                  )}
                </div>
                {choice.is_current && (
                  <Badge className={BADGE_TONE_STYLES.accent}>Current</Badge>
                )}
              </div>

              {/* Price */}
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    {custom ? "Custom" : formatMoney(price, plan.currency)}
                  </span>
                  {!custom && (
                    <span className="text-sm text-muted-foreground">
                      / {yearly ? "year" : "month"}
                    </span>
                  )}
                </div>
                <Typography variant="caption" as="p" className="min-h-4">
                  {custom
                    ? ""
                    : yearly
                      ? `${formatMoney(Math.round(price / 12), plan.currency)} a month${
                          yearlySaving > 0
                            ? `, you save ${formatMoney(yearlySaving, plan.currency)}`
                            : ""
                        }`
                      : "Billed every month"}
                </Typography>
              </div>

              {/* What you get: the rows the backend sends, as on the price sheet */}
              <ul className="flex flex-col gap-2 text-sm">
                {plan.features.map((row) => (
                  <li
                    key={row.key}
                    className={cn(
                      "flex items-start justify-between gap-3",
                      !row.included && "text-muted-foreground",
                    )}
                  >
                    <span className="min-w-0">{row.name}</span>
                    {row.value ? (
                      <span className="max-w-[55%] text-right font-medium">
                        {row.value}
                      </span>
                    ) : row.included ? (
                      <IconCheck
                        aria-label="Included"
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                    ) : (
                      <IconMinus
                        aria-label="Not included"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground/50"
                      />
                    )}
                  </li>
                ))}
              </ul>

              {/* Action, and when it would start */}
              <div className="mt-auto flex flex-col gap-1.5">
                {custom ? (
                  <Button variant="outline" asChild>
                    <a
                      href={`mailto:${SALES_EMAIL}?subject=${encodeURIComponent(`${plan.name} plan`)}`}
                    >
                      Contact us
                    </a>
                  </Button>
                ) : (
                  <Button
                    variant={primary ? "default" : "outline"}
                    disabled={disabled || locked}
                    onClick={() => onChoose(plan, choice)}
                  >
                    {actionLabel(choice.action, cycle, changesCycle)}
                  </Button>
                )}
                <Typography
                  variant="caption"
                  as="p"
                  className="min-h-4 text-center"
                >
                  {choiceHint(choice, cycle)}
                </Typography>
              </div>
            </div>
          );
        })}
      </div>

      {!isLoading && !shown.length && (
        <Typography variant="muted">
          No {cycle} plans are available right now.
        </Typography>
      )}
    </section>
  );
}
