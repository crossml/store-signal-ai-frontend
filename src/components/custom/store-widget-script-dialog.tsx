"use client";

import { useEffect } from "react";

import { LoadingState } from "@/components/custom/loading-state";
import { StoreSnippet } from "@/components/custom/go-live-card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchWidgetScript,
  type StoreListItem,
} from "@/redux/api-slice/stores-slice";

/**
 * "Get widget script" from a row on Settings → Stores: fetches the store's
 * widget key (and theme editor link, for stores on the StoreSignal Shopify
 * app) and shows the same install steps the onboarding go-live step uses.
 */
export function StoreWidgetScriptDialog({
  store,
  onOpenChange,
}: {
  /** The store whose script to show; null keeps the dialog closed. */
  store: StoreListItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const dispatch = useAppDispatch();
  const { FetchWidgetScriptData, FetchWidgetScriptIsLoading } = useAppSelector(
    (state) => state.GetStoresReducer.FetchWidgetScriptState,
  );

  const storeCode = store?.code ?? "";
  useEffect(() => {
    if (storeCode) dispatch(FetchWidgetScript(storeCode));
  }, [dispatch, storeCode]);

  return (
    <Dialog open={Boolean(store)} onOpenChange={onOpenChange}>
      {/* Capped to the screen, with the header fixed and only the body
          scrolling — the snippet is taller than a laptop viewport, which
          pushed the close button and the end of the code off screen. */}
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Install The Widget</DialogTitle>
          <DialogDescription>
            Add the chat widget to the storefront so it loads.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto">
          {FetchWidgetScriptIsLoading || !store ? (
            <LoadingState label="Loading install steps…" />
          ) : FetchWidgetScriptData ? (
            <StoreSnippet
              store={{
                code: store.code,
                name: store.name,
                platform: store.platform ?? "",
                widget_key: FetchWidgetScriptData.widget_key,
                embed_url: FetchWidgetScriptData.embed_url,
              }}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
