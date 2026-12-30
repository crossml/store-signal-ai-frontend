"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import type { OnChangeFn, PaginationState } from "@tanstack/react-table";
import { toast } from "sonner";
import { IconExternalLink, IconPlus } from "@tabler/icons-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StoreSetupForm } from "@/components/custom/store-setup-form";
import { DataTable } from "@/components/custom/data-table";
import { PAGE_SIZE_OPTIONS } from "@/components/custom/threads-data-table-pagination";
import { SearchInput } from "@/components/custom/search-input";
import { StoreAllowedIpsDrawer } from "@/components/custom/store-allowed-ips-drawer";
import { StorePdpQuestionsDialog } from "@/components/custom/store-pdp-questions-dialog";
import { StoreWidgetScriptDialog } from "@/components/custom/store-widget-script-dialog";
import { getStoreColumns } from "@/components/custom/stores-columns";
import { goToShopify } from "@/components/custom/shopify-oauth-return";
import { StoreTakenDialog } from "@/components/custom/store-taken-dialog";
import { can } from "@/lib/access-rules";
import { CONNECT_STORE_DESCRIPTION } from "@/lib/config";
import { useOnReturn } from "@/hooks/use-on-return";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  FetchStoresList,
  GetStores,
  SetStoreActive,
  setSelectedStore,
  type StoreHolder,
  type StoreListItem,
} from "@/redux/api-slice/stores-slice";

const hasEnteredData = (root: HTMLElement | null) =>
  Array.from(
    root?.querySelectorAll<HTMLInputElement>(
      "input:not([type=radio]):not([type=checkbox])",
    ) ?? [],
  ).some((input) => input.value.trim() !== "");

/**
 * Open a store's Apps page on Shopify, where the StoreSignal app is
 * uninstalled: in `tab` (opened on the click), or here if the browser
 * refused that tab.
 */
function openUninstallPage(url: string, tab: Window | null) {
  if (!tab || tab.closed) {
    window.location.assign(url);
    return;
  }
  // Shopify's page gets no handle back to the portal.
  tab.opener = null;
  tab.location.href = url;
}

