"use client";

import { useRef, useState } from "react";
import {
  IconDeviceDesktop,
  IconDeviceMobile,
  IconMessageChatbot,
  IconPencil,
  IconPhoto,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";

import { InfoIcon } from "@/components/custom/info-icon";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import { LAUNCHER_ICON_TYPES } from "@/lib/config";
import { cn } from "@/lib/utils";
import type {
  DisplayStyle,
  LauncherPosition,
} from "@/redux/api-slice/customization-slice";

// The backend enforces the same limits (store/constants.py).
export const LAUNCHER_TEXT_LIMITS = { count: 3, max: 20 };

export const DEFAULT_LAUNCHER_POSITION: LauncherPosition = "bottom_right";
export const DEFAULT_LAUNCHER_DISPLAY: DisplayStyle = "icon_text";

/**
 * Where each position sits: `x` across the page (0 left edge, 1 right edge),
 * `middle` halfway up the page instead of at the bottom.
 */
const POSITIONS: {
  value: LauncherPosition;
  label: string;
  x: number;
  middle: boolean;
}[] = [
  { value: "bottom_left", label: "Bottom Left", x: 0, middle: false },
  { value: "bottom_center", label: "Bottom Center", x: 0.5, middle: false },
  { value: "bottom_right", label: "Bottom Right", x: 1, middle: false },
  { value: "center_left", label: "Center Left", x: 0, middle: true },
  { value: "center_right", label: "Center Right", x: 1, middle: true },
];

const DISPLAYS: { value: DisplayStyle; label: string }[] = [
  { value: "icon_text", label: "Icon and text" },
  { value: "icon_only", label: "Icon only" },
];

type PreviewDevice = "desktop" | "mobile";

type CustomizationLauncherProps = {
  position: LauncherPosition;
  display: DisplayStyle;
  mobileDisplay: DisplayStyle;
  /** Up to `LAUNCHER_TEXT_LIMITS.count` entries; blank ones are not saved. */
  texts: string[];
  iconUrl: string | null;
  themeColor: string;
  fieldErrors?: Record<string, string>;
  onPositionChange: (value: LauncherPosition) => void;
  onDisplayChange: (value: DisplayStyle) => void;
  onMobileDisplayChange: (value: DisplayStyle) => void;
  onTextsChange: (texts: string[]) => void;
  onIconUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveIcon: () => void;
};

export default function CustomizationLauncher({
  position,
  display,
  mobileDisplay,
  texts,
  iconUrl,
  themeColor,
  fieldErrors,
  onPositionChange,
  onDisplayChange,
  onMobileDisplayChange,
  onTextsChange,
  onIconUpload,
  onRemoveIcon,
}: CustomizationLauncherProps) {
  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const [device, setDevice] = useState<PreviewDevice>("desktop");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconMessageChatbot className="size-4" />
          Chat Button
          <InfoIcon text="The button shoppers click to open the chat: where it sits on your storefront, what it says and its icon. Move it if it covers your offers or other floating buttons." />
        </CardTitle>
        <CardDescription>
          Where the chat button sits on your storefront and how it looks.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <LauncherPreview
          device={device}
          onDeviceChange={setDevice}
          position={position}
          display={device === "mobile" ? mobileDisplay : display}
          text={texts.find((text) => text.trim()) ?? ""}
          iconUrl={iconUrl}
          themeColor={themeColor}
        />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel>Position</FieldLabel>
            <FieldDescription>
              Along the bottom, or halfway up the left or right edge. Same on
              desktop and mobile.
            </FieldDescription>
          </div>
          <RadioGroup
            value={position}
            onValueChange={(value) =>
              onPositionChange(value as LauncherPosition)
            }
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {POSITIONS.map((option) => (
              <FieldLabel
                key={option.value}
                htmlFor={`launcher-position-${option.value}`}
                className="cursor-pointer"
              >
                <Field orientation="horizontal">
                  <FieldContent>
                    <PositionDiagram x={option.x} middle={option.middle} />
                    <FieldTitle>{option.label}</FieldTitle>
                  </FieldContent>
                  <RadioGroupItem
                    value={option.value}
                    id={`launcher-position-${option.value}`}
                  />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
          <FieldErrorText message={fieldErrors?.launcher_position} />
        </Field>

        <Separator />

        <DisplayChoice
          id="launcher-display"
          label="Desktop Display"
          description="What the button shows on computers and tablets."
          value={display}
          onChange={onDisplayChange}
          error={fieldErrors?.launcher_display}
        />
        <DisplayChoice
          id="launcher-mobile-display"
          label="Mobile Display"
          description="What the button shows on phones, set apart from desktop."
          value={mobileDisplay}
          onChange={onMobileDisplayChange}
          error={fieldErrors?.launcher_mobile_display}
        />

        <Separator />

        <TextListField
          id="launcher-text"
          label="Button Text"
          description={`Up to ${LAUNCHER_TEXT_LIMITS.count} short texts; at least one; the button shows them in turn.`}
          texts={texts}
          maxCount={LAUNCHER_TEXT_LIMITS.count}
          maxLength={LAUNCHER_TEXT_LIMITS.max}
          error={fieldErrors?.launcher_texts}
          onChange={onTextsChange}
        />

        <Separator />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="launcher-icon-upload">Button Icon</FieldLabel>
            <FieldDescription>
              PNG, JPG, SVG, or WEBP, up to 2MB. Leave empty to use the default
              icon.
            </FieldDescription>
          </div>
          <input
            ref={iconInputRef}
            id="launcher-icon-upload"
            type="file"
            accept={LAUNCHER_ICON_TYPES.join(",")}
            className="hidden"
            onChange={onIconUpload}
          />
          {/* Wrapper div: Field's vertical orientation stretches direct
              children to w-full; the tile must stay a fixed square. */}
          <div>
            {iconUrl ? (
              <div className="relative h-24 w-24">
                {/* Plain <img>: iconUrl may be a temporary blob: object URL,
                  which next/image does not support. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={iconUrl}
                  alt="Chat button icon"
                  className="h-24 w-24 rounded-md border bg-muted object-contain p-1"
                />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Edit icon"
                      className="absolute -right-2 -top-2 size-7 rounded-full shadow"
                    >
                      <IconPencil className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={onRemoveIcon}>
                      <IconTrash />
                      Remove Icon
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => iconInputRef.current?.click()}
                    >
                      <IconPhoto />
                      Upload Image
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => iconInputRef.current?.click()}
                aria-label="Upload icon"
                className="flex h-24 w-24 items-center justify-center rounded-md border-2 border-dashed text-muted-foreground transition hover:bg-muted/50 hover:text-foreground"
              >
                <IconPlus className="size-6" />
              </button>
            )}
          </div>
          <FieldErrorText message={fieldErrors?.launcher_icon} />
        </Field>
      </CardContent>
    </Card>
  );
}

/**
 * A short list of texts the widget shows in turn: one input per text, a
 * delete button on each and an add button up to `maxCount`.
 */
export function TextListField({
  id,
  label,
  description,
  texts,
  maxCount,
  maxLength,
  error,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  texts: string[];
  maxCount: number;
  maxLength: number;
  error?: string;
  onChange: (texts: string[]) => void;
}) {
  return (
    <Field className="gap-2">
      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor={`${id}-0`}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </div>
      <div className="flex flex-col gap-3">
        {texts.map((text, index) => {
          // The box stops at the limit, where the counter turns red. A
          // longer text saved earlier still shows red and blocks Save.
          const length = text.trim().length;
          const tooLong = length > maxLength;
          return (
            <div key={index} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Input
                  id={`${id}-${index}`}
                  aria-invalid={tooLong}
                  value={text}
                  onChange={(event) =>
                    onChange(
                      texts.map((item, i) =>
                        i === index ? event.target.value : item,
                      ),
                    )
                  }
                  maxLength={maxLength}
                  aria-label={`${label} ${index + 1}`}
                />
                {/* At least one text is required: the last can't go. */}
                {texts.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${label.toLowerCase()} ${index + 1}`}
                    onClick={() =>
                      onChange(texts.filter((_, i) => i !== index))
                    }
                  >
                    <IconTrash />
                  </Button>
                )}
              </div>
              {/* The list's error under the last box, its count on the right. */}
              <div className="flex items-start justify-between gap-3">
                {index === texts.length - 1 && error ? (
                  <FieldErrorText message={error} />
                ) : (
                  <span />
                )}
                <Typography
                  variant="caption"
                  className={cn(
                    "shrink-0",
                    length >= maxLength && "text-destructive",
                  )}
                >
                  {length}/{maxLength} characters
                </Typography>
              </div>
            </div>
          );
        })}
      </div>
      {/* Hidden once the limit is reached. Wrapper div: Field stretches
          direct children to full width. */}
      {texts.length < maxCount && (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...texts, ""])}
          >
            <IconPlus data-icon="inline-start" />
            Add Text
          </Button>
        </div>
      )}
    </Field>
  );
}

export function FieldErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Typography variant="caption" className="text-destructive">
      {message}
    </Typography>
  );
}

/** A page outline with a dot where the button sits. */
function PositionDiagram({ x, middle }: { x: number; middle: boolean }) {
  return (
    <div className="relative mb-1 h-8 w-full rounded border bg-muted/40">
      <span
        className={cn(
          "absolute size-2 -translate-x-1/2 rounded-full bg-primary",
          middle ? "top-1/2 -translate-y-1/2" : "bottom-1",
        )}
        style={{ left: `calc(8px + ${x} * (100% - 16px))` }}
      />
    </div>
  );
}

export function DisplayChoice({
  id,
  label,
  description,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  description: string;
  value: DisplayStyle;
  onChange: (value: DisplayStyle) => void;
  error?: string;
}) {
  return (
    <Field className="gap-2">
      <div className="flex flex-col gap-1">
        <FieldLabel>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </div>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as DisplayStyle)}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {DISPLAYS.map((option) => (
          <FieldLabel
            key={option.value}
            htmlFor={`${id}-${option.value}`}
            className="cursor-pointer"
          >
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>{option.label}</FieldTitle>
              </FieldContent>
              <RadioGroupItem
                value={option.value}
                id={`${id}-${option.value}`}
              />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      <FieldErrorText message={error} />
    </Field>
  );
}

/**
 * A storefront outline with the button where the widget puts it, worked out
 * the same way as the widget's own CSS (`--vw-launcher-x` in widget.css):
 * `edge` in from the page edge at the sides, never off the page in between.
 */
function LauncherPreview({
  device,
  onDeviceChange,
  position,
  display,
  text,
  iconUrl,
  themeColor,
}: {
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  position: LauncherPosition;
  display: DisplayStyle;
  text: string;
  iconUrl: string | null;
  themeColor: string;
}) {
  const { x, middle } =
    POSITIONS.find((option) => option.value === position) ?? POSITIONS[2];
  const mobile = device === "mobile";
  const edge = mobile ? 8 : 20;
  const width = display === "icon_only" ? 36 : 116;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Typography variant="caption">Preview</Typography>
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            variant={mobile ? "ghost" : "secondary"}
            onClick={() => onDeviceChange("desktop")}
            aria-pressed={!mobile}
          >
            <IconDeviceDesktop data-icon="inline-start" />
            Desktop
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mobile ? "secondary" : "ghost"}
            onClick={() => onDeviceChange("mobile")}
            aria-pressed={mobile}
          >
            <IconDeviceMobile data-icon="inline-start" />
            Mobile
          </Button>
        </div>
      </div>
      <div
        className={cn(
          "relative mx-auto h-36 overflow-hidden rounded-lg border bg-muted/40",
          mobile ? "w-48" : "w-full",
        )}
      >
        <div className="space-y-2 p-3">
          <div className="h-2 w-1/3 rounded bg-muted-foreground/20" />
          <div className="h-2 w-1/2 rounded bg-muted-foreground/15" />
          <div className="h-2 w-2/5 rounded bg-muted-foreground/15" />
        </div>
        <div
          className={cn(
            "absolute flex h-9 items-center justify-center gap-2 overflow-hidden rounded-full border-2 border-white px-1 text-xs font-bold text-white shadow-md transition-all",
            // Halfway up the page (the button is h-9), or at the bottom.
            middle ? "top-[calc(50%-18px)]" : "bottom-3",
          )}
          style={{
            backgroundColor: themeColor,
            width,
            left: `calc(${edge}px + ${x} * (100% - ${width}px - ${2 * edge}px))`,
          }}
        >
          {display !== "text_only" && (
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-black">
              {iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={iconUrl} alt="" className="size-4 object-contain" />
              ) : (
                <IconSparkles className="size-4" />
              )}
            </span>
          )}
          {display !== "icon_only" && (
            <span
              className={cn(
                "min-w-0 truncate",
                display === "icon_text" && "flex-1",
              )}
            >
              {text}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
