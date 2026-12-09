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
import { cn } from "@/lib/utils";
import type {
  LauncherDisplay,
  LauncherPosition,
} from "@/redux/api-slice/customization-slice";

// The backend enforces the same limits (store/constants.py).
export const LAUNCHER_TEXT_LIMITS = { count: 3, max: 20 };

/** What the widget's button says when the store saves no texts of its own. */
export const DEFAULT_LAUNCHER_TEXTS = [
  "Shop with AI",
  "Need help?",
  "Still deciding?",
];

export const DEFAULT_LAUNCHER_POSITION: LauncherPosition = "bottom_right";
export const DEFAULT_LAUNCHER_DISPLAY: LauncherDisplay = "icon_text";

/** How far across the page each position sits: 0 left edge, 1 right edge. */
const POSITIONS: { value: LauncherPosition; label: string; x: number }[] = [
  { value: "bottom_left", label: "Bottom left", x: 0 },
  { value: "bottom_center_left", label: "Center left", x: 0.25 },
  { value: "bottom_center", label: "Bottom center", x: 0.5 },
  { value: "bottom_center_right", label: "Center right", x: 0.75 },
  { value: "bottom_right", label: "Bottom right", x: 1 },
];

const DISPLAYS: { value: LauncherDisplay; label: string }[] = [
  { value: "icon_text", label: "Icon and text" },
  { value: "icon_only", label: "Icon only" },
  { value: "text_only", label: "Text only" },
];

type PreviewDevice = "desktop" | "mobile";

type CustomizationLauncherProps = {
  position: LauncherPosition;
  display: LauncherDisplay;
  mobileDisplay: LauncherDisplay;
  /** Always `LAUNCHER_TEXT_LIMITS.count` entries; blank ones are not saved. */
  texts: string[];
  iconUrl: string | null;
  themeColor: string;
  fieldErrors?: Record<string, string>;
  onPositionChange: (value: LauncherPosition) => void;
  onDisplayChange: (value: LauncherDisplay) => void;
  onMobileDisplayChange: (value: LauncherDisplay) => void;
  onTextChange: (index: number, value: string) => void;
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
  onTextChange,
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
          text={texts.find((text) => text.trim()) ?? DEFAULT_LAUNCHER_TEXTS[0]}
          iconUrl={iconUrl}
          themeColor={themeColor}
        />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel>Position</FieldLabel>
            <FieldDescription>
              Along the bottom of the page, on desktop and mobile.
            </FieldDescription>
          </div>
          <RadioGroup
            value={position}
            onValueChange={(value) =>
              onPositionChange(value as LauncherPosition)
            }
            className="grid grid-cols-2 gap-3 sm:grid-cols-5"
          >
            {POSITIONS.map((option) => (
              <FieldLabel
                key={option.value}
                htmlFor={`launcher-position-${option.value}`}
                className="cursor-pointer"
              >
                <Field orientation="horizontal">
                  <FieldContent>
                    <PositionDiagram x={option.x} />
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

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="launcher-text-0">Button Text</FieldLabel>
            <FieldDescription>
              Up to {LAUNCHER_TEXT_LIMITS.count} short texts; the button shows
              them in turn. Leave all empty to use the defaults.
            </FieldDescription>
          </div>
          <div className="flex flex-col gap-3">
            {texts.map((text, index) => (
              <div key={index} className="flex flex-col gap-1">
                <Input
                  id={`launcher-text-${index}`}
                  value={text}
                  onChange={(event) => onTextChange(index, event.target.value)}
                  placeholder={DEFAULT_LAUNCHER_TEXTS[index]}
                  maxLength={LAUNCHER_TEXT_LIMITS.max}
                  aria-label={`Button text ${index + 1}`}
                />
                <Typography variant="caption">
                  {text.trim().length}/{LAUNCHER_TEXT_LIMITS.max} characters
                </Typography>
              </div>
            ))}
          </div>
          <FieldErrorText message={fieldErrors?.launcher_texts} />
        </Field>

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
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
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

function FieldErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Typography variant="caption" className="text-destructive">
      {message}
    </Typography>
  );
}

/** A page outline with a dot where the button sits. */
function PositionDiagram({ x }: { x: number }) {
  return (
    <div className="relative mb-1 h-8 w-full rounded border bg-muted/40">
      <span
        className="absolute bottom-1 size-2 -translate-x-1/2 rounded-full bg-primary"
        style={{ left: `calc(8px + ${x} * (100% - 16px))` }}
      />
    </div>
  );
}

function DisplayChoice({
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
  value: LauncherDisplay;
  onChange: (value: LauncherDisplay) => void;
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
        onValueChange={(next) => onChange(next as LauncherDisplay)}
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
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
  display: LauncherDisplay;
  text: string;
  iconUrl: string | null;
  themeColor: string;
}) {
  const x = POSITIONS.find((option) => option.value === position)?.x ?? 1;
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
          className="absolute bottom-3 flex h-9 items-center justify-center gap-2 overflow-hidden rounded-full border-2 border-white px-1 text-xs font-bold text-white shadow-md transition-all"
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
