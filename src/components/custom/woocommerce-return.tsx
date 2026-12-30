"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { useAppDispatch } from "@/redux/hooks";
import { FinishWooCommerceOauth } from "@/redux/api-slice/onboarding-slice";
import { GetStores } from "@/redux/api-slice/stores-slice";

/**
 * Finishes a WooCommerce connect, on whichever page the store sends the
 * browser back to (onboarding or Settings → Stores), with `woocommerce=1`,
 * `success` and our own state as `user_id`. The store has sent its key to the
 * backend by then, so this only asks how it went and shows the new store.
 * Mounted in MainLayout, like ShopifyOauthReturn.
 */
export function WooCommerceReturn() {
  const dispatch = useAppDispatch();
  const { status, update } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const returned = searchParams?.get("woocommerce") === "1";
  const approved = searchParams?.get("success") === "1";
  const state = searchParams?.get("user_id") ?? "";
  // Once: not again on a re-render, nor on a refresh (hence the URL rewrite).
  const handled = useRef(false);

  useEffect(() => {
    if (!returned || handled.current || status !== "authenticated") return;
    handled.current = true;
    router.replace(pathname ?? "/");
    if (!approved || !state) {
      toast.info("Your store wasn't connected", {
        description: "Choose Approve on your store's page to connect it.",
      });
      return;
    }
    dispatch(FinishWooCommerceOauth(state)).then((result) => {
      if (!FinishWooCommerceOauth.fulfilled.match(result)) return;
      // Session first (onboarding step / accessible stores), then the
      // switcher's list so the new store shows up without a reload.
      update();
      dispatch(GetStores({}));
    });
  }, [returned, approved, state, status, pathname, router, dispatch, update]);

  return null;
}
