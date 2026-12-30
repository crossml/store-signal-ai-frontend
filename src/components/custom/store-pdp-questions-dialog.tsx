"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { IconCopy, IconExternalLink } from "@tabler/icons-react";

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
import { UpgradeRequired } from "@/components/custom/plan-gate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Typography } from "@/components/ui/typography";
import {
  PRODUCT_FAQ_EDITOR_INSTALL_STEPS,
  PRODUCT_FAQ_INSTALL_STEPS,
  PRODUCT_FAQ_SNIPPET,
  PRODUCT_FAQ_WOOCOMMERCE_INSTALL_STEPS,
  STORE_PLATFORMS,
} from "@/lib/config";
import { useStorePlan } from "@/hooks/use-plan-feature";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { FetchWidgetScript } from "@/redux/api-slice/stores-slice";
import {
  FetchStoreProductFaqSetting,
  UpdateStoreProductFaqSetting,
} from "@/redux/api-slice/store-settings-slice";
import type { StoreListItem } from "@/redux/api-slice/stores-slice";

/**
 * "PDP Questions" from a row on Settings → Stores: the on/off switch for the
 * store's product page questions, and the one snippet to paste in the theme.
 * Works on Shopify stores only for now.
 */
export function StorePdpQuestionsDialog({
  store,
  onOpenChange,
}: {
  /** The store to set up; null keeps the dialog closed. */
  store: StoreListItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const dispatch = useAppDispatch();
  const {
    FetchStoreProductFaqSettingData: setting,
    FetchStoreProductFaqSettingIsLoading: loading,
  } = useAppSelector(
    (state) => state.GetStoreSettingsReducer.FetchStoreProductFaqSettingState,
  );
  const { UpdateStoreProductFaqSettingIsLoading: saving } = useAppSelector(
    (state) => state.GetStoreSettingsReducer.UpdateStoreProductFaqSettingState,
  );
  const { FetchWidgetScriptData: widgetScript, FetchWidgetScriptIsLoading } =
    useAppSelector((state) => state.GetStoresReducer.FetchWidgetScriptState);
  const [copied, setCopied] = useState(false);
  // The value the merchant picked on the switch, held until they confirm it.
  const [pendingEnabled, setPendingEnabled] = useState<boolean | null>(null);

  const storeCode = store?.code ?? "";
  // PDP questions come with Pro, Business and Enterprise (user, 2026-12-10).
  // Unknown counts as included; Django refuses the calls anyway.
  const included =
    useStorePlan(storeCode)?.plan_features?.pdp_questions ?? true;
  useEffect(() => {
    if (storeCode && included) {
      dispatch(FetchStoreProductFaqSetting(storeCode));
      // Its theme editor link tells where the store's admin is.
      dispatch(FetchWidgetScript(storeCode));
    }
  }, [dispatch, storeCode, included]);

  // The saved setting may still be the previous store's while this one loads.
  const current = setting?.code === storeCode ? setting : null;
  const isWooCommerce = current?.platform === "woocommerce";
  const supported = current?.platform === "shopify" || isWooCommerce;
  const platform = STORE_PLATFORMS.find((p) => p.value === current?.platform);
  const enabled = Boolean(current?.is_product_faq_enabled);

  // The product page in the theme editor, for stores on the StoreSignal
  // Shopify app (their widget link comes from the same admin address).
  const themeEditorUrl = (() => {
    if (FetchWidgetScriptIsLoading || !widgetScript?.embed_url) return null;
    try {
      return `${new URL(widgetScript.embed_url).origin}/admin/themes/current/editor?template=product`;
    } catch {
      return null;
    }
  })();

  const confirmToggle = async () => {
    if (!storeCode || pendingEnabled === null) return;
    // The thunk shows the success or error toast and keeps the saved value.
    const result = await dispatch(
      UpdateStoreProductFaqSetting({ storeCode, isEnabled: pendingEnabled }),
    );
    setPendingEnabled(null);
    // Saved: close the modal too. On an error it stays open to try again.
    if (UpdateStoreProductFaqSetting.fulfilled.match(result)) {
      onOpenChange(false);
    }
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

  return (
    <>
      <Dialog open={Boolean(store)} onOpenChange={onOpenChange}>
        {/* Capped to the screen: the header stays and only the body scrolls. */}
        <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>PDP Questions</DialogTitle>
            <DialogDescription>
              Show a few questions on each product page. A tap opens the chat
              with the answer.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto">
            {!included ? (
              <UpgradeRequired
                feature="pdp_questions"
                compact
                storeCode={storeCode}
              />
            ) : loading && !current ? (
              <LoadingState label="Loading PDP Questions…" />
            ) : !current ? (
              <Typography variant="muted">
                Couldn&apos;t load this store&apos;s setting. Close and try
                again.
              </Typography>
            ) : !supported ? (
              <Typography variant="muted">
                PDP questions don&apos;t work on {current.name}&apos;s platform
                yet.
              </Typography>
            ) : (
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <Typography variant="small">
                    Show questions on {current.name}&apos;s product pages
                  </Typography>
                  <div className="flex items-center gap-2">
                    {saving && <Spinner />}
                    <Typography variant="small">
                      {enabled ? "On" : "Off"}
                    </Typography>
                    <Switch
                      checked={enabled}
                      disabled={saving}
                      onCheckedChange={setPendingEnabled}
                      aria-label="Show questions on product pages"
                    />
                  </div>
                </div>

                {/* Laid out like Install Widget: store row with its buttons,
                    the numbered steps, then the snippet. */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {platform && (
                      <Image
                        src={platform.icon}
                        alt=""
                        width={20}
                        height={20}
                        className="size-5 object-contain"
                      />
                    )}
                    <Typography variant="small">{current.name}</Typography>
                    <Typography variant="muted" className="text-xs">
                      {platform?.label ?? current.platform} · {current.code}
                    </Typography>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {themeEditorUrl && (
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={themeEditorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <IconExternalLink data-icon="inline-start" />
                          Open Theme Editor
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/50 p-3">
                  <Typography variant="small">How To Install</Typography>
                  <ol className="flex flex-col gap-1.5">
                    {(isWooCommerce
                      ? PRODUCT_FAQ_WOOCOMMERCE_INSTALL_STEPS
                      : themeEditorUrl
                        ? PRODUCT_FAQ_EDITOR_INSTALL_STEPS
                        : PRODUCT_FAQ_INSTALL_STEPS
                    ).map((step, index) => (
                      <li key={step} className="flex items-start gap-2">
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
                          {index + 1}
                        </span>
                        <Typography variant="muted" className="text-sm">
                          {step}
                        </Typography>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-md bg-neutral-950 p-3">
                  <pre className="min-w-0 flex-1 basis-60 overflow-auto font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-neutral-50">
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

                <Typography variant="muted">
                  A product shows questions only after they are made, a short
                  while after it syncs.
                </Typography>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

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
                ? `Questions will show on ${current?.name ?? "this store"}'s product pages wherever the snippet is installed.`
                : `Questions will be hidden on ${current?.name ?? "this store"}'s product pages. The snippet stays installed, so you can turn them back on anytime.`}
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
    </>
  );
}
