"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { IconCheck, IconLogout } from "@tabler/icons-react";

import { ONBOARDING_STEPS } from "@/lib/config";
import { shopifyQueryKind } from "@/lib/shopify-install";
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
 *
 * The flow only moves forward: a session read that is a moment behind (a
 * refetch on tab focus) never takes it back a step. When setup ends the
 * drawer slides away instead of vanishing.
 */
export function OnboardingDrawer() {
  const { data: session, status } = useSession();
  const user = session?.user;
  const searchParams = useSearchParams();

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
  const pending = !!(user?.onboarding_pending && user.is_staff);
  // null until the drawer first opens; after that it stays mounted so it
  // can slide away when setup ends. Only a loaded session changes it, so a
  // session re-read in flight never drops the drawer and brings it back.
  const [open, setOpen] = useState<boolean | null>(null);
  if (status === "authenticated" && (pending ? !open : open)) {
    setOpen(pending);
  }

  // The furthest step shown so far. A store connected in this tab counts
  // as done even before the session catches up.
  const [reached, setReached] = useState(0);
  const currentIndex = Math.max(
    reached,
    ONBOARDING_STEPS.findIndex((step) => step.value === user?.onboarding_step),
    CompleteShopifyOauthIsSuccess ? 1 : 0,
  );
  if (currentIndex !== reached) setReached(currentIndex);

  if (open === null) return null;

  const current = ONBOARDING_STEPS[currentIndex].value;
  // The launch and the OAuth return are handled by ShopifyOauthReturn in
  // the layout; this only renders the in-flight state they produce. Their
  // query is on the URL from the first paint, before that starts, so the
  // connect step doesn't flash up on each hop back from Shopify.
  const finishing =
    shopifyQueryKind(searchParams) !== null ||
    StartShopifyOauthIsLoading ||
    CompleteShopifyOauthIsLoading;
  const view =
    finishing && !CompleteShopifyOauthIsSuccess ? "finishing" : current;

  return (
    // Not modal: a modal drawer blocks clicks and typing in the Razorpay
    // checkout of the plan step, which opens outside it. It fills the
    // screen, so nothing behind it can be clicked anyway. (The prop must not
    // change while open: vaul then breaks React's hook order.)
    <Drawer
      open={open}
      dismissible={false}
      repositionInputs={false}
      modal={false}
    >
      <DrawerContent
        className={cn(
          "h-svh rounded-none border-0",
          "data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-svh data-[vaul-drawer-direction=bottom]:rounded-none",
          // Fades in rather than sliding up: each Shopify hop is a full page
          // load, and sliding in every time reads as leaving and coming back.
          // Closing keeps the slide down, revealing the dashboard.
          "data-[state=open]:animate-in! data-[state=open]:fade-in-0 data-[state=open]:duration-300",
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
              "mx-auto flex w-full flex-col gap-6 p-6 transition-[max-width] duration-500 ease-out md:p-10",
              // The plan cards need the room.
              view === "plan" ? "max-w-6xl" : "max-w-3xl",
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

            {/* Centred and on one line, so it stays put while the column
                widens for the plan cards. */}
            <ol className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4">
              {ONBOARDING_STEPS.map((step, index) => {
                const done = index < currentIndex;
                const active = index === currentIndex;
                return (
                  <li
                    key={step.value}
                    className="flex items-center gap-2 whitespace-nowrap"
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-colors duration-300",
                        active &&
                          "border-primary bg-primary text-primary-foreground",
                        done && "border-primary text-primary",
                        !active && !done && "text-muted-foreground",
                      )}
                    >
                      {done ? (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{
                            type: "spring",
                            bounce: 0.3,
                            duration: 0.4,
                          }}
                        >
                          <IconCheck className="size-4" />
                        </motion.span>
                      ) : (
                        index + 1
                      )}
                    </span>
                    <Typography
                      variant={active ? "small" : "muted"}
                      className="text-sm transition-colors duration-300"
                    >
                      {step.label}
                    </Typography>
                  </li>
                );
              })}
            </ol>

            {/* Each step slides in from the right as the last one leaves;
                with reduced motion it only fades. */}
            <MotionConfig reducedMotion="user">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={view}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    transition: { type: "spring", bounce: 0, duration: 0.4 },
                  }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
                  className="flex flex-col gap-6"
                >
                  {view === "finishing" ? (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyMedia>
                          <Spinner />
                        </EmptyMedia>
                        <EmptyTitle>
                          Finishing Your Shopify Connection
                        </EmptyTitle>
                        <EmptyDescription>
                          This takes a few seconds.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  ) : view === "store_setup" ? (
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
                  ) : view === "plan" ? (
                    <Billing
                      title="Choose Your Plan"
                      description="Your first plan starts with a free trial. Cancel before it ends and you pay nothing."
                      onboarding
                    />
                  ) : view === "brand_voice" ? (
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
                </motion.div>
              </AnimatePresence>
            </MotionConfig>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
