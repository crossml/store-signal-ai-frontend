"use client";

import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";

import {
  actionLabel,
  formatMoney,
  type Cycle,
} from "@/components/custom/billing/billing-format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Typography } from "@/components/ui/typography";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import type { BillingPlan, PlanChoice } from "@/redux/api-slice/billing-slice";

/** The plan highlighted as "Most popular" in the grid. */
const POPULAR_PLAN_CODE = "pro";

/** Enterprise plan code. */
const ENTERPRISE_PLAN_CODE = "enterprise";

/** Feature rows a card shows before "More Features" opens the rest. */
const FEATURES_PREVIEW = 5;

/** StoreSignal contact page. */
const CONTACT_US_URL = "https://storesignal.ai/contact-us/";

/**
 * The "Save X%" badge: the active yearly discount the backend sends with each
 * plan sold yearly. 0 hides the badge.
 */
function yearlyDiscountPercent(plans: BillingPlan[]): number {
  const percent = plans.find(
    (plan) => plan.yearly_discount_percent,
  )?.yearly_discount_percent;
  return Number(percent ?? 0);
}

/**
 * Every plan as a card, for one billing cycle, with the Monthly / Yearly
 * switch. What each button does (upgrade, downgrade, current…) and when it
 * starts come from the backend; this only draws them.
 */
