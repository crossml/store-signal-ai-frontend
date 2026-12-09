"use client";

import { IconLoader } from "@tabler/icons-react";

import {
  DisplayChoice,
  FieldErrorText,
} from "@/components/custom/customization-launcher";
import { InfoIcon } from "@/components/custom/info-icon";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import type { DisplayStyle } from "@/redux/api-slice/customization-slice";

// The backend enforces the same limits (store/constants.py).
export const THINKING_TEXT_LIMITS = { count: 5, max: 40 };

/** What the widget shows while the AI answers, when the store saves none. */
export const DEFAULT_THINKING_TEXTS = [
  "AI is thinking, just a moment...",
  "Digging through the details...",
  "Putting the pieces together...",
  "Almost there...",
  "Working on your answer...",
];

export const DEFAULT_THINKING_DISPLAY: DisplayStyle = "icon_text";

type CustomizationThinkingProps = {
  display: DisplayStyle;
  /** Always `THINKING_TEXT_LIMITS.count` entries; blank ones are not saved. */
  texts: string[];
  fieldErrors?: Record<string, string>;
  onDisplayChange: (value: DisplayStyle) => void;
  onTextChange: (index: number, value: string) => void;
};

export default function CustomizationThinking({
  display,
  texts,
  fieldErrors,
  onDisplayChange,
  onTextChange,
}: CustomizationThinkingProps) {
  const previewText =
    texts.find((text) => text.trim()) ?? DEFAULT_THINKING_TEXTS[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconLoader className="size-4" />
          Thinking Indicator
          <InfoIcon text="What shoppers see in the chat while the AI writes its answer: a blinking dot, a short text, or both." />
        </CardTitle>
        <CardDescription>
          Shown in the chat while the AI prepares its answer.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Typography variant="caption">Preview</Typography>
          <div className="flex min-h-12 items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
            {display !== "text_only" && (
              <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-foreground/80" />
            )}
            {display !== "icon_only" && (
              <span className="truncate text-sm font-bold text-muted-foreground">
                {previewText}
              </span>
            )}
          </div>
        </div>

        <DisplayChoice
          id="thinking-display"
          label="Display"
          description="Show the blinking dot, the text or both."
          value={display}
          onChange={onDisplayChange}
          error={fieldErrors?.thinking_display}
        />

        <Separator />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="thinking-text-0">Thinking Text</FieldLabel>
            <FieldDescription>
              Up to {THINKING_TEXT_LIMITS.count} short texts; the chat shows
              them in turn. Leave all empty to use the defaults.
            </FieldDescription>
          </div>
          <div className="flex flex-col gap-3">
            {texts.map((text, index) => (
              <div key={index} className="flex flex-col gap-1">
                <Input
                  id={`thinking-text-${index}`}
                  value={text}
                  onChange={(event) => onTextChange(index, event.target.value)}
                  placeholder={DEFAULT_THINKING_TEXTS[index]}
                  maxLength={THINKING_TEXT_LIMITS.max}
                  aria-label={`Thinking text ${index + 1}`}
                />
                <Typography variant="caption">
                  {text.trim().length}/{THINKING_TEXT_LIMITS.max} characters
                </Typography>
              </div>
            ))}
          </div>
          <FieldErrorText message={fieldErrors?.thinking_texts} />
        </Field>
      </CardContent>
    </Card>
  );
}
