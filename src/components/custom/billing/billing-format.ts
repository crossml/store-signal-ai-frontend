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
 * The plan card's button text for each backend action. Only Active,
 * Upgrade, Downgrade, Contact Us, Choose Plan and Currently Not Available
 * are shown (user, 2026-12-10): the plan in force reads "Active" whether it
 * renews or not ("Keep <plan>" on the plan card renews it), and moving to
 * yearly on the same plan is an upgrade.
 */
export function actionLabel(action: PlanAction, planName?: string) {
  switch (action) {
    case "current":
    case "renew":
      return "Active";
    case "subscribe":
      return planName ? `Choose ${planName}` : "Choose Plan";
    case "activate":
      return "Activate Now";
    case "upgrade":
    case "switch":
      return "Upgrade";
    case "downgrade":
      return "Downgrade";
    case "contact":
      return "Contact Us";
    default:
      return "Currently Not Available";
  }
}
