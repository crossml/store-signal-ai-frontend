import {
  IconBuildingStore,
  IconCopy,
  IconDiscount,
  IconFileText,
  IconLink,
  IconLock,
  IconMessage2,
  IconMessageCircle,
  IconPackage,
  IconPhoneCall,
  IconPhoto,
  IconShoppingBag,
  IconSpeakerphone,
  IconTicket,
  IconTruck,
  IconUser,
  IconVideo,
  type Icon,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { BADGE_TONE_STYLES, type BadgeTone as Tone } from "@/lib/badge-tones";
import type { WhatsAppTemplateComponent } from "@/redux/api-slice/social-ai-slice";

/**
 * The WhatsApp template variable picker's entire vocabulary — mirrors
 * `VARIABLE_MAP` in `campaign/constants.py` on the backend
 * (store-signals-ai-backend) exactly. That map is the single source of
 * truth for which placeholders actually resolve to real data; nothing here
 * may add a token that isn't a key there, and a token removed there should
 * be removed here too. `sample` is only used by this create screen's live
 * preview. The backend builds Meta's example values itself
 * (`campaign.helpers.sample_for_placeholder`), so Meta never receives a
 * sample from this file.
 */
export type WhatsAppTemplateVariable = {
  token: string;
  label: string;
  sample: string;
};

export type WhatsAppVariableCategory = {
  key: string;
  label: string;
  icon: Icon;
  variables: WhatsAppTemplateVariable[];
};

export const WHATSAPP_VARIABLE_CATEGORIES: WhatsAppVariableCategory[] = [
  {
    key: "customer",
    label: "Customer",
    icon: IconUser,
    variables: [
      { token: "customer_name", label: "Full Name", sample: "Jhon Wick" },
      {
        token: "customer_email",
        label: "Email Address",
        sample: "jhon.wick@example.com",
      },
      {
        token: "customer_phone",
        label: "Phone Number",
        sample: "919876543210",
      },
    ],
  },
  {
    key: "order",
    label: "Order",
    icon: IconShoppingBag,
    variables: [
      { token: "order_number", label: "Order Number", sample: "#1001" },
      { token: "order_total", label: "Order Total", sample: "₹2,499.00" },
      { token: "order_date", label: "Date Placed", sample: "Aug 10, 2026" },
      {
        token: "order_status_url",
        label: "Order Status Page Link",
        sample: "https://example.com/orders/1001",
      },
      { token: "order_status", label: "Order Status", sample: "fulfilled" },
      { token: "payment_status", label: "Payment Status", sample: "paid" },
      {
        token: "shipping_method",
        label: "Shipping Method",
        sample: "Standard",
      },
    ],
  },
  {
    key: "shipping",
    label: "Shipping",
    icon: IconTruck,
    variables: [
      {
        token: "tracking_number",
        label: "Tracking Number",
        sample: "1Z999AA10123456784",
      },
      { token: "tracking_company", label: "Shipping Carrier", sample: "UPS" },
      {
        token: "tracking_url",
        label: "Tracking Link",
        sample: "https://example.com/track/1001",
      },
      {
        token: "shipment_status",
        label: "Shipment Status",
        sample: "fulfilled",
      },
    ],
  },
  {
    key: "product",
    label: "Product",
    icon: IconPackage,
    variables: [
      {
        token: "product_name",
        label: "First Item's Name",
        sample: "Travel Backpack",
      },
      {
        token: "product_price",
        label: "First Item's Price",
        sample: "₹2,499.00",
      },
      {
        token: "order_items",
        label: "All Items (Qty, Price, Total)",
        sample:
          "1 x Travel Backpack @ ₹1,999.00 = ₹1,999.00 | 2 x Packing Cube @ ₹250.00 = ₹500.00",
      },
    ],
  },
  {
    key: "discount",
    label: "Discount & Payment",
    icon: IconDiscount,
    variables: [
      { token: "discount_code", label: "Discount Code", sample: "SAVE20" },
      { token: "refund_status", label: "Refund Status", sample: "No Refund" },
    ],
  },
  {
    key: "ticket",
    label: "Support Ticket",
    icon: IconTicket,
    variables: [
      { token: "ticket_id", label: "Ticket ID", sample: "482" },
      {
        token: "ticket_subject",
        label: "Ticket Subject",
        sample: "Where is my order?",
      },
      {
        token: "ticket_description",
        label: "Ticket Description",
        sample:
          "The package hasn't arrived and tracking hasn't updated in 5 days.",
      },
      { token: "ticket_status", label: "Ticket Status", sample: "open" },
      { token: "ticket_priority", label: "Ticket Priority", sample: "high" },
    ],
  },
  {
    key: "store",
    label: "Store / Brand",
    icon: IconBuildingStore,
    variables: [
      { token: "store_name", label: "Store Name", sample: "Safarnest" },
      {
        token: "store_url",
        label: "Store URL",
        sample: "https://safarnest.example.com",
      },
    ],
  },
];

/** Every variable, keyed by its bare token (no braces) — for O(1) lookups. */
export const WHATSAPP_VARIABLES_BY_TOKEN: Record<
  string,
  WhatsAppTemplateVariable
> = Object.fromEntries(
  WHATSAPP_VARIABLE_CATEGORIES.flatMap((category) =>
    category.variables.map((variable) => [variable.token, variable]),
  ),
);

/** The longest body WhatsApp accepts. Mirrors WHATSAPP_BODY_TEXT_MAX_LENGTH on the backend. */
export const WHATSAPP_BODY_TEXT_MAX_LENGTH = 1024;

/** The longest footer WhatsApp accepts. Mirrors WHATSAPP_FOOTER_TEXT_MAX_LENGTH on the backend. */
export const WHATSAPP_FOOTER_TEXT_MAX_LENGTH = 60;

/** Variables a TEXT header may use. Mirrors HEADER_TEXT_MAX_VARIABLES on the backend. */
export const HEADER_TEXT_MAX_VARIABLES = 1;

/** `{{token}}` in the exact form the picker inserts and the body stores. */
export function variablePlaceholder(token: string) {
  return `{{${token}}}`;
}

const PLACEHOLDER_RE = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;

/** Every `{{token}}` in `text` that isn't in WHATSAPP_VARIABLES_BY_TOKEN. */
export function findUnknownVariables(text: string): string[] {
  const unknown = new Set<string>();
  for (const match of text.matchAll(PLACEHOLDER_RE)) {
    const token = match[1];
    if (!WHATSAPP_VARIABLES_BY_TOKEN[token]) unknown.add(token);
  }
  return Array.from(unknown);
}

/** Every recognized token used in `text`, first-seen order, no duplicates. */
export function extractVariableTokens(text: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const match of text.matchAll(PLACEHOLDER_RE)) {
    const token = match[1];
    if (WHATSAPP_VARIABLES_BY_TOKEN[token] && !seen.has(token)) {
      seen.add(token);
      ordered.push(token);
    }
  }
  return ordered;
}

