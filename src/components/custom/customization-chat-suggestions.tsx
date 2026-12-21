"use client";

import { IconArrowRight, IconSparkles } from "@tabler/icons-react";

import { InfoIcon } from "@/components/custom/info-icon";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Typography } from "@/components/ui/typography";
import { getReadableText, normalizeHex } from "@/lib/color";
import { cn } from "@/lib/utils";

const DEFAULT_PRIMARY = "#6c5ce7";

/** Examples of what a new shopper sees; the widget picks the real ones. */
const PREVIEW_SUGGESTIONS = [
  "Which products you sell?",
  "Can you check my order status?",
  "What's in my cart?",
];

/**
 * One corner of a store page with the chat button, with or without the
 * suggestions above it. The button takes the widget's primary colour; the
 * bubbles copy the widget's frosted look. Not interactive.
 */
function PagePreview({
  withSuggestions,
  primary,
}: {
  withSuggestions: boolean;
  primary: string;
}) {
  const onPrimary = getReadableText(primary);

  return (
    <div
      aria-hidden="true"
      className="relative flex h-56 flex-col gap-2 overflow-hidden rounded-lg border bg-[#f4f4f5] p-3 text-[#161616] select-none"
    >
      {/* The store's page, behind the chat. */}
      <span className="h-3 w-1/3 rounded bg-[#dcdcdf]" />
      <span className="h-2 w-2/3 rounded bg-[#e6e6e9]" />
      <span className="h-2 w-1/2 rounded bg-[#e6e6e9]" />

      <div className="absolute right-3 bottom-3 flex flex-col items-end gap-1.5">
        {withSuggestions && (
          <>
            <span
              className="flex items-center gap-1 rounded-full border bg-white/80 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-sm"
              style={{ color: primary, borderColor: `${primary}59` }}
            >
              <IconSparkles className="size-3" />
              Ask AI anything
            </span>
            {PREVIEW_SUGGESTIONS.map((suggestion) => (
              <span
                key={suggestion}
                className="flex max-w-full items-center gap-1.5 rounded-full border bg-white/80 px-3 py-1 text-[11px] font-medium shadow-sm backdrop-blur-sm"
                style={{ borderColor: `${primary}59` }}
              >
                <span className="truncate">{suggestion}</span>
                <IconArrowRight
                  className="size-3 shrink-0"
                  style={{ color: primary }}
                />
              </span>
            ))}
          </>
        )}
        <span
          className="mt-1 flex items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-1.5 text-xs font-bold shadow-md"
          style={{ background: primary, color: onPrimary }}
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-white">
            <IconSparkles className="size-3.5" style={{ color: primary }} />
          </span>
          Shop with AI
        </span>
      </div>
    </div>
  );
}

/** One state of the setting: its picture and what it means. */
function StateCard({
  title,
  description,
  active,
  children,
}: {
  title: string;
  description: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border p-3 transition-colors",
        active ? "border-primary bg-primary/5 ring-1 ring-primary" : "bg-card",
      )}
    >
      <div className="flex items-center gap-2">
        <Typography variant="small">{title}</Typography>
        {active && <Badge variant="secondary">Current</Badge>}
      </div>
      {children}
      <Typography variant="muted">{description}</Typography>
    </div>
  );
}

type CustomizationChatSuggestionsProps = {
  enabled: boolean;
  onChange: (value: boolean) => void;
  /** Help for shoppers who seem unsure on a product page (SA-662). */
  hesitationEnabled: boolean;
  onHesitationChange: (value: boolean) => void;
  /** The widget's primary colour as typed in the form; may not be valid yet. */
  primaryColor: string;
};

/**
 * The on/off switch for the suggested questions the widget shows above its
 * closed chat button, with a picture of both states, and the switch for the
 * help offered to shoppers who seem unsure on a product page. Saved with the
 * rest of the form.
 */
export default function CustomizationChatSuggestions({
  enabled,
  onChange,
  hesitationEnabled,
  onHesitationChange,
  primaryColor,
}: CustomizationChatSuggestionsProps) {
  const primary = normalizeHex(primaryColor) ?? DEFAULT_PRIMARY;

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconSparkles className="size-4" />
          Chat Suggestions
          <InfoIcon text="The chat's latest suggested questions, shown above the chat button while the chat is closed. A shopper taps one and the chat opens and sends it." />
        </CardTitle>
        <CardDescription>
          Show suggested questions above the chat button.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <Field orientation="horizontal" className="items-center gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <FieldLabel htmlFor="chat-suggestions-switch">
              Show suggestions
            </FieldLabel>
            <FieldDescription>
              They show only while the chat is closed, and hide when it opens.
            </FieldDescription>
          </div>
          <Typography variant="small">{enabled ? "On" : "Off"}</Typography>
          <Switch
            id="chat-suggestions-switch"
            checked={enabled}
            onCheckedChange={onChange}
            aria-label="Show suggestions above the chat button"
          />
        </Field>

        <div className="grid gap-3 @xl:grid-cols-2">
          <StateCard
            title="On"
            active={enabled}
            description="Shoppers see questions above the chat button without opening the chat. A tap opens the chat and sends it for them."
          >
            <PagePreview withSuggestions primary={primary} />
          </StateCard>
          <StateCard
            title="Off"
            active={!enabled}
            description="Only the chat button shows. Shoppers open the chat first, then pick or type a question."
          >
            <PagePreview withSuggestions={false} primary={primary} />
          </StateCard>
        </div>

        <Field orientation="horizontal" className="items-center gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <FieldLabel htmlFor="hesitation-help-switch">
              Help Unsure Shoppers
            </FieldLabel>
            <FieldDescription>
              On a product page, a short note above the chat button offers help
              when a shopper seems unsure, for example switching sizes or
              opening the size chart. It replaces the product page&apos;s timed
              pop-up.
            </FieldDescription>
          </div>
          <Typography variant="small">
            {hesitationEnabled ? "On" : "Off"}
          </Typography>
          <Switch
            id="hesitation-help-switch"
            checked={hesitationEnabled}
            onCheckedChange={onHesitationChange}
            aria-label="Help unsure shoppers on product pages"
          />
        </Field>
      </CardContent>
    </Card>
  );
}
