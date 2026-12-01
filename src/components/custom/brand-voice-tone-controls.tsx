"use client";

import { cn } from "@/lib/utils";
import type { useFormik } from "formik";
import { type ToneStylePayload } from "@/db/chat";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Slider } from "@/components/ui/slider";
import {
  TONE_SLIDERS,
  ANSWER_LENGTH_CHOICES,
  EMOJI_POLICY_CHOICES,
  EXCLAMATION_POLICY_CHOICES,
  REGIONAL_SPELLING_CHOICES,
  TONE_SLIDER_DESCRIPTIONS,
  WRITING_RULE_DESCRIPTION_OVERRIDES,
  REGIONAL_SPELLING_NOTE,
  type DescribedOption,
} from "@/lib/config";
import { Switch } from "@/components/ui/switch";
import { InfoIcon } from "@/components/custom/info-icon";

function ToneMetricSlider({
  name,
  label,
  info,
  value,
  minLabel,
  maxLabel,
  description,
  onChange,
  className,
}: {
  name: string;
  label: string;
  info: string;
  value: number;
  minLabel: string;
  maxLabel: string;
  description?: string;
  onChange: (val: number) => void;
  onBlur: (event: React.FocusEvent<HTMLInputElement>) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Label htmlFor={name} className="text-sm font-semibold">
            {label}
          </Label>
          <InfoIcon text={info} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {value === 50 ? "Balanced" : value > 50 ? maxLabel : minLabel}
          </span>
          <Badge
            variant="secondary"
            className="bg-primary/10 font-medium text-primary tabular-nums"
          >
            {value}%
          </Badge>
        </div>
      </div>

      <Slider
        id={name}
        min={0}
        max={100}
        step={1}
        value={[value]}
        onValueChange={(vals) => onChange(vals[0])}
        className="w-full"
      />

      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

function ToneRadioField({
  name,
  label,
  info,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  info: string;
  value: string;
  options: readonly DescribedOption[];
  onChange: (value: string) => void;
}) {
  const selected = options.find((option) => option.value === value);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        <Label className="text-sm font-semibold">{label}</Label>
        <InfoIcon text={info} />
      </div>
      {/* Segmented control; Radix keeps radio semantics + arrow-key nav. */}
      <RadioGroupPrimitive.Root
        value={value}
        onValueChange={onChange}
        aria-label={label}
        className="grid gap-1 rounded-lg bg-muted p-1"
        style={{
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map((option) => (
          <RadioGroupPrimitive.Item
            key={option.value}
            value={option.value}
            id={`${name}-${option.value}`}
            className={cn(
              "cursor-pointer rounded-md px-1 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm",
              "data-[state=checked]:bg-background data-[state=checked]:text-foreground data-[state=checked]:shadow-xs",
            )}
          >
            {option.label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
      <p className="text-xs text-muted-foreground">
        {name === "regional_spelling"
          ? REGIONAL_SPELLING_NOTE
          : (WRITING_RULE_DESCRIPTION_OVERRIDES[`${name}:${value}`] ??
            selected?.description)}
      </p>
    </div>
  );
}

type BrandVoiceToneControlsProps = {
  formik: ReturnType<typeof useFormik<ToneStylePayload>>;
  // bulletPointsDescription: string;
  onSliderChange: (key: keyof ToneStylePayload, value: number) => void;
};

export default function BrandVoiceToneControls({
  formik,
  // bulletPointsDescription,
  onSliderChange,
}: BrandVoiceToneControlsProps) {
  const values = formik.values;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Card>
        <CardHeader className="border-b bg-transparent">
          <CardTitle className="text-sm font-semibold">
            Fine-tune the tone
          </CardTitle>
          <CardDescription>
            What each setting changes in replies.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-6">
          {TONE_SLIDERS.map((slider) => (
            <ToneMetricSlider
              key={slider.key}
              name={slider.key}
              label={slider.label}
              info={slider.info}
              value={Number(values[slider.key] ?? 50)}
              minLabel={slider.minLabel}
              maxLabel={slider.maxLabel}
              description={TONE_SLIDER_DESCRIPTIONS[slider.key]}
              onChange={(val) => onSliderChange(slider.key, val)}
              onBlur={formik.handleBlur}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b bg-transparent">
          <CardTitle className="text-sm font-semibold">Writing rules</CardTitle>
          <CardDescription>
            Length, emoji, punctuation and spelling.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-6">
          <ToneRadioField
            name="answer_length"
            label="Answer length"
            info="How much detail replies contain — from quick one-liners to full explanations."
            value={values.answer_length}
            options={ANSWER_LENGTH_CHOICES}
            onChange={(val) => formik.setFieldValue("answer_length", val)}
          />
          <ToneRadioField
            name="emoji_policy"
            label="Emoji"
            info="How often emojis appear in replies, across chat, email, and social."
            value={values.emoji_policy}
            options={EMOJI_POLICY_CHOICES}
            onChange={(val) => formik.setFieldValue("emoji_policy", val)}
          />
          <ToneRadioField
            name="exclamation_marks_policy"
            label="Exclamation marks"
            info="How much upbeat punctuation the assistant uses for emphasis."
            value={values.exclamation_marks_policy}
            options={EXCLAMATION_POLICY_CHOICES}
            onChange={(val) =>
              formik.setFieldValue("exclamation_marks_policy", val)
            }
          />
          <ToneRadioField
            name="regional_spelling"
            label="Spelling"
            info="Which English spelling convention replies follow."
            value={values.regional_spelling}
            options={REGIONAL_SPELLING_CHOICES}
            onChange={(val) => formik.setFieldValue("regional_spelling", val)}
          />

          {/* Bullet-point controls are temporarily disabled. */}
          {/*
          <Separator />

          <div
            className={
              values.use_bullet_points
                ? "flex items-center justify-between rounded-xl border border-primary/50 bg-primary/10 px-4 py-3 text-left transition-colors"
                : "flex items-center justify-between rounded-xl border border-border/70 bg-background px-4 py-3 text-left transition-colors"
            }
          >
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                Use bullet points
                <InfoIcon text="When on, the assistant is guided to format longer answers as scannable bullet points instead of paragraphs." />
              </span>
              <span className="text-xs text-muted-foreground">
                {bulletPointsDescription}
              </span>
            </div>
            <Switch
              checked={values.use_bullet_points}
              onCheckedChange={(checked) =>
                formik.setFieldValue("use_bullet_points", checked)
              }
              aria-label="Use bullet points"
            />
          </div>
          */}
        </CardContent>
      </Card>
    </div>
  );
}
