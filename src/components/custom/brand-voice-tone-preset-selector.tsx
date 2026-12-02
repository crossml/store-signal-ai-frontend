"use client";

import Image from "next/image";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { TonePresetRecord } from "@/db/chat";
import { cn } from "@/lib/utils";
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldTitle,
  FieldDescription,
} from "@/components/ui/field";

type BrandVoiceTonePresetSelectorProps = {
  presets: readonly TonePresetRecord[];
  activePreset: number;
  onSelect: (presetId: number) => void;
  /** Grid overrides; the default columns assume a full-width page. */
  className?: string;
};

export default function BrandVoiceTonePresetSelector({
  presets,
  activePreset,
  onSelect,
  className,
}: BrandVoiceTonePresetSelectorProps) {
  return (
    <Card>
      <CardHeader className="border-b bg-transparent">
        <CardTitle>Start from a preset</CardTitle>
        <CardDescription>
          Pick a starter voice. If the store already has a saved profile, the
          preview will stay synced to that data.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Controlled, not `defaultValue`: an uncontrolled group reads its
            value once at mount, so moving a dial switched the form to
            Custom while the radio still showed the old preset — and the
            selection also missed the presets arriving from the API. */}
        <RadioGroup
          value={activePreset.toString()}
          onValueChange={(value) => onSelect(parseInt(value, 10))}
          className={cn(
            "grid grid-cols-1 gap-3 sm:grid-cols-4 2xl:grid-cols-6",
            className,
          )}
        >
          {presets.map((preset: TonePresetRecord) => (
            <FieldLabel
              key={preset.id}
              htmlFor={`preset-${preset.id}`}
              className="cursor-pointer"
            >
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle className="flex flex-col justify-start items-start">
                    <Image
                      src={
                        preset.icon ||
                        "/images/brand-voice-tone-presets/default.svg"
                      }
                      alt=""
                      width="25"
                      height="25"
                      className="object-contain"
                    />
                    {preset.name}
                  </FieldTitle>
                  <FieldDescription>{preset.description}</FieldDescription>
                </FieldContent>
                <RadioGroupItem
                  value={preset.id.toString()}
                  id={`preset-${preset.id}`}
                />
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  );
}