/**
 * Replace every recognized `{{token}}` with its sample value, for the live
 * preview only — never what gets submitted (that keeps the raw `{{token}}`
 * text, resolved for real recipients server-side at send time).
 *
 * `overrides` lets a caller substitute a per-template sample (see the
 * create screen's "Variable samples" section) in place of the registry's
 * generic default — falls back to the registry wherever a token has no
 * override, so this stays a drop-in for callers that don't have any.
 */
export function renderPreviewText(
  text: string,
  overrides: Record<string, string> = {},
): string {
  return text.replace(PLACEHOLDER_RE, (match, token) => {
    const override = overrides[token]?.trim();
    if (override) return override;
    const variable = WHATSAPP_VARIABLES_BY_TOKEN[token];
    return variable ? variable.sample : match;
  });
}

/**
 * The languages a template may be created in — the mirror of
 * campaign.constants.TemplateLanguage. The backend enforces exactly this
 * set (`language` is a ChoiceField), so anything not listed here is
 * rejected on save; keep the two in step.
 */
export const WHATSAPP_LANGUAGES: { code: string; label: string }[] = [
  { code: "en_US", label: "English (US)" },
  { code: "en_GB", label: "English (UK)" },
  { code: "es", label: "Spanish" },
  { code: "es_MX", label: "Spanish (Mexico)" },
  { code: "es_ES", label: "Spanish (Spain)" },
  { code: "pt_BR", label: "Portuguese (Brazil)" },
  { code: "pt_PT", label: "Portuguese (Portugal)" },
  { code: "hi", label: "Hindi" },
  { code: "ar", label: "Arabic" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "id", label: "Indonesian" },
  { code: "it", label: "Italian" },
  { code: "zh_CN", label: "Chinese (China)" },
  { code: "zh_TW", label: "Chinese (Taiwan)" },
  { code: "zh_HK", label: "Chinese (Hong Kong)" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "bn", label: "Bengali" },
  { code: "mr", label: "Marathi" },
  { code: "gu", label: "Gujarati" },
];

