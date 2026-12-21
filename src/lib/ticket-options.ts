import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconMail,
  IconWorld,
  type Icon,
} from "@tabler/icons-react";

import { capitalizeText } from "@/lib/helpers";
import type {
  SupportTicketActivityItem,
  SupportTicketChangeType,
  SupportTicketChannel,
} from "@/redux/api-slice/support-ticket-slice";
import { SUPPORT_TICKET_CHANGE_TYPES } from "@/redux/api-slice/support-ticket-slice";

/**
 * The one list of languages the help desk offers, for a ticket's language
 * and for message translation alike. Mirrors the backend's LANGUAGE_CHOICES
 * (core/constants.py), which validates a ticket's language: add a language
 * there first, then here.
 */
export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "zh", name: "Chinese" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "es", name: "Spanish" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "ru", name: "Russian" },
  { code: "ar", name: "Arabic" },
  { code: "tr", name: "Turkish" },
  { code: "nl", name: "Dutch" },
  { code: "th", name: "Thai" },
  { code: "vi", name: "Vietnamese" },
  { code: "id", name: "Indonesian" },
  { code: "bn", name: "Bengali" },
  { code: "ur", name: "Urdu" },
] as const;

export type TicketLanguage = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const DEFAULT_TICKET_LANGUAGE: TicketLanguage = "en";

/** The customer's overall tone when a ticket is raised. */
export const TICKET_SENTIMENTS = [
  { value: "positive", label: "Positive" },
  { value: "neutral", label: "Neutral" },
  { value: "negative", label: "Negative" },
] as const;

export type TicketSentiment = (typeof TICKET_SENTIMENTS)[number]["value"];

export const DEFAULT_TICKET_SENTIMENT: TicketSentiment = "neutral";

/**
 * How each channel is named and drawn.
 *
 * One map rather than a label list and an icon chosen at the point of use:
 * the ticket header was showing a generic inbox for every channel, so a
 * Facebook ticket and an email ticket looked identical until you read the
 * word beside them — which is the one thing an icon is there to save.
 */
export const CHANNEL_META: Record<
  SupportTicketChannel,
  { label: string; icon: Icon }
> = {
  web: { label: "Web", icon: IconWorld },
  email: { label: "Email", icon: IconMail },
  whatsapp: { label: "WhatsApp", icon: IconBrandWhatsapp },
  facebook: { label: "Facebook", icon: IconBrandFacebook },
  instagram: { label: "Instagram", icon: IconBrandInstagram },
};

const CHANGE_FIELD: Record<SupportTicketChangeType, string> = {
  [SUPPORT_TICKET_CHANGE_TYPES.PRIORITY_CHANGED]: "Priority",
  [SUPPORT_TICKET_CHANGE_TYPES.LANGUAGE_CHANGED]: "Language",
  [SUPPORT_TICKET_CHANGE_TYPES.SENTIMENT_CHANGED]: "Sentiment",
  [SUPPORT_TICKET_CHANGE_TYPES.TAG_ADDED]: "Tag",
  [SUPPORT_TICKET_CHANGE_TYPES.TAG_REMOVED]: "Tag",
  [SUPPORT_TICKET_CHANGE_TYPES.ORDER_LINKED]: "Order",
  [SUPPORT_TICKET_CHANGE_TYPES.ORDER_CHANGED]: "Order",
  [SUPPORT_TICKET_CHANGE_TYPES.ORDER_UNLINKED]: "Order",
};

/** Whether an activity entry is a priority, language, sentiment, tag or order change. */
export function isTicketChange(
  item: SupportTicketActivityItem,
): item is SupportTicketActivityItem & { type: SupportTicketChangeType } {
  return item.type in CHANGE_FIELD;
}

/**
 * The sentence for a priority, language, sentiment or tag change in a
 * ticket's activity, e.g. "Priority changed from Normal to High" or
 * "Tag added: Refund". Shared by the details panel and the activity drawer
 * so both read the same.
 */
export function ticketChangeTitle(
  item: SupportTicketActivityItem & { type: SupportTicketChangeType },
): string {
  const field = CHANGE_FIELD[item.type];
  if (item.type === SUPPORT_TICKET_CHANGE_TYPES.TAG_ADDED)
    return `${field} added: ${item.to_value}`;
  if (item.type === SUPPORT_TICKET_CHANGE_TYPES.TAG_REMOVED)
    return `${field} removed: ${item.from_value}`;
  if (item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_LINKED)
    return `${field} linked: #${item.to_value}`;
  if (item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_UNLINKED)
    return `${field} unlinked: #${item.from_value}`;
  if (item.type === SUPPORT_TICKET_CHANGE_TYPES.ORDER_CHANGED)
    return `${field} changed from #${item.from_value} to #${item.to_value}`;

  const label = (value: string) =>
    item.type === SUPPORT_TICKET_CHANGE_TYPES.LANGUAGE_CHANGED
      ? (SUPPORTED_LANGUAGES.find((language) => language.code === value)
          ?.name ?? value)
      : capitalizeText(value);
  const to = item.to_value ? label(item.to_value) : "none";
  return item.from_value
    ? `${field} changed from ${label(item.from_value)} to ${to}`
    : `${field} set to ${to}`;
}
