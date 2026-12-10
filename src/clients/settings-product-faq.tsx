"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  IconCode,
  IconCopy,
  IconDeviceDesktop,
  IconEye,
  IconInfoCircle,
  IconListCheck,
  type Icon,
} from "@tabler/icons-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LoadingState } from "@/components/custom/loading-state";
import ProductFaqPreview from "@/components/custom/product-faq-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Typography } from "@/components/ui/typography";
import { PRODUCT_FAQ_INSTALL_STEPS, PRODUCT_FAQ_SNIPPET } from "@/lib/config";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchStoreProductFaqSetting,
  UpdateStoreProductFaqSetting,
} from "@/redux/api-slice/store-settings-slice";

/** Purple text and icons; the dark theme's primary is too dim to read. */
const ACCENT = "text-primary dark:text-purple-300";

/** The tinted square behind a section's icon. */
function IconTile({ icon: TileIcon }: { icon: Icon }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10",
        ACCENT,
      )}
    >
      <TileIcon className="size-5" />
    </span>
  );
}

/** A card's heading with its icon. */
function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: Icon;
  title: string;
  description: string;
}) {
  return (
    <CardHeader className="flex flex-row items-start gap-3 sm:items-center">
      <IconTile icon={icon} />
      <div className="flex min-w-0 flex-col gap-1">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

/** A step's number. */
function StepNumber({ value }: { value: number }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold",
        ACCENT,
      )}
    >
      {value}
    </span>
  );
}

/**
 * Settings → PDP Questions. For the selected store: the on/off
 * switch, how the questions look on a product page, and what the merchant has
 * to do (paste one div on the product page). Works on Shopify stores only for
 * now.
 */