/** A language code's readable name ("en_US" → "English (US)"); unknown codes show as is. */
export const languageLabel = (code: string) =>
  WHATSAPP_LANGUAGES.find((lang) => lang.code === code)?.label ?? code;

/**
 * A WhatsApp template's top-level category, as Meta labels it — mirrors
 * campaign.constants.WhatsAppTemplateCategory.
 */
export const CATEGORY_OPTIONS = [
  { value: "MARKETING", label: "Marketing" },
  { value: "UTILITY", label: "Utility" },
  { value: "AUTHENTICATION", label: "Authentication" },
];

/** The header formats the create form offers (Meta's, minus LOCATION). */
export const HEADER_FORMATS = [
  { value: "NONE", label: "None" },
  { value: "TEXT", label: "Text" },
  { value: "IMAGE", label: "Image" },
  { value: "VIDEO", label: "Video" },
  { value: "DOCUMENT", label: "Document" },
] as const;

// Meta's LOCATION header. It can't be authored here, but a template that has
// one must keep it on save, so it is loaded and offered read-only.
export const LOCATION_HEADER_FORMAT = {
  value: "LOCATION",
  label: "Location",
} as const;

export type HeaderFormat =
  | (typeof HEADER_FORMATS)[number]["value"]
  | typeof LOCATION_HEADER_FORMAT.value;

/**
 * What Meta accepts as a header sample, per media header format — the
 * mirror of campaign.constants.HEADER_MEDIA_TYPES / HEADER_MEDIA_MAX_BYTES.
 * Checked client-side so an oversized file is caught before it is uploaded
 * at all, rather than after a round-trip; the server enforces its limits
 * regardless, since nothing client-side is a security boundary. `maxMB` is
 * in decimal MB (see BYTES_PER_MB), so it is slightly stricter than the
 * server's 1024-based HEADER_MEDIA_MAX_BYTES. Keep the two in step.
 */
export const HEADER_MEDIA_RULES = {
  IMAGE: {
    accept: "image/jpeg,image/png",
    formats: "JPG, JPEG, PNG",
    maxMB: 5,
  },
  VIDEO: { accept: "video/mp4,video/3gpp", formats: "MP4", maxMB: 16 },
  DOCUMENT: { accept: "application/pdf", formats: "PDF", maxMB: 100 },
} as const;

export type MediaHeaderFormat = keyof typeof HEADER_MEDIA_RULES;

