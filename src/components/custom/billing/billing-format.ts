import { format, parseISO } from "date-fns";

import type { BadgeTone } from "@/lib/badge-tones";
import type {
  BillingPayment,
  BillingPlan,
  PlanAction,
} from "@/redux/api-slice/billing-slice";

export type Cycle = "monthly" | "yearly";

/** "26 Dec 2026". */
export const formatDate = (value: string) =>
  format(parseISO(value), "d MMM yyyy");

/** "₹2,500" style amount in the payment's own currency. */
/**
 * Credits for display; cents show since a chat resolution costs 0.40. The
 * API sends balances as decimal strings ("100000.00"), so it is read as a
 * number first.
 */
export const formatCredits = (value: number | string) =>
  Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const formatMoney = (amount: string | number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(amount));

/** What a payment was for, in words. */
export function paymentLabel(payment: BillingPayment) {
  if (payment.purpose === "top_up") {
    return `${(payment.credits ?? 0).toLocaleString()} AI credits`;
  }
  const cycle = payment.purpose === "yearly_plan" ? "yearly" : "monthly";
  return `${payment.plan_name ?? "Plan"} plan, ${cycle}`;
}

export const PAYMENT_STATUS: Record<
  BillingPayment["status"],
  { label: string; tone: BadgeTone }
> = {
  created: { label: "Not paid", tone: "neutral" },
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  needs_review: { label: "Under review", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
};

/** A plan limit as words: the count, or "Unlimited" when null. */
function limitLabel(limit: number | null, singular: string, plural: string) {
  if (limit === null) return `Unlimited ${plural}`;
  return `${limit} ${limit === 1 ? singular : plural}`;
}

const KNOWLEDGE_BASE_LABEL: Record<BillingPlan["knowledge_base"], string> = {
  basic: "Basic knowledge base",
  full: "Full knowledge base + testing",
};

const CHANNELS_LABEL: Record<BillingPlan["channels"], string> = {
  website: "Website AI chat",
  website_whatsapp_email: "Website, WhatsApp & email",
  all: "All channels",
};

const HELPDESK_LABEL: Record<BillingPlan["helpdesk"], string> = {
  basic: "Basic inbox",
  full: "Full helpdesk",
  full_quality: "Helpdesk + quality checks",
  full_custom: "Helpdesk + custom",
};

const REPORTING_LABEL: Record<BillingPlan["reporting"], string> = {
  basic: "Basic reporting",
  advanced: "Advanced reporting",
  custom: "Custom reporting + export",
};

/** One line on a plan card: a feature and whether the plan includes it. */
export type PlanFeature = { label: string; included: boolean };

/**
 * The feature checklist for a plan card (SA-517 modules), in a fixed order so
 * cards line up for comparison. Tiered and counted features are always
 * included, shown with their value; on/off modules read from the plan.
 */
export function planFeatures(plan: BillingPlan): PlanFeature[] {
  return [
    {
      label: `${plan.monthly_credits.toLocaleString()} AI credits / month`,
      included: true,
    },
    { label: limitLabel(plan.store_limit, "store", "stores"), included: true },
    {
      label: limitLabel(
        plan.helpdesk_user_limit,
        "helpdesk user",
        "helpdesk users",
      ),
      included: true,
    },
    { label: KNOWLEDGE_BASE_LABEL[plan.knowledge_base], included: true },
    { label: CHANNELS_LABEL[plan.channels], included: true },
    { label: HELPDESK_LABEL[plan.helpdesk], included: true },
    { label: REPORTING_LABEL[plan.reporting], included: true },
    { label: "AI sales agent", included: plan.ai_sales_agent },
    { label: "AI support agent", included: plan.ai_support_agent },
    { label: "Live chat", included: plan.live_chat },
    { label: "AI copilot", included: plan.ai_copilot },
    { label: "Workflow customisation", included: plan.workflow_customisation },
    {
      label: "Industry workflows (apparel, beauty)",
      included: plan.industry_workflows,
    },
    { label: "Help center", included: plan.help_center },
    { label: "Role-based access", included: plan.role_based_access },
    { label: "SSO & API", included: plan.sso_and_api },
    { label: "Audit log", included: plan.audit_log },
  ];
}

/**
 * The plan card's button text for each backend action. `changesCycle` is
 * true when the shown cycle differs from the one the store pays on now.
 */
export function actionLabel(
  action: PlanAction,
  cycle: Cycle,
  changesCycle: boolean,
) {
  switch (action) {
    case "current":
      return "Current plan";
    case "subscribe":
      return "Choose plan";
    case "upgrade":
      return "Upgrade";
    case "downgrade":
      return "Downgrade";
    case "switch":
      if (!changesCycle) return "Switch plan";
      return cycle === "yearly" ? "Switch to yearly" : "Switch to monthly";
    case "renew":
      return "Renew";
    case "contact":
      return "Contact us";
    default:
      return "Not available now";
  }
}
