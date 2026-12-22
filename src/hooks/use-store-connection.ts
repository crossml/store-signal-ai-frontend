import { useAppSelector } from "@/redux/hooks";

/**
 * Where the selected store stands:
 * - `loading`: the store list (or the selection) isn't in yet.
 * - `none`: the account has no store yet.
 * - `deactivated`: the selected store is deactivated (for a Shopify store,
 *   the app was uninstalled), so it isn't connected.
 * - `connected`: the selected store is active.
 * - `unknown`: the store list couldn't load; pages run as before.
 */
export type StoreConnection =
  | "loading"
  | "none"
  | "deactivated"
  | "connected"
  | "unknown";

/** The selected store's connection (see `StoreConnection`). */
export function useStoreConnection(): StoreConnection {
  return useAppSelector((state) => {
    const { selectedStore, GetStoresState } = state.GetStoresReducer;
    const { GetStoresIsSuccess, GetStoresIsError, GetStoresListData } =
      GetStoresState;
    if (GetStoresIsError) return "unknown";
    if (!GetStoresIsSuccess) return "loading";
    if (!GetStoresListData.length) return "none";
    const store = GetStoresListData.find((item) => item.code === selectedStore);
    // The switcher picks a store as soon as the list is in.
    if (!store) return "loading";
    return store.is_active === false ? "deactivated" : "connected";
  });
}
