"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import {
  IconLoader2,
  IconPlugConnected,
  IconPlugOff,
} from "@tabler/icons-react";

import { goToShopify } from "@/components/custom/shopify-oauth-return";
import { StoreTakenDialog } from "@/components/custom/store-taken-dialog";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/access-rules";
import { BADGE_TONE_STYLES } from "@/lib/badge-tones";
import { cn } from "@/lib/utils";
import {
  GetStores,
  SetStoreActive,
  type StoreHolder,
} from "@/redux/api-slice/stores-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/**
 * The selected store when it is deactivated, and its Activate action: a
 * Shopify store goes straight to Shopify to install the app; one active in
 * another account names that account.
 */
function useActivateStore() {
  const dispatch = useAppDispatch();
  const [taken, setTaken] = useState<StoreHolder | null>(null);
  const activating = useAppSelector(
    (state) => state.GetStoresReducer.SetStoreActiveIsLoading,
  );
  const store = useAppSelector((state) => {
    const { selectedStore, GetStoresState } = state.GetStoresReducer;
    return GetStoresState.GetStoresListData.find(
      (item) => item.code === selectedStore && item.is_active === false,
    );
  });

  const activate = async () => {
    if (!store) return;
    const result = await dispatch(
      SetStoreActive({ code: store.code, active: true }),
    );
    if (SetStoreActive.rejected.match(result)) {
      if (result.payload?.holder) setTaken(result.payload.holder);
      return;
    }
    if (result.payload.authorizeUrl) {
      goToShopify(result.payload.authorizeUrl);
      return;
    }
    dispatch(GetStores({}));
  };

  return { store, activating, activate, taken, setTaken };
}

/**
 * A banner over every page while the selected store is deactivated: its
 * chat is off and Django refuses changes to it. The owner can activate it
 * from here.
 */
export function StoreDeactivatedBanner() {
  const { data: session } = useSession();
  const { store, activating, activate, taken, setTaken } = useActivateStore();
  if (!store) return null;

  return (
    <>
      <div
        role="status"
        className={cn(
          "m-4 mb-0 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm",
          BADGE_TONE_STYLES.danger,
        )}
      >
        <IconPlugOff className="size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">
            {store.name} Is Deactivated
          </p>
          <p className="text-xs opacity-90">
            {store.platform === "shopify"
              ? "The StoreSignal app was uninstalled from it on Shopify, so its chat is off. Install the app again to turn the chat back on."
              : "Its chat is off and its pages are view only. Activate it to turn the chat back on."}
          </p>
        </div>
        {can(session?.user, undefined) && (
          <Button
            size="sm"
            variant="outline"
            disabled={activating}
            onClick={activate}
          >
            {activating && <IconLoader2 className="size-4 animate-spin" />}
            Activate Store
          </Button>
        )}
      </div>
      <StoreTakenDialog holder={taken} onClose={() => setTaken(null)} />
    </>
  );
}

/**
 * Live chat's page while the selected store is deactivated: with the app
 * uninstalled there are no chats to answer, so the page says so instead.
 */
export function StoreDeactivated() {
  const { data: session } = useSession();
  const { store, activating, activate, taken, setTaken } = useActivateStore();
  if (!store) return null;
  const isOwner = can(session?.user, undefined);

  return (
    <div className="flex flex-1 flex-col items-center px-4 pt-6 pb-12 sm:pt-12">
      <div className="flex w-full max-w-[560px] flex-col items-center gap-7 text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-destructive/5 sm:size-30">
          <div className="flex size-16 items-center justify-center rounded-full bg-destructive/10 sm:size-22">
            <IconPlugOff
              className="size-6 text-destructive sm:size-8"
              aria-hidden
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <p className="text-xs leading-4 font-semibold tracking-[0.6px] text-destructive uppercase">
            {store.platform === "shopify" ? "App Uninstalled" : "Store Off"}
          </p>
          <h1 className="text-[22px] leading-[30px] font-semibold tracking-[-0.5px] sm:text-3xl sm:leading-[38px]">
            {store.name} Is Deactivated
          </h1>
          <p className="text-sm leading-[22px] text-muted-foreground sm:text-[15px]">
            {store.platform === "shopify"
              ? "The StoreSignal app was uninstalled from it on Shopify, so live chat is off."
              : "Live chat is off while the store is deactivated."}{" "}
            {isOwner
              ? "Activate the store to turn it back on."
              : "Ask your store owner to activate it."}
          </p>
        </div>

        {isOwner && (
          <Button disabled={activating} onClick={activate}>
            {activating ? (
              <IconLoader2 className="size-4 animate-spin" />
            ) : (
              <IconPlugConnected data-icon="inline-start" />
            )}
            Activate Store
          </Button>
        )}
      </div>
      <StoreTakenDialog holder={taken} onClose={() => setTaken(null)} />
    </div>
  );
}
