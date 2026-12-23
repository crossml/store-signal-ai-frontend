"use client";

import { SectionCard } from "@/components/custom/section-card";
import { FieldError } from "@/components/custom/field-error";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ColorKey } from "@/components/custom/customization-types";

type CustomizationThemeProps = {
  /** Field errors from the last rejected save, keyed as the API names them. */
  fieldErrors?: Record<string, string>;
  embedded?: boolean;
  themeColor: string;
  themeHexInput: string;
  secondaryColor: string;
  secondaryHexInput: string;
  tertiaryColor: string;
  tertiaryHexInput: string;
  themeVars: React.CSSProperties;
  applyColor: (which: ColorKey, value: string) => void;
  handleHexChange: (which: ColorKey, raw: string) => void;
};

export default function CustomizationTheme({
  fieldErrors,
  embedded = false,
  themeColor,
  themeHexInput,
  secondaryColor,
  secondaryHexInput,
  tertiaryColor,
  tertiaryHexInput,
  themeVars,
  applyColor,
  handleHexChange,
}: CustomizationThemeProps) {
  const swatches = [
    {
      which: "primary" as const,
      label: "Brand Color",
      note: "Header & primary buttons",
      color: themeColor,
      hex: themeHexInput,
      placeholder: "#6C5CE7",
    },
    {
      which: "secondary" as const,
      label: "Bubble Color",
      note: "Bot message bubbles",
      color: secondaryColor,
      hex: secondaryHexInput,
      placeholder: "#F3F4F6",
    },
    {
      which: "tertiary" as const,
      label: "Accent Color",
      note: "Accents & surfaces",
      color: tertiaryColor,
      hex: tertiaryHexInput,
      placeholder: "#DFE6E9",
    },
  ];

  const content = (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {swatches.map(({ which, label, note, color, hex, placeholder }) => (
          <div key={which} className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">{label}</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(event) => applyColor(which, event.target.value)}
                aria-label={`${label} picker`}
                className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
              />
              <Input
                value={hex}
                onChange={(event) => handleHexChange(which, event.target.value)}
                placeholder={placeholder}
              />
            </div>
            <p className="text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>
      <FieldError errors={fieldErrors} name="primary_color" />
      <FieldError errors={fieldErrors} name="secondary_color" />
      <FieldError errors={fieldErrors} name="tertiary_color" />
    </>
  );

  return embedded ? (
    <div className="flex flex-col gap-3">
      <h4 className="text-xs font-semibold">Colours</h4>
      {content}
    </div>
  ) : (
    <SectionCard
      title="Colours"
      description="Choose the colours used throughout your chat widget."
    >
      {content}
    </SectionCard>
  );
}
