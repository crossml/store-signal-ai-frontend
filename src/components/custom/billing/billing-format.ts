import { format, parseISO } from "date-fns";

import type { BadgeTone } from "@/lib/badge-tones";
import type {
  BillingPayment,
  PlanAction,
} from "@/redux/api-slice/billing-slice";

export type Cycle = "monthly" | "yearly";

/** "26 Dec 2026". */
export const formatDate = (value: string) =>
  format(parseISO(value), "d MMM yyyy");

/**
 * "₹2,500" or "$0.40" style amount in the given currency. Whole amounts drop
 * the cents; others always show two, since a chat resolution costs 0.40.
 * The API sends balances as decimal strings ("100000.00"), so it is read as
 * a number first.
 */
export const formatMoney = (amount: string | number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
  }).format(Number(amount));

/** The currency's sign for an amount field, e.g. "$" or "₹". */
export const currencySymbol = (currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value ?? currency;

/** What a payment was for, in words. */
export function paymentLabel(payment: BillingPayment) {
  if (payment.purpose === "top_up") {
    return "Balance top-up";
  }
  const cycle = payment.purpose === "yearly_plan" ? "yearly" : "monthly";
  return `${payment.plan_name ?? "Plan"} plan, ${cycle}`;
}

export const PAYMENT_STATUS: Record<
  BillingPayment["status"],
  { label: string; tone: BadgeTone }
> = {
  created: { label: "Not Paid", tone: "neutral" },
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  needs_review: { label: "Under Review", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
};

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
      return "Current Plan";
    case "subscribe":
      return "Choose Plan";
    case "upgrade":
      return "Upgrade";
    case "downgrade":
      return "Downgrade";
    case "switch":
      if (!changesCycle) return "Switch Plan";
      return cycle === "yearly" ? "Switch To Yearly" : "Switch To Monthly";
    case "renew":
      return "Renew";
    case "contact":
      return "Contact Us";
    default:
      return "Not Available Now";
  }
}
