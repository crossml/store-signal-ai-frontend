"use client";

import { signOut, useSession } from "next-auth/react";
import { IconCheck, IconLogout } from "@tabler/icons-react";

import { ONBOARDING_STEPS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hooks";
import Billing from "@/clients/billing";
import { GoLiveCard } from "@/components/custom/go-live-card";
import { OnboardingBrandVoiceCard } from "@/components/custom/onboarding-brand-voice-card";
import { StoreSetupForm } from "@/components/custom/store-setup-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";

/**
 * Full-page, non-dismissible drawer shown while the session user still has
 * onboarding to finish. Which step renders comes from the session, so a
 * refresh lands on the right one.
 *
 * It also closes the Shopify OAuth loop: Shopify redirects the browser back
 * to this app with code/shop/state/hmac, the drawer forwards that query to
 * the backend callback, then strips it from the URL and refreshes the
 * session so `onboarding_step` advances without a re-login.
 */
export function OnboardingDrawer() {
  const { data: session } = useSession();
  const user = session?.user;

  const {
    CompleteShopifyOauthIsLoading,
    CompleteShopifyOauthIsSuccess,
    CompleteShopifyOauthData: connected,
  } = useAppSelector(
    (state) => state.GetOnboardingReducer.CompleteShopifyOauthState,
  );
  // True from Shopify's post-install launch until the browser leaves for
  // Shopify's authorize hop (it stays on through the redirect).
  const { StartShopifyOauthIsLoading } = useAppSelector(
    (state) => state.GetOnboardingReducer.StartShopifyOauthState,
  );

  // Onboarding is the company admin's job; its endpoints are admin-only.
  if (!user?.onboarding_pending || !user.is_staff) return null;

  const sessionIndex = Math.max(
    0,
    ONBOARDING_STEPS.findIndex((step) => step.value === user.onboarding_step),
  );
  // A store connected in this tab counts as done even before the session
  // catches up.
  const currentIndex = CompleteShopifyOauthIsSuccess
    ? Math.max(sessionIndex, 1)
    : sessionIndex;
  const current = ONBOARDING_STEPS[currentIndex].value;
  // The launch and the OAuth return are handled by ShopifyOauthReturn in
  // the layout; this only renders the in-flight state they produce.
  const finishing = StartShopifyOauthIsLoading || CompleteShopifyOauthIsLoading;

  return (
    // Not modal: a modal drawer blocks clicks and typing in the Razorpay
    // checkout of the plan step, which opens outside it. It fills the
    // screen, so nothing behind it can be clicked anyway. (The prop must not
    // change while open: vaul then breaks React's hook order.)
    <Drawer open dismissible={false} repositionInputs={false} modal={false}>
      <DrawerContent
        className={cn(
          "h-svh rounded-none border-0",
          "data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-svh data-[vaul-drawer-direction=bottom]:rounded-none",
        )}
      >
        {/* The drawer can't be dismissed, so this is the only way out. */}
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-4 right-4"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <IconLogout data-icon="inline-start" />
          Log Out
        </Button>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={cn(
              "mx-auto flex w-full flex-col gap-6 p-6 md:p-10",
              // The plan cards need the room.
              current === "plan" ? "max-w-6xl" : "max-w-3xl",
            )}
          >
            <DrawerHeader className="p-0">
              <DrawerTitle>
                <Typography variant="h1" as="span">
                  Set Up Your Workspace
                </Typography>
              </DrawerTitle>
              <DrawerDescription>
                A couple of steps before StoreSignal can start working on your
                store.
              </DrawerDescription>
            </DrawerHeader>

            <ol className="flex flex-col gap-2 sm:flex-row sm:gap-6">
              {ONBOARDING_STEPS.map((step, index) => {
                const done = index < currentIndex;
                const active = index === currentIndex;
                return (
                  <li key={step.value} className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                        active &&
                          "border-primary bg-primary text-primary-foreground",
                        done && "border-primary text-primary",
                        !active && !done && "text-muted-foreground",
                      )}
                    >
                      {done ? <IconCheck className="size-4" /> : index + 1}
                    </span>
                    <Typography
                      variant={active ? "small" : "muted"}
                      className="text-sm"
                    >
                      {step.label}
                    </Typography>
                  </li>
                );
              })}
            </ol>

            {finishing && !CompleteShopifyOauthIsSuccess ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia>
                    <Spinner />
                  </EmptyMedia>
                  <EmptyTitle>Finishing Your Shopify Connection</EmptyTitle>
                  <EmptyDescription>
                    Exchanging the authorization with Shopify and subscribing to
                    store updates. This takes a few seconds.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : current === "store_setup" ? (
              <Card>
                <CardHeader>
                  <CardTitle>Connect The Store</CardTitle>
                  <CardDescription>
                    Install the StoreSignal app on your Shopify store.
                    {/* Custom store: , or add any other store by its website address. */}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <StoreSetupForm />
                </CardContent>
              </Card>
            ) : current === "plan" ? (
              <Billing
                title="Choose Your Plan"
                description="Your first plan starts with a free trial. Cancel before it ends and you pay nothing."
                onboarding
              />
            ) : current === "brand_voice" ? (
              <OnboardingBrandVoiceCard />
            ) : (
              <>
                {connected &&
                  Object.keys(connected.webhooks.failed).length > 0 && (
                    <Typography variant="muted" className="text-sm">
                      {connected.store_name} is connected, but some store
                      updates couldn&apos;t be subscribed:{" "}
                      {Object.entries(connected.webhooks.failed)
                        .map(([topic, reason]) => `${topic} (${reason})`)
                        .join(", ")}
                      . Reconnecting the store retries them.
                    </Typography>
                  )}
                <GoLiveCard />
              </>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
