"use client";
import { SectionCard } from "@/components/custom/section-card";

import { useRef } from "react";
import dynamic from "next/dynamic";
import {
  IconPencil,
  IconPhoto,
  IconPhotoPlus,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";

import { InfoIcon } from "@/components/custom/info-icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import {
  DEFAULT_GREETING,
  DEFAULT_WELCOME,
  GREETING_MAX_LENGTH,
  GREETING_MIN_LENGTH,
  WELCOME_LIMIT,
} from "@/lib/config";

const RichTextArea = dynamic(
  () => import("@/components/custom/rich-text-area"),
  {
    ssr: false,
  },
);

type CustomizationBrandingProps = {
  part?: "all" | "logo" | "greeting";
  logoUrl: string | null;
  welcomeMessage: string;
  greetingMessage: string;
  /**
   * Whatever the server rejected, keyed by its own field names. Some rules
   * only it knows — the greeting's real length limit among them — so its
   * verdict has to land on the field rather than in a toast.
   */
  fieldErrors?: Record<string, string>;
  onWelcomeChange: (value: string) => void;
  onGreetingChange: (value: string) => void;
  onLogoUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveLogo: () => void;
};

export default function CustomizationBranding({
  part = "all",
  logoUrl,
  welcomeMessage,
  greetingMessage,
  fieldErrors,
  onWelcomeChange,
  onGreetingChange,
  onLogoUpload,
  onRemoveLogo,
}: CustomizationBrandingProps) {
  const greetingLength = greetingMessage.trim().length;
  const greetingInvalid =
    greetingLength < GREETING_MIN_LENGTH ||
    Boolean(fieldErrors?.greeting_message);
  const greetingError =
    greetingLength < GREETING_MIN_LENGTH
      ? `Greeting message must be at least ${GREETING_MIN_LENGTH} characters.`
      : greetingLength >= GREETING_MAX_LENGTH
        ? `You've reached the ${GREETING_MAX_LENGTH} characters limit.`
        : fieldErrors?.greeting_message;
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  if (part === "greeting") {
    return (
      <SectionCard
        title="Greeting"
        description="The first message the chatbot sends when the chat opens."
      >
        <div className="flex flex-col gap-1">
          <div
            className={cn(
              greetingInvalid &&
                "[&>div]:border-destructive [&>div]:ring-[3px] [&>div]:ring-destructive/20",
            )}
          >
            <RichTextArea
              id="greeting-message"
              maxLength={GREETING_MAX_LENGTH}
              placeholder={DEFAULT_GREETING}
              value={greetingMessage}
              useMarkdown
              onChange={(value) =>
                onGreetingChange(value.slice(0, GREETING_MAX_LENGTH))
              }
            />
          </div>
          <div className="flex items-start justify-between gap-3">
            {greetingError && (
              <Typography variant="caption" className="text-destructive">
                {greetingError}
              </Typography>
            )}
            <Typography variant="caption" className="ml-auto shrink-0">
              {greetingLength}/{GREETING_MAX_LENGTH} characters
            </Typography>
          </div>
        </div>
      </SectionCard>
    );
  }

  if (part === "logo") {
    return (
      <section className="flex items-center gap-4">
        <input
          ref={logoInputRef}
          id="logo-upload"
          type="file"
          accept="image/*,.webp"
          className="hidden"
          onChange={onLogoUpload}
        />
        {logoUrl ? (
          <div className="relative size-20">
            <img
              src={logoUrl}
              alt="Chatbot logo"
              className="size-20 rounded-md border bg-muted object-contain p-1"
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Edit logo"
                  className="absolute -right-2 -top-2 size-7 rounded-full shadow"
                >
                  <IconPencil className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onRemoveLogo}>
                  <IconTrash /> Remove Logo
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => logoInputRef.current?.click()}
                >
                  <IconPhoto /> Upload Image
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            aria-label="Upload logo"
            className="flex size-20 items-center justify-center rounded-md border-2 border-dashed text-muted-foreground"
          >
            <IconPlus className="size-6" />
          </button>
        )}
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="logo-upload">Logo</FieldLabel>
          <FieldDescription>
            PNG, JPG, SVG, or WEBP, up to 2MB.
          </FieldDescription>
        </div>
      </section>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconPhotoPlus className="size-4" />
          Branding &amp; Messages
          <InfoIcon text="Your logo and the first messages customers see — the welcome message on the home tab and the greeting when the chat opens." />
        </CardTitle>
        <CardDescription>
          The logo and messages customers see when they open the chat.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="logo-upload">Chatbot Logo</FieldLabel>
            <FieldDescription>
              PNG, JPG, SVG, or WEBP, up to 2MB.
            </FieldDescription>
          </div>
          <input
            ref={logoInputRef}
            id="logo-upload"
            type="file"
            accept="image/*,.webp"
            className="hidden"
            onChange={onLogoUpload}
          />
          {/* Wrapper div: Field's vertical orientation stretches direct
              children to w-full; the tile must stay a fixed square. */}
          <div>
            {logoUrl ? (
              <div className="relative h-24 w-24">
                {/* Plain <img>: logoUrl may be a temporary blob: object URL,
                  which next/image does not support (same as the settings
                  page's company logo). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoUrl}
                  alt="Chatbot logo"
                  className="h-24 w-24 rounded-md border bg-muted object-contain p-1"
                />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      aria-label="Edit logo"
                      className="absolute -right-2 -top-2 size-7 rounded-full shadow"
                    >
                      <IconPencil className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={onRemoveLogo}>
                      <IconTrash />
                      Remove Logo
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => logoInputRef.current?.click()}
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
                onClick={() => logoInputRef.current?.click()}
                aria-label="Upload logo"
                className="flex h-24 w-24 items-center justify-center rounded-md border-2 border-dashed text-muted-foreground transition hover:bg-muted/50 hover:text-foreground"
              >
                <IconPlus className="size-6" />
              </button>
            )}
          </div>
        </Field>

        <Separator />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="welcome-message">Welcome Message</FieldLabel>
            <FieldDescription>
              Shown on the widget&apos;s home tab.
            </FieldDescription>
          </div>
          <Input
            id="welcome-message"
            value={welcomeMessage}
            onChange={(event) => onWelcomeChange(event.target.value)}
            placeholder={DEFAULT_WELCOME}
            maxLength={WELCOME_LIMIT.max}
          />
          <div className="flex flex-col items-start gap-1">
            <Typography variant="caption" className="order-2">
              {welcomeMessage.length}/{WELCOME_LIMIT.max} characters
            </Typography>
            {fieldErrors?.welcome_message ? (
              <Typography
                variant="caption"
                className="order-1 text-destructive"
              >
                {fieldErrors.welcome_message}
              </Typography>
            ) : null}
          </div>
        </Field>

        <Separator />

        <Field className="gap-2">
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="greeting-message">Greeting Message</FieldLabel>
            <FieldDescription>
              The first message the chatbot sends when the chat opens.
            </FieldDescription>
          </div>
          <div
            className={cn(
              greetingInvalid &&
                "[&>div]:border-destructive [&>div]:ring-[3px] [&>div]:ring-destructive/20",
            )}
          >
            <RichTextArea
              id="greeting-message"
              maxLength={GREETING_MAX_LENGTH}
              placeholder={DEFAULT_GREETING}
              value={greetingMessage}
              useMarkdown
              onChange={(value) =>
                onGreetingChange(value.slice(0, GREETING_MAX_LENGTH))
              }
            />
          </div>
          {/* Show the validation error before the character count, keeping the count aligned to the right. */}
          <div className="flex items-start justify-between gap-3">
            {greetingError && (
              <Typography variant="caption" className="text-destructive">
                {greetingError}
              </Typography>
            )}
            <Typography variant="caption" className="ml-auto shrink-0">
              {greetingLength}/{GREETING_MAX_LENGTH} characters
            </Typography>
          </div>
        </Field>
      </CardContent>
    </Card>
  );
}