// Decimal MB, the way file managers show sizes: a "5 MB" image is at most
// 5,000,000 bytes, so a file the file picker lists as 5.1 MB is refused.
// (With 1024-based MB a 5.24 MB file passed as "5 MB", which looked wrong.)
const BYTES_PER_MB = 1000 * 1000;
const BYTES_PER_KB = 1000;

/** Whether a file is over the size limit for its header format. */
export const exceedsHeaderMediaLimit = (
  file: File,
  format: MediaHeaderFormat,
): boolean => file.size > HEADER_MEDIA_RULES[format].maxMB * BYTES_PER_MB;

/**
 * A file's size in the same MB as the limits, e.g. "4.87 MB" or "312.5 KB".
 * Rounded up, so a file just over a limit never reads as the limit itself:
 * a 5,000,001-byte image is "5.01 MB", not "5.00 MB".
 */
export function formatMediaSize(bytes: number): string {
  // Counted in whole tenths of a KB / hundredths of a MB before rounding up:
  // (4_900_000 / 1e6) * 100 is 490.00000000000006, which would read 4.91.
  const kb = Math.ceil(bytes / (BYTES_PER_KB / 10)) / 10;
  // Rounding up can reach 1000 KB (999,999 bytes); that reads as 1.00 MB.
  if (kb < 1000) return `${kb.toFixed(1)} KB`;
  return `${(Math.ceil(bytes / (BYTES_PER_MB / 100)) / 100).toFixed(2)} MB`;
}

export const isMediaHeaderFormat = (
  format: HeaderFormat,
): format is MediaHeaderFormat => format in HEADER_MEDIA_RULES;

/** The button kinds the create form offers, with their picker icons. */
export const BUTTON_TYPES = [
  { value: "QUICK_REPLY", label: "Quick Reply", icon: IconMessageCircle },
  { value: "URL", label: "Website URL", icon: IconLink },
  { value: "PHONE_NUMBER", label: "Phone Number", icon: IconPhoneCall },
  { value: "COPY_CODE", label: "Copy Code", icon: IconCopy },
] as const;

export type ButtonType = (typeof BUTTON_TYPES)[number]["value"];

/** Button types whose label Meta fixes itself, so they carry none of ours. Mirrors BUTTON_TYPES_WITHOUT_TEXT on the backend. */
export const BUTTON_TYPES_WITHOUT_TEXT: readonly ButtonType[] = ["COPY_CODE"];

/**
 * Fold a status/category/score string to the snake_case lowercase key the
 * lookup tables below are written in — so "Partially Paid", "PARTIALLY_PAID"
 * and "partially-paid" all resolve the same. Used by the WhatsApp template
 * badges below to normalize their status/category/score before lookup.
 */
function statusKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

// Meta's WhatsApp template review states. Not exhaustive — Meta documents a
// few more (IN_APPEAL, PENDING_DELETION, LIMIT_EXCEEDED, DELETED...) than a
// store is likely to hit, so an unrecognized one still renders (neutral,
// underscore-formatted) instead of disappearing.
const WHATSAPP_TEMPLATE_STATUS: Record<string, { tone: Tone; label: string }> =
  {
    // Ours, not Meta's — a template saved locally that's never been
    // submitted for review yet (see WhatsAppTemplate.status on the backend).
    draft: { tone: "neutral", label: "Draft" },
    approved: { tone: "success", label: "Approved" },
    pending: { tone: "warning", label: "Pending" },
    in_appeal: { tone: "warning", label: "In Appeal" },
    rejected: { tone: "danger", label: "Rejected" },
    paused: { tone: "warning", label: "Paused" },
    disabled: { tone: "danger", label: "Disabled" },
    pending_deletion: { tone: "danger", label: "Pending Deletion" },
    limit_exceeded: { tone: "danger", label: "Limit Exceeded" },
  };

