"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { IconLoader2, IconPlugOff } from "@tabler/icons-react";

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
 * A banner over every page while the selected store is deactivated: its
 * chat is off and Django refuses changes to it. The owner can activate it
 * from here: a Shopify store goes straight to Shopify to install the app.
 */
export function StoreDeactivatedBanner() {
  const dispatch = useAppDispatch();
  const { data: session } = useSession();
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
  if (!store) return null;

  // Activate the store: a Shopify store comes back by installing the app
  // on Shopify; one active in another account names that account.
  const activate = async () => {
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
