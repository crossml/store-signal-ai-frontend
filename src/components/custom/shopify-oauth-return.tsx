"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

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
import { ShopifyConnectProgress } from "@/components/custom/shopify-connect-progress";
import { StoreTakenDialog } from "@/components/custom/store-taken-dialog";
import { Spinner } from "@/components/ui/spinner";
import { can } from "@/lib/access-rules";
import {
  SHOPIFY_INSTALL_FROM_SETTINGS_KEY,
  SHOPIFY_OAUTH_PENDING_KEY,
} from "@/lib/config";
import {
  forgetLaunch,
  rememberLaunch,
  shopifyQueryKind,
  takeRememberedLaunch,
} from "@/lib/shopify-install";
import { useAppDispatch } from "@/redux/hooks";
import {
  CompleteShopifyOauth,
  resetStartShopifyOauth,
  StartShopifyOauth,
} from "@/redux/api-slice/onboarding-slice";
import { GetStores, type StoreHolder } from "@/redux/api-slice/stores-slice";

/** Leave for Shopify's authorize page, noting we did. */
export function goToShopify(authorizeUrl: string) {
  // The app is already installed, so Shopify answers the authorize hop
  // straight away with a code and the return below runs.
  sessionStorage.setItem(SHOPIFY_OAUTH_PENDING_KEY, "1");
  window.location.assign(authorizeUrl);
}

/** Whether the page was opened with a Shopify query (launch or return). */
function hasShopifyQuery() {
  return shopifyQueryKind(new URLSearchParams(window.location.search)) !== null;
}

/**
 * Runs the Shopify connect from anywhere in the app, in two hops:
 * 1. Launch: after the app install (or when it's opened from the Shopify
 *    admin) Shopify opens our app URL with a signed shop/timestamp/hmac.
 *    This sends that query to the backend, which verifies it and returns
 *    Shopify's authorize URL; the browser goes there. A store already live
 *    on the public app gets no URL and the user just stays here.
 *    Only users who manage setup may connect, and a connect the user didn't
 *    start in this tab (onboarding or Settings) is confirmed first, so
 *    opening a client's Shopify admin can't silently connect their store
 *    to this workspace. A launch whose session ran out mid-request is kept
 *    and resumed here after the user logs in again.
 * 2. Return: Shopify sends the browser back with code/shop/state/hmac. This
 *    forwards that query to the backend callback (which only accepts the
 *    user who started the connect), then refreshes the session and stores.
 * Both strip their query from the URL. A store active in another account
 * is not connected: a dialog names that account instead (after the confirm,
 * when one is asked). Also tells the user when they come
 * back from Shopify without finishing. Mounted in MainLayout — NOT in the
 * onboarding drawer — because connecting another store from Settings →
 * Stores comes back here too, long after onboarding is over.
 */
