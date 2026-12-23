import { Badge } from "@/components/ui/badge";
import { BADGE_TONE_STYLES, type BadgeTone as Tone } from "@/lib/badge-tones";

// Shopify's financial_status values. Not every store will hit every one of
// these, but they're all valid values the API can return.
type FinancialStatus =
  | "pending"
  | "authorized"
  | "partially_paid"
  | "paid"
  | "partially_refunded"
  | "refunded"
  | "voided"
  | "unpaid"
  | "expired";

// Shopify's fulfillment_status values. Note this is `null` (not a string
// like "unfulfilled") when nothing has shipped yet — see order #1046 and
// #1003 in the sample response.
type FulfillmentStatus = "fulfilled" | "partial" | "restocked" | null;

/**
 * Statuses don't arrive in a consistent shape — Shopify sends "paid" and
 * "partially_paid", other platforms send "Paid" or "Partially Paid". Fold
 * them all to the snake_case lowercase key the tables below are written in,
 * otherwise a recognized status silently renders as an unknown one.
 */
function statusKey(status: string): string {
  return status
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

const FINANCIAL_STATUS: Record<FinancialStatus, { tone: Tone; label: string }> =
  {
    paid: { tone: "success", label: "Paid" },
    partially_paid: { tone: "warning", label: "Partially Paid" },
    pending: { tone: "warning", label: "Pending" },
    authorized: { tone: "info", label: "Authorized" },
    partially_refunded: { tone: "warning", label: "Partially Refunded" },
    refunded: { tone: "danger", label: "Refunded" },
    voided: { tone: "danger", label: "Voided" },
    unpaid: { tone: "danger", label: "Unpaid" },
    expired: { tone: "neutral", label: "Expired" },
  };

/**
 * Badge for `order.financial_status` (e.g. "paid", "partially_paid").
 *
 * Accepts `string` rather than the strict FinancialStatus union so an
 * unrecognized value from the API doesn't crash the component — it just
 * falls back to a neutral style with the raw value, underscore-formatted.
 */
export function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;

  const known = FINANCIAL_STATUS[statusKey(status) as FinancialStatus];
  const tone = known?.tone ?? "neutral";
  const label = known?.label ?? status.replace(/_/g, " ");

  return (
    <Badge
      variant="outline"
      className={`capitalize ${BADGE_TONE_STYLES[tone]}`}
    >
      {label}
    </Badge>
  );
}

const FULFILLMENT_STATUS: Record<
  Exclude<FulfillmentStatus, null>,
  { tone: Tone; label: string }
> = {
  fulfilled: { tone: "success", label: "Fulfilled" },
  partial: { tone: "warning", label: "Partially Fulfilled" },
  restocked: { tone: "neutral", label: "Restocked" },
};

/**
 * Badge for `order.fulfillment_status`. `null` means "not fulfilled yet"
 * in Shopify's model (there's no explicit "unfulfilled" string), so this
 * renders an explicit "Unfulfilled" badge for null rather than hiding it —
 * that's a meaningful state for a customer-support view, not an absence
 * of data. It stays neutral so shipped orders are the ones that stand out.
 */
export function FulfillmentBadge({ status }: { status: string | null }) {
  const known =
    status === null
      ? undefined
      : FULFILLMENT_STATUS[
          statusKey(status) as Exclude<FulfillmentStatus, null>
        ];
  const tone = known?.tone ?? "neutral";
  const label = known?.label ?? (status ?? "Unfulfilled").replace(/_/g, " ");

  return (
    <Badge
      variant="outline"
      className={`capitalize ${BADGE_TONE_STYLES[tone]}`}
    >
      {label}
    </Badge>
  );
}

// The backend's ShipmentStatus values, reported by a shipping integration.
const SHIPMENT_STATUS: Record<string, { tone: Tone; label: string }> = {
  pending: { tone: "neutral", label: "Waiting for pickup" },
  in_transit: { tone: "info", label: "In transit" },
  out_for_delivery: { tone: "info", label: "Out for delivery" },
  delivered: { tone: "success", label: "Delivered" },
  delivery_failed: { tone: "danger", label: "Delivery failed" },
  returning: { tone: "warning", label: "Returning to seller" },
  returned: { tone: "warning", label: "Returned to seller" },
  cancelled: { tone: "danger", label: "Cancelled" },
  lost: { tone: "danger", label: "Lost or damaged" },
};

/** Badge for `order.shipment_status`; nothing until a platform reports one. */
export function ShipmentBadge({ status }: { status?: string | null }) {
  if (!status) return null;
  const known = SHIPMENT_STATUS[status];

  return (
    <Badge
      variant="outline"
      className={BADGE_TONE_STYLES[known?.tone ?? "neutral"]}
    >
      {known?.label ?? status.replace(/_/g, " ")}
    </Badge>
  );
}