/** Badge for a WhatsApp message template's Meta review `status`. */
export function WhatsAppTemplateStatusBadge({ status }: { status: string }) {
  const known = WHATSAPP_TEMPLATE_STATUS[statusKey(status)];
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

const WHATSAPP_TEMPLATE_CATEGORY: Record<
  string,
  { tone: Tone; label: string }
> = {
  marketing: { tone: "misc", label: "Marketing" },
  utility: { tone: "info", label: "Utility" },
  authentication: { tone: "warning", label: "Authentication" },
};

/** Badge for a WhatsApp message template's top-level `category`. */
export function WhatsAppTemplateCategoryBadge({
  category,
}: {
  category: string;
}) {
  const known = WHATSAPP_TEMPLATE_CATEGORY[statusKey(category)];
  const tone = known?.tone ?? "neutral";
  const label = known?.label ?? category.replace(/_/g, " ");

  return (
    <Badge
      variant="outline"
      className={`capitalize ${BADGE_TONE_STYLES[tone]}`}
    >
      {label}
    </Badge>
  );
}

// ---------------------------------------------------------------------------

export function getComponent(
  components: WhatsAppTemplateComponent[] | undefined,
  type: WhatsAppTemplateComponent["type"],
) {
  return components?.find((component) => component.type === type);
}

/**
 * Substitute a BODY's `{{token}}`/`{{1}}`... placeholders with Meta's
 * on-file example values, so the preview reads like a real message instead
 * of raw template syntax. Checks NAMED params first — every template this
 * app creates uses NAMED format (see VARIABLE_MAP in the backend's
 * template_variables.py), so `text` holds literal `{{customer_name}}`-style
 * tokens, not positional `{{1}}` — falling back to positional keeps this
 * correct for a template created some other way. Falls back to the
 * placeholder itself wherever Meta has no example on file for it.
 */
export function previewBodyText(component?: WhatsAppTemplateComponent) {
  const text = component?.text ?? "";
  const namedParams = component?.example?.body_text_named_params;
  if (namedParams?.length) {
    const byName = Object.fromEntries(
      namedParams.map((param) => [param.param_name, param.example]),
    );
    return text.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (match, token) => {
      return byName[token] ?? match;
    });
  }
  const positional = component?.example?.body_text?.[0];
  if (!positional) return text;
  return text.replace(/{{\s*(\d+)\s*}}/g, (match, position) => {
    const value = positional[Number(position) - 1];
    return value ?? match;
  });
}

/**
 * A row/preview icon derived from what the template actually carries — the
 * header's media format when it has one, its category otherwise. Not a
 * decorative guess: every branch reads a real field on the template.
 *
 * Typed structurally (not as WhatsAppTemplate) so a catalog item
 * (WhatsAppTemplateLibraryItem) — which carries the same category/
 * components but isn't a real template yet — satisfies it too.
 */
export function resolveTemplateIcon(template: {
  category: string;
  components: WhatsAppTemplateComponent[];
}): Icon {
  if (template.category?.toUpperCase() === "AUTHENTICATION") return IconLock;

  const header = getComponent(template.components, "HEADER");
  switch (header?.format) {
    case "IMAGE":
      return IconPhoto;
    case "VIDEO":
      return IconVideo;
    case "DOCUMENT":
      return IconFileText;
  }

  if (template.category?.toUpperCase() === "MARKETING") return IconSpeakerphone;
  return IconMessage2;
}

/**
 * Same icon resolution as resolveTemplateIcon, already rendered. A plain
 * `const Icon = resolveTemplateIcon(x)` followed by `<Icon />` trips the
 * "components created during render" lint rule when it sits directly in a
 * component's own body (it doesn't when nested inside a non-component
 * function, e.g. getWhatsAppTemplateColumns' `cell`) — rendering here,
 * one lexical scope away from any component body, sidesteps that.
 */
export function renderTemplateIcon(
  template: { category: string; components: WhatsAppTemplateComponent[] },
  className?: string,
) {
  const Icon = resolveTemplateIcon(template);
  return <Icon className={className} />;
}