export function ShopifyOauthReturn() {
  const dispatch = useAppDispatch();
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [confirm, setConfirm] = useState<{
    shop: string;
    authorizeUrl: string | null;
    // Set when the store is active in another account.
    holder: StoreHolder | null;
  } | null>(null);
  // The other account the store is active in, shown in its own dialog.
  const [taken, setTaken] = useState<StoreHolder | null>(null);
  // Separate from `confirm`, so the title keeps the shop while it closes.
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Set when the user confirms: the page is leaving for Shopify, so closing
  // the dialog must not reset the "Finishing" state.
  const leaving = useRef(false);
  // Connect clicked: the dialog stays up with a spinner until the browser
  // has left for Shopify, so the click visibly did something.
  const [connecting, setConnecting] = useState(false);

  const search = searchParams?.toString() ?? "";
  const kind = shopifyQueryKind(searchParams);
  // The `state` is single-use server-side, so the callback must fire once —
  // not again on a re-render, and not on a refresh (hence the URL rewrite).
  const handled = useRef(false);
  useEffect(() => {
    // Wait for the session: the permission check below needs it.
    if (handled.current || status !== "authenticated") return;
    const userId = session?.user?.user_id ?? null;
    if (session?.error) {
      // Its refresh failed, so SessionGuard is signing the user out. Keep a
      // launch, as it is, to resume once this same user logs in again.
      if (kind === "launch") {
        rememberLaunch({
          search,
          startedHere: !!sessionStorage.getItem(SHOPIFY_OAUTH_PENDING_KEY),
          fromSettings: !!sessionStorage.getItem(
            SHOPIFY_INSTALL_FROM_SETTINGS_KEY,
          ),
          userId,
        });
        sessionStorage.removeItem(SHOPIFY_OAUTH_PENDING_KEY);
        sessionStorage.removeItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY);
      }
      return;
    }
    // A launch kept when the session ran out mid-connect, resumed now that
    // the same user is back, as it was: confirm still asked if it was then.
    const remembered = kind ? null : takeRememberedLaunch(userId);
    if (!kind && !remembered) return;
    handled.current = true;
    const launchSearch = remembered?.search ?? search;
    // Read before clearing: the install started in this tab.
    const startedHere = remembered
      ? remembered.startedHere
      : !!sessionStorage.getItem(SHOPIFY_OAUTH_PENDING_KEY);
    sessionStorage.removeItem(SHOPIFY_OAUTH_PENDING_KEY);
    if (kind) router.replace(pathname ?? "/");

    if (kind !== "return") {
      // Read once: the flag only describes the install that just finished.
      const fromSettings = remembered
        ? remembered.fromSettings
        : !!sessionStorage.getItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY);
      sessionStorage.removeItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY);
      if (!can(session?.user, "setup", { write: true })) {
        toast.info("Only workspace owners and managers can connect a store", {
          description:
            "Ask your workspace owner to open StoreSignal from Shopify.",
        });
        return;
      }
      // Kept in case the session runs out mid-request: it is resumed here
      // after the user logs in again.
      rememberLaunch({
        search: launchSearch,
        startedHere,
        fromSettings,
        userId,
      });
      dispatch(
        StartShopifyOauth({
          // Every param Shopify signed, forwarded untouched for its HMAC.
          launch: Object.fromEntries(new URLSearchParams(launchSearch)),
          redirectToSetting: fromSettings,
        }),
      ).then((result) => {
        let authorizeUrl: string | null = null;
        let holder: StoreHolder | null = null;
        if (StartShopifyOauth.rejected.match(result)) {
          if (result.payload?.status !== 401) forgetLaunch();
          // Active in another account: the flow goes on as usual (the
          // confirm is still asked), then names that account.
          holder = result.payload?.holder ?? null;
          if (!holder) return;
        } else {
          forgetLaunch();
          authorizeUrl = result.payload.authorize_url;
        }
        if (!authorizeUrl && !holder) {
          // Already live on the public app. Opened from the Shopify admin,
          // the user just stays here; from Settings → Connect Store, take
          // them back there, where the store shows as connected.
          if (fromSettings) router.replace("/settings/store");
          return;
        }
        // The owner finishing onboarding just installed the app themselves.
        const onboarding =
          session?.user?.onboarding_pending && session?.user?.is_staff;
        if (startedHere || fromSettings || onboarding) {
          if (holder) setTaken(holder);
          else if (authorizeUrl) goToShopify(authorizeUrl);
          return;
        }
        setConfirm({
          shop:
            holder?.store_name ||
            new URLSearchParams(launchSearch).get("shop") ||
            "this store",
          authorizeUrl,
          holder,
        });
        setConfirmOpen(true);
      });
      return;
    }

    dispatch(CompleteShopifyOauth(search)).then((result) => {
      if (CompleteShopifyOauth.fulfilled.match(result)) {
        // A reinstall: Shopify asks the owner to approve the store's plan
        // again, then sends them back to Billing.
        if (result.payload.plan_approval_url) {
          window.location.assign(result.payload.plan_approval_url);
          return;
        }
        // Session first (onboarding step / accessible stores), then the
        // switcher's list so the new store shows up without a reload.
        update();
        dispatch(GetStores({}));
        return;
      }
      // Became active in another account while the user was on Shopify.
      const holder = (result.payload as { holder?: StoreHolder } | undefined)
        ?.holder;
      if (holder) setTaken(holder);
    });
  }, [kind, search, pathname, status, session?.error]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back from Shopify without its params: the user left the install or
  // the authorize page without finishing. A Back either reloads the page
  // (checked on mount) or restores it from the back/forward cache
  // (`persisted`), spinner and all. A page opened WITH Shopify's params is
  // a real return: the effect above handles it (once the session has
  // loaded), so the flag is left for it.
  useEffect(() => {
    const cameBack = () => {
      if (!sessionStorage.getItem(SHOPIFY_OAUTH_PENDING_KEY)) return;
      sessionStorage.removeItem(SHOPIFY_OAUTH_PENDING_KEY);
      sessionStorage.removeItem(SHOPIFY_INSTALL_FROM_SETTINGS_KEY);
      // No message: leaving Shopify early is the user's choice, and the
      // page already shows the store as not connected.
      dispatch(resetStartShopifyOauth());
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      // Back from Shopify's page without finishing: no spinner left behind.
      setConnecting(false);
      setConfirmOpen(false);
      cameBack();
    };
    if (!hasShopifyQuery()) cameBack();
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [dispatch]);

  return (
    <>
      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (open) return;
          setConfirmOpen(false);
          if (!leaving.current) dispatch(resetStartShopifyOauth());
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-all">
              Connect {confirm?.shop}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This Shopify store will be connected to the StoreSignal workspace
              you are logged in to. Its products, orders and customers will be
              read by this workspace.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={connecting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={connecting}
              onClick={(event) => {
                if (!confirm) return;
                if (confirm.holder) {
                  setTaken(confirm.holder);
                  return;
                }
                if (!confirm.authorizeUrl) return;
                // Stays open while the browser leaves for Shopify.
                event.preventDefault();
                setConnecting(true);
                leaving.current = true;
                goToShopify(confirm.authorizeUrl);
              }}
            >
              {connecting && <Spinner className="size-4" />}
              {connecting ? "Connecting" : "Connect"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Back from Shopify on any page: the connect's progress. */}
      <ShopifyConnectProgress />
      <StoreTakenDialog holder={taken} onClose={() => setTaken(null)} />
    </>
  );
}