export default function PlanGrid({
  description = "A higher plan starts today. A smaller plan starts when your current plan period ends.",
  onboarding = false,
  plans,
  isLoading,
  cycle,
  onCycleChange,
  disabled,
  busy = null,
  onChoose,
}: {
  /** The line under the heading (onboarding has its own). */
  description?: string;
  /**
   * The onboarding plan step: no Enterprise, and every plan is chosen with
   * "Choose <plan>", the plan in force too (after a reinstall it is
   * approved on Shopify again).
   */
  onboarding?: boolean;
  plans: BillingPlan[];
  isLoading: boolean;
  cycle: Cycle;
  onCycleChange: (cycle: Cycle) => void;
  /** Payments off, or a payment already in progress. */
  disabled: boolean;
  /** The payment waiting, e.g. "yearly_plan-3": that card's button spins. */
  busy?: string | null;
  onChoose: (plan: BillingPlan, choice: PlanChoice) => void;
}) {
  // One switch for every card, so cards expand and collapse together.
  const [expanded, setExpanded] = useState(false);
  const savingPercentage = yearlyDiscountPercent(plans);
  const shown = plans.filter(
    (plan) =>
      plan.choices?.[cycle] &&
      !(onboarding && plan.code === ENTERPRISE_PLAN_CODE),
  );
  // "Recommended" only helps a store picking its first plan.
  const onPaidPlan = plans.some(
    (plan) =>
      plan.choices?.monthly?.is_current || plan.choices?.yearly?.is_current,
  );

  return (
    <section
      id="plans"
      data-tour="billing-plans"
      className="flex scroll-mt-4 flex-col gap-6 font-sans"
    >
      {/* Heading and billing switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Typography variant="h5" as="h3">
            Choose Your Plan
          </Typography>

          <Typography className="text-sm font-normal leading-5 text-muted-foreground">
            {description}
          </Typography>
        </div>

        <Tabs
          value={cycle}
          onValueChange={(value) => onCycleChange(value as Cycle)}
        >
          <TabsList className="h-10 rounded-xl bg-muted/70 p-1">
            <TabsTrigger
              value="monthly"
              className="h-8 rounded-lg px-4 text-sm font-medium"
            >
              Monthly
            </TabsTrigger>

            <TabsTrigger
              value="yearly"
              className="h-8 rounded-lg px-4 text-sm font-semibold"
            >
              Yearly
              {savingPercentage > 0 && (
                <Badge
                  className={cn(
                    "ml-1.5 rounded-full border-0 px-2 py-0.5",
                    "text-xs font-semibold",
                    BADGE_TONE_STYLES.success,
                  )}
                >
                  Save {savingPercentage}%
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {/* Plan cards */}
      <div
        className={cn(
          "grid grid-cols-1 items-stretch gap-5 pt-1 sm:grid-cols-2",
          onboarding ? "xl:grid-cols-3" : "xl:grid-cols-4",
        )}
      >
        {isLoading &&
          !plans.length &&
          [0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-[530px] rounded-2xl" />
          ))}

        {shown.map((plan) => {
          const choice = plan.choices![cycle]!;

          // Always use the backend-provided selected-cycle price.
          const price = Number(choice.amount);
          const yearly = cycle === "yearly";
          // Enterprise keeps its original price.
          // Only its action button changes.
          const enterprise = plan.code === ENTERPRISE_PLAN_CODE;
          const contactSales = enterprise || choice.action === "contact";
          // In onboarding the plan in force that stops renewing is chosen
          // again here (Billing keeps it from the current plan card).
          const renewHere = onboarding && choice.action === "renew";
          const primary =
            renewHere ||
            choice.action === "upgrade" ||
            choice.action === "subscribe" ||
            choice.action === "switch" ||
            choice.action === "activate";
          // "Active" (renew included) and "Currently Not Available" can't be
          // clicked; a plan that stops renewing is kept from the plan card.
          const locked =
            choice.action === "current" ||
            (choice.action === "renew" && !renewHere) ||
            choice.action === "unavailable";
          const popular = plan.code === POPULAR_PLAN_CODE && !onPaidPlan;
          const filled = onPaidPlan ? primary : popular && primary;
          const extra = plan.added_features.length - FEATURES_PREVIEW;
          const hidden = extra > 1 ? extra : 0;

          const rows =
            expanded || !hidden
              ? plan.added_features
              : plan.added_features.slice(0, FEATURES_PREVIEW);
          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex h-full min-w-0 flex-col rounded-2xl bg-card p-5",
                "border border-border/70 shadow-sm",
                "transition-all duration-200",
                "hover:-translate-y-0.5 hover:shadow-md",
                popular &&
                  "border-2 border-primary shadow-[0_8px_24px_rgba(124,58,237,0.10)]",
                choice.is_current && "border-2 border-primary",
              )}
            >
              {/* Recommended badge */}
              {popular && (
                <Badge
                  className={cn(
                    "absolute -top-3 left-6 z-10",
                    "inline-flex h-6 items-center rounded-full",
                    "bg-primary px-3 text-xs font-semibold",
                    "text-primary-foreground shadow-sm",
                  )}
                >
                  Recommended
                </Badge>
              )}

              {/* Plan heading and description */}
              <div className="min-h-[64px]">
                <h4 className="text-lg font-semibold leading-6 tracking-tight text-foreground">
                  {plan.name}
                </h4>

                {plan.description && (
                  <Typography className="mt-1.5 text-sm font-normal leading-5 text-muted-foreground">
                    {plan.description}
                  </Typography>
                )}
              </div>

              {/* Pricing */}
              <div className="mt-2 min-h-[46px]">
                {enterprise ? (
                  <Typography className="text-[40px] font-bold leading-[46px] tracking-tight text-foreground tabular-nums">
                    Custom
                  </Typography>
                ) : (
                  <>
                    {/* Main price: always the actual selected-cycle price */}
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-[40px] font-bold leading-[46px] tracking-tight text-foreground tabular-nums">
                        {formatMoney(price, plan.currency)}
                      </span>

                      <span className="text-sm font-normal text-muted-foreground">
                        / {yearly ? "year" : "month"}
                      </span>
                    </div>
                  </>
                )}
              </div>
              {/* Features */}
              <div className="mt-3 flex flex-1 flex-col border-t border-border/70 pt-5">
                {plan.previous_plan && (
                  <p className="mb-3 text-sm font-semibold leading-5 text-primary">
                    Everything in {plan.previous_plan}
                  </p>
                )}
                <ul className="flex flex-col gap-3">
                  {rows.map((row) => (
                    <li
                      key={row.key}
                      className="grid grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2.5"
                    >
                      <IconCheck
                        aria-label="Included"
                        className="mt-1 size-4 shrink-0 text-primary"
                        stroke={2}
                      />

                      <span className="min-w-0 break-words text-left text-sm font-normal leading-5 text-foreground">
                        {row.name}

                        {row.value && (
                          <>
                            {": "}
                            <span className="font-normal">{row.value}</span>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* More features */}
                {hidden > 0 && (
                  <Button
                    variant="link"
                    size="xs"
                    aria-expanded={expanded}
                    className="mt-5 h-auto self-start p-0 text-sm font-medium text-primary hover:text-primary/80"
                    onClick={() => setExpanded((open) => !open)}
                  >
                    {expanded ? "Show Less" : "View all features"}

                    <IconChevronDown
                      className={cn(
                        "ml-1 size-3.5 transition-transform duration-200",
                        expanded && "rotate-180",
                      )}
                    />
                  </Button>
                )}
              </div>

              {/* Plan action */}
              <div className="mt-5">
                {contactSales ? (
                  <Button
                    variant="outline"
                    className="h-12 w-full rounded-xl border border-foreground/70 text-sm font-semibold text-foreground hover:bg-muted"
                    asChild
                  >
                    <a
                      href={CONTACT_US_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Contact Sales
                    </a>
                  </Button>
                ) : (
                  <Button
                    variant={filled ? "default" : "outline"}
                    className={cn(
                      "h-12 w-full rounded-xl border text-sm font-semibold",
                      filled
                        ? "border-primary shadow-sm"
                        : "border-primary text-primary hover:bg-primary/5 hover:text-primary",
                    )}
                    disabled={disabled || locked}
                    onClick={() => onChoose(plan, choice)}
                  >
                    {busy === `${cycle}_plan-${plan.id}` && <Spinner />}
                    {onboarding && !locked
                      ? `Choose ${plan.name}`
                      : actionLabel(choice.action, plan.name)}
                  </Button>
                )}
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
