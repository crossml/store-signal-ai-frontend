"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { IconCheck, IconCopy, IconExternalLink } from "@tabler/icons-react";

import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { STORE_PLATFORMS, WIDGET_INSTALL_STEPS } from "@/lib/config";
import { widgetSnippet } from "@/lib/helpers";
import { useAdvanceOnboarding } from "@/hooks/use-advance-onboarding";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchOnboardingStatus,
  type OnboardingStore,
} from "@/redux/api-slice/onboarding-slice";
import { FetchWidgetStatus } from "@/redux/api-slice/stores-slice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";

/**
 * Go-live step: how to add the widget to every connected store — the theme
 * editor link for stores on the StoreSignal Shopify app, the embed tag to
 * paste for the rest. Either button moves onboarding on to brand voice.
 */
export function GoLiveCard() {
  const dispatch = useAppDispatch();
  const advance = useAdvanceOnboarding();
  const { FetchOnboardingStatusData: status, FetchOnboardingStatusIsLoading } =
    useAppSelector(
      (state) => state.GetOnboardingReducer.FetchOnboardingStatusState,
    );
  const { UpdateOnboardingStepIsLoading } = useAppSelector(
    (state) => state.GetOnboardingReducer.UpdateOnboardingStepState,
  );
  const [pressed, setPressed] = useState<"added" | "skip" | null>(null);
  const widgetLive = useAppSelector(
    (state) => state.GetStoresReducer.WidgetLive,
  );

  useEffect(() => {
    dispatch(FetchOnboardingStatus());
  }, [dispatch]);

  const stores = status?.stores ?? [];
  // Every store's widget seen live: no need to say "I've added it".
  const allLive =
    stores.length > 0 && stores.every((store) => widgetLive[store.code]);

  const next = async (button: "added" | "skip") => {
    setPressed(button);
    await advance("brand_voice");
    setPressed(null);
  };

  return (
    <Card className="flex max-h-[calc(100svh-12rem)] flex-col overflow-hidden">
      <CardHeader className="shrink-0">
        <CardTitle>Install The Widget</CardTitle>
        <CardDescription>
          Add the chat widget to each store with the steps below, then continue.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
        {FetchOnboardingStatusIsLoading || !status ? (
          <Skeleton className="h-36 w-full" />
        ) : stores.length === 0 ? (
          <Typography variant="muted">
            No connected store yet. Refresh in a moment.
          </Typography>
        ) : (
          stores.map((store) => <StoreSnippet key={store.code} store={store} />)
        )}
      </CardContent>
      <CardFooter className="flex shrink-0 flex-wrap items-center gap-2 border-t bg-background">
        <Button
          disabled={stores.length === 0 || UpdateOnboardingStepIsLoading}
          onClick={() => next("added")}
        >
          {pressed === "added" ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <IconCheck data-icon="inline-start" />
          )}
          {allLive ? "Continue" : <>I&apos;ve Added It</>}
        </Button>
        <Button
          variant="ghost"
          disabled={UpdateOnboardingStepIsLoading}
          onClick={() => next("skip")}
        >
          {pressed === "skip" && <Spinner data-icon="inline-start" />}
          Skip For Now
        </Button>
      </CardFooter>
    </Card>
  );
}

/** One store's install steps: the theme editor link when the store is on the
    StoreSignal Shopify app (its embed is already there, just switched off),
    else the embed tag with a copy button. Shared with Settings → Stores'
    "Install Widget" dialog. */
export function StoreSnippet({ store }: { store: OnboardingStore }) {
  const dispatch = useAppDispatch();
  const [copied, setCopied] = useState(false);
  const live = useAppSelector(
    (state) => state.GetStoresReducer.WidgetLive[store.code],
  );

  // The chat is switched on in another tab (Shopify's theme editor), so
  // check again when the merchant comes back to this one.
  useEffect(() => {
    const check = () => void dispatch(FetchWidgetStatus(store.code));
    check();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [dispatch, store.code]);
  const platform = STORE_PLATFORMS.find((p) => p.value === store.platform);
  const snippet = widgetSnippet(store.widget_key, store.platform);
  const steps = store.embed_url
    ? WIDGET_INSTALL_STEPS.shopifyEmbed
    : store.platform === "shopify"
      ? WIDGET_INSTALL_STEPS.shopify
      : store.platform === "woocommerce"
        ? WIDGET_INSTALL_STEPS.woocommerce
        : WIDGET_INSTALL_STEPS.default;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      toast.success(`Snippet for ${store.name} copied`);
    } catch {
      toast.error("Couldn't copy", {
        description: "Select the snippet and copy it manually.",
      });
    }
  };

  return (
    // min-w-0: as a grid/flex child its minimum is otherwise the snippet's
    // full width, which blows the dialog open instead of letting the <pre>
    // scroll.
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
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
          <Typography variant="small">{store.name}</Typography>
          <Typography variant="muted" className="text-xs">
            {platform?.label ?? store.platform} · {store.code}
          </Typography>
          <WidgetLiveBadge live={live} />
        </div>
        {store.embed_url ? (
          <Button asChild variant="outline" size="sm">
            <a href={store.embed_url} target="_blank" rel="noopener noreferrer">
              <IconExternalLink data-icon="inline-start" />
              Open Theme Editor
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={copy}>
            <IconCopy data-icon="inline-start" />
            {copied ? "Copied" : "Copy Snippet"}
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/50 p-3">
        <Typography variant="small">How To Install</Typography>
        <ol className="flex flex-col gap-1.5">
          {steps.map((step, index) => (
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
      {!store.embed_url && (
        <pre
          className="max-h-100 overflow-auto rounded-md bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-50"
          // The drawer's scroll lock reads shift+wheel as vertical (on Linux and
          // Windows it arrives as deltaY with no deltaX) and cancels it, so the
          // sideways scroll is done here by hand.
          onWheel={(event) => {
            if (event.shiftKey && !event.deltaX) {
              event.currentTarget.scrollLeft += event.deltaY;
            }
          }}
        >
          {snippet}
        </pre>
      )}
    </div>
  );
}

/** Live / not on yet / checking; nothing when it can't be told. */
function WidgetLiveBadge({ live }: { live: boolean | null | undefined }) {
  if (live === null) return null;
  const [tone, label] =
    live === undefined
      ? (["neutral", "Checking…"] as const)
      : live
        ? (["success", "Live"] as const)
        : (["warning", "Not on yet"] as const);
  return (
    <Badge variant="outline" role="status" className={BADGE_TONE_STYLES[tone]}>
      {label}
    </Badge>
  );
}