export default function SettingsProductFaq() {
  const dispatch = useAppDispatch();
  const storeCode = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const {
    FetchStoreProductFaqSettingData: setting,
    FetchStoreProductFaqSettingIsLoading: loading,
  } = useAppSelector(
    (state) => state.GetStoreSettingsReducer.FetchStoreProductFaqSettingState,
  );
  const { UpdateStoreProductFaqSettingIsLoading: saving } = useAppSelector(
    (state) => state.GetStoreSettingsReducer.UpdateStoreProductFaqSettingState,
  );
  const [copied, setCopied] = useState(false);
  // The value the merchant picked on the switch, held until they confirm it.
  const [pendingEnabled, setPendingEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (storeCode) dispatch(FetchStoreProductFaqSetting(storeCode));
  }, [dispatch, storeCode]);

  const supported = setting?.platform === "shopify";
  const enabled = Boolean(setting?.is_product_faq_enabled);

  const confirmToggle = async () => {
    if (!storeCode || pendingEnabled === null) return;
    // The thunk shows the success or error toast and keeps the saved value.
    await dispatch(
      UpdateStoreProductFaqSetting({ storeCode, isEnabled: pendingEnabled }),
    );
    setPendingEnabled(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PRODUCT_FAQ_SNIPPET);
      setCopied(true);
      toast.success("Snippet copied");
    } catch {
      toast.error("Couldn't copy", {
        description: "Select the snippet and copy it manually.",
      });
    }
  };

  if (!storeCode) {
    return (
      <Typography variant="muted">
        Select a store to set up its PDP questions.
      </Typography>
    );
  }

  if (loading && !setting) {
    return <LoadingState label="Loading PDP Questions…" />;
  }

  if (!setting) {
    return (
      <Typography variant="muted">
        Couldn&apos;t load this store&apos;s setting. Refresh to try again.
      </Typography>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-row flex-wrap items-center gap-4">
          <div className="flex min-w-60 flex-1 items-start gap-3">
            <IconTile icon={IconEye} />
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle className="flex flex-wrap items-center gap-2">
                Show Questions On Product Pages
                {!supported && <Badge variant="outline">Shopify only</Badge>}
              </CardTitle>
              <CardDescription>
                {supported
                  ? `Questions for ${setting.name} show on its product pages once the snippet below is on the page. Turn this off to hide them without removing the snippet.`
                  : `${setting.name} is not a Shopify store. PDP questions work on Shopify stores for now.`}
              </CardDescription>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {saving && <Spinner />}
            <Typography variant="small">{enabled ? "On" : "Off"}</Typography>
            <Switch
              checked={enabled}
              disabled={!supported || saving}
              onCheckedChange={setPendingEnabled}
              aria-label="Show questions on product pages"
            />
          </div>
        </CardContent>
      </Card>

      {/* confirmation before turning the questions on or off */}
      <AlertDialog
        open={pendingEnabled !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setPendingEnabled(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingEnabled
                ? "Turn On PDP Questions?"
                : "Turn Off PDP Questions?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingEnabled
                ? `Questions will show on ${setting.name}'s product pages wherever the snippet is installed.`
                : `Questions will be hidden on ${setting.name}'s product pages. The snippet stays installed, so you can turn them back on anytime.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault(); // keep dialog open until the save resolves
                void confirmToggle();
              }}
              disabled={saving}
            >
              {saving ? "Saving..." : pendingEnabled ? "Turn On" : "Turn Off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {supported && (
        <Card className="@container bg-linear-to-br from-primary/5 to-primary/10">
          <CardContent className="grid items-center gap-6 @4xl:grid-cols-[2fr_3fr]">
            <div className="flex flex-col items-start gap-3">
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold",
                  ACCENT,
                )}
              >
                <IconDeviceDesktop className="size-4" />
                Preview
              </span>
              <Typography variant="h4" as="h3">
                See how it looks on a product page
              </Typography>
              <Typography variant="muted">
                {enabled
                  ? "These are examples: each product gets its own questions from its description, and your theme decides what is around them."
                  : "Questions are off, so your product pages look like this. Turn them on to see where they appear."}
              </Typography>
            </div>
            <ProductFaqPreview showQuestions={enabled} />
          </CardContent>
        </Card>
      )}

      {supported && (
        <Card className="@container">
          <SectionHeader
            icon={IconListCheck}
            title="What You Need To Do"
            description="A one-time step in your Shopify theme. The questions fill in by themselves after that."
          />
          <CardContent className="flex flex-col gap-5">
            {/* Steps then snippet; side by side when the card is wide. */}
            <div className="grid gap-5 @3xl:grid-cols-[3fr_2fr] @3xl:gap-6">
              <ol className="flex flex-col gap-3">
                {PRODUCT_FAQ_INSTALL_STEPS.map((step, index) => (
                  <li key={step} className="flex items-start gap-3">
                    <StepNumber value={index + 1} />
                    <Typography variant="muted" className="pt-0.5">
                      {step}
                    </Typography>
                  </li>
                ))}
              </ol>

              <div className="flex min-w-0 flex-col gap-2 border-t border-border pt-5 @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
                <Typography variant="small" className="flex items-center gap-2">
                  <IconCode className={cn("size-4", ACCENT)} />
                  Snippet To Paste
                </Typography>
                <div className="flex flex-wrap items-center gap-3 rounded-lg bg-neutral-950 p-3">
                  <pre className="min-w-0 flex-1 basis-60 font-mono @3xl:basis-full text-xs break-all whitespace-pre-wrap text-neutral-50">
                    {PRODUCT_FAQ_SNIPPET}
                  </pre>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="ml-auto"
                    onClick={copy}
                  >
                    <IconCopy data-icon="inline-start" />
                    {copied ? "Copied" : "Copy Snippet"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex gap-3 rounded-lg bg-primary/5 p-3">
              <IconInfoCircle className={cn("size-5 shrink-0", ACCENT)} />
              <Typography variant="muted">
                <span className="font-medium text-foreground">
                  Good to know:
                </span>{" "}
                a product shows its questions only after they are made, which
                happens a short while after it syncs. Products without questions
                show nothing. Questions disappear with the product if you delete
                it.
              </Typography>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