export default function SettingsStore() {
  const dispatch = useAppDispatch();
  const { data: session } = useSession();
  // Owner only, like the backend.
  const canChangeStatus = can(session?.user, undefined);
  const selectedStore = useAppSelector(
    (state) => state.GetStoresReducer.selectedStore,
  );
  const { FetchStoresListData, FetchStoresListIsLoading } = useAppSelector(
    (state) => state.GetStoresReducer.FetchStoresListState,
  );
  const SetStoreActiveIsLoading = useAppSelector(
    (state) => state.GetStoresReducer.SetStoreActiveIsLoading,
  );

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  // The smallest entry in the shared pagination bar's options — anything
  // else leaves its "Rows per page" select showing no value.
  const [limit, setLimit] = useState(PAGE_SIZE_OPTIONS[0]);

  const [connectOpen, setConnectOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const connectRef = useRef<HTMLDivElement>(null);
  // Set just before the connect itself sends the browser to the store.
  const redirectingRef = useRef(false);
  const [ipsTarget, setIpsTarget] = useState<StoreListItem | null>(null);
  const [scriptTarget, setScriptTarget] = useState<StoreListItem | null>(null);
  const [pdpTarget, setPdpTarget] = useState<StoreListItem | null>(null);
  const [deactivateTarget, setDeactivateTarget] =
    useState<StoreListItem | null>(null);
  // The other account a store being activated is active in.
  const [taken, setTaken] = useState<StoreHolder | null>(null);
  // A Shopify store is deactivated by uninstalling the app on Shopify.
  const deactivateShopify = deactivateTarget?.platform === "shopify";

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    if (!connectOpen) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      // The connect is leaving on purpose. Only this once: the Back button can
      // restore this page as it was.
      if (redirectingRef.current) {
        redirectingRef.current = false;
        return;
      }
      if (!hasEnteredData(connectRef.current)) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [connectOpen]);

  const requestCloseConnect = () => {
    if (hasEnteredData(connectRef.current)) {
      setDiscardDialogOpen(true);
      return;
    }
    setConnectOpen(false);
  };

  // Shopify's OAuth return lands on this page while the callback is still
  // creating the store, so the mount fetch can race it; refetch again once
  // the layout's return handler reports success.
  const shopifyConnected = useAppSelector(
    (state) =>
      state.GetOnboardingReducer.CompleteShopifyOauthState
        .CompleteShopifyOauthIsSuccess,
  );

  const request = useMemo(
    () => ({ searchvalue: debouncedSearch, page, limit }),
    [debouncedSearch, page, limit],
  );
  useEffect(() => {
    dispatch(FetchStoresList(request));
  }, [dispatch, request, shopifyConnected]);

  const pagination: PaginationState = { pageIndex: page - 1, pageSize: limit };
  const handlePaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const next = typeof updater === "function" ? updater(pagination) : updater;
    setPage(next.pageIndex + 1);
    setLimit(next.pageSize);
  };

  const handleSelect = (store: StoreListItem) => {
    dispatch(setSelectedStore(store.code));
    toast.success("Store switched", {
      description: `The dashboard is now working on ${store.name}.`,
    });
  };

  const refreshTable = useCallback(() => {
    dispatch(FetchStoresList({ ...request, silent: true }));
  }, [dispatch, request]);

  // Deactivate or activate a store, then show it in both lists. A Shopify
  // store goes through Shopify both ways: it comes back through Shopify's
  // approval, and it is deactivated by uninstalling the app on Shopify (in
  // `shopifyTab`, opened on the click so the browser doesn't block it). One
  // active in another account names that account.
  const changeStatus = async (
    store: StoreListItem,
    active: boolean,
    shopifyTab: Window | null = null,
  ) => {
    const result = await dispatch(SetStoreActive({ code: store.code, active }));
    if (SetStoreActive.rejected.match(result)) {
      shopifyTab?.close();
      if (result.payload?.holder) setTaken(result.payload.holder);
      return;
    }
    setDeactivateTarget(null);
    if (result.payload.authorizeUrl) {
      goToShopify(result.payload.authorizeUrl);
      return;
    }
    if (result.payload.uninstallUrl) {
      openUninstallPage(result.payload.uninstallUrl, shopifyTab);
      return;
    }
    shopifyTab?.close();
    refreshStores();
  };

  // Both store lists again: the switcher's and this table. Quietly: the
  // layout replaces the whole page with a loader while GetStores loads.
  const refreshStores = () => {
    dispatch(GetStores({ silent: true }));
    refreshTable();
  };

  // Back from another tab (Shopify, after an uninstall): the uninstall
  // deactivates the store, so show its new state without a reload. The
  // layout does the same for the switcher's list.
  useOnReturn(refreshTable);

  const columns = useMemo(
    () =>
      getStoreColumns({
        selectedStore,
        onEditAllowedIps: setIpsTarget,
        onGetWidgetScript: setScriptTarget,
        onPdpQuestions: setPdpTarget,
        onSelect: handleSelect,
        canChangeStatus,
        onDeactivate: setDeactivateTarget,
        onActivate: (store) => changeStatus(store, true),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedStore, canChangeStatus, request],
  );

  const hasQuery = debouncedSearch.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          placeholder="Search stores..."
          label="Search stores"
          className="w-full max-w-xs"
        />
        <Button onClick={() => setConnectOpen(true)}>
          <IconPlus data-icon="inline-start" />
          Connect Store
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={FetchStoresListData.results}
        totalCount={FetchStoresListData.count}
        pagination={pagination}
        onPaginationChange={handlePaginationChange}
        isLoading={FetchStoresListIsLoading}
        noun="store"
        emptyTitle={hasQuery ? "No Matching Stores" : "No Stores Yet"}
        emptyDescription={
          hasQuery
            ? "Try a different search."
            : "Stores appear here once they are connected to your company."
        }
      />

      <Dialog
        open={connectOpen}
        onOpenChange={(open) =>
          open ? setConnectOpen(true) : requestCloseConnect()
        }
      >
        <DialogContent
          ref={connectRef}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Connect A Store</DialogTitle>
            <DialogDescription>
              {CONNECT_STORE_DESCRIPTION}
              {/* Custom store: , or add any other store by its website address. */}
            </DialogDescription>
          </DialogHeader>
          <StoreSetupForm
            redirectToSetting
            onRedirect={() => {
              redirectingRef.current = true;
            }}
            onCustomStoreAdded={() => {
              setConnectOpen(false);
              dispatch(FetchStoresList(request));
            }}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard Changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your entered data will be lost if you close this window. Are you
              sure you want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setDiscardDialogOpen(false);
                setConnectOpen(false);
              }}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <StoreAllowedIpsDrawer
        store={ipsTarget}
        onOpenChange={(open) => !open && setIpsTarget(null)}
        onSaved={() => dispatch(FetchStoresList(request))}
      />

      <StoreWidgetScriptDialog
        store={scriptTarget}
        onOpenChange={(open) => !open && setScriptTarget(null)}
      />

      <StorePdpQuestionsDialog
        store={pdpTarget}
        onOpenChange={(open) => !open && setPdpTarget(null)}
      />

      <AlertDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Store</AlertDialogTitle>
            {deactivateShopify ? (
              <AlertDialogDescription asChild>
                <div className="flex flex-col gap-3">
                  <p className="break-words">
                    Are you sure you want to deactivate{" "}
                    <span className="font-medium text-foreground">
                      {deactivateTarget?.name}
                    </span>
                    ?
                  </p>
                  <div className="flex flex-col gap-2">
                    <p className="font-medium text-foreground">
                      When you uninstall StoreSignal on Shopify:
                    </p>
                    <ul className="flex list-disc flex-col gap-1 pl-5">
                      <li>The chat goes offline on your store.</li>
                      <li>Orders and products stop syncing from Shopify.</li>
                      <li>Your plan won&apos;t renew.</li>
                    </ul>
                  </div>
                </div>
              </AlertDialogDescription>
            ) : (
              <AlertDialogDescription className="break-words">
                Are you sure you want to deactivate{" "}
                <span className="font-medium text-foreground">
                  {deactivateTarget?.name}
                </span>
                ? Its chat turns off and the plan won&apos;t renew.
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={SetStoreActiveIsLoading}
              onClick={(event) => {
                event.preventDefault();
                if (!deactivateTarget) return;
                // Opened now, on the click: a tab opened after the request
                // would be blocked as a popup.
                const shopifyTab = deactivateShopify
                  ? window.open("", "_blank")
                  : null;
                changeStatus(deactivateTarget, false, shopifyTab);
              }}
            >
              {deactivateShopify ? (
                <>
                  Uninstall On Shopify
                  <IconExternalLink />
                </>
              ) : SetStoreActiveIsLoading ? (
                "Deactivating..."
              ) : (
                "Deactivate Store"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <StoreTakenDialog holder={taken} onClose={() => setTaken(null)} />
    </div>
  );
}
