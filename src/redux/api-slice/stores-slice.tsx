import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { axiosInstance } from "@/redux/axios-config";
import { toast } from "sonner";
import { bestErrorMessage, errorEnvelope } from "@/lib/api-errors";
import { ENDPOINTS } from "@/lib/config";
import { toPaginatedList } from "@/lib/helpers";

type GetStoresArgs = {
  searchvalue?: string;
  page?: number;
  limit?: number;
  /** Refresh in the background: the page stays up while it loads. */
  silent?: boolean;
};

export type Store = {
  id: string;
  name: string;
  code: string;
  /** The storefront's address. */
  url?: string;
  /** ISO 4217 code the store's prices are in (e.g. INR). */
  currency?: string;
  /** False once the store is deactivated: chat off, pages view only. */
  is_active?: boolean;
  /** shopify, custom or magento. */
  platform?: string;
};

/** The other StoreSignal account a Shopify store is active in. */
export type StoreHolder = {
  shop: string;
  /** The store's name in that account (the shop address when unknown). */
  store_name?: string;
  /** The account owner's email, masked like gu***et@crossml.com. */
  owner_email: string;
  /** The store's Apps page in the Shopify admin, to uninstall our app. */
  uninstall_url?: string;
};

export const SELECTED_STORE_KEY = "selectedStore";

export const GetStores = createAsyncThunk<Store[], GetStoresArgs>(
  "Store",
  async (
    { searchvalue = "", page = 1, limit = 15 }: GetStoresArgs = {},
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchStoresDirectory()}?search=${searchvalue}&page=${page}&limit=${limit}`,
        { useBackend: true },
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the Store.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data || "Couldn't fetch the Store.");
    }
  },
);

/** A row on Settings → Stores, straight from Django's store list. */
export type StoreListItem = {
  id: number | string;
  name: string;
  code: string;
  default_language: string;
  is_follow_ups_allowed: boolean;
  /** 0 means no restriction — the widget shows for every visitor. */
  allowed_ips_count: number;
  created_at: string;
  updated_at: string;
  platform?: string;
  is_active?: boolean;
};

type FetchStoresListArgs = {
  searchvalue?: string;
  page?: number;
  limit?: number;
};

export const FetchStoresList = createAsyncThunk(
  "FetchStoresList",
  async (
    { searchvalue = "", page = 1, limit = 15 }: FetchStoresListArgs,
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchStoresDirectory()}?search=${searchvalue}&page=${page}&limit=${limit}`,
        { useBackend: true },
      );
      return toPaginatedList<StoreListItem>(response.data.data);
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load the stores.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load the stores.");
    }
  },
);

type WidgetScript = {
  widget_key: string;
  /** Theme editor link; set only for stores on the StoreSignal Shopify app. */
  embed_url: string | null;
};

export const FetchWidgetScript = createAsyncThunk(
  "FetchWidgetScript",
  async (storeCode: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.storeWidgetInit()}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return response.data.data as WidgetScript;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load the install steps.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(
        data || "Couldn't load the install steps.",
      );
    }
  },
);

/** Whether a store's widget is live; null when it can't be told. */
export const FetchWidgetStatus = createAsyncThunk<
  boolean | null,
  string,
  {
    state: {
      GetStoresReducer: { WidgetLiveChecking: Record<string, boolean> };
    };
  }
>(
  "FetchWidgetStatus",
  async (storeCode, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.storeWidgetStatus()}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data?.live ?? null) as boolean | null;
    } catch {
      // A background check: no toast, the install steps still show.
      return thunkAPI.rejectWithValue(null);
    }
  },
  {
    // One check per store at a time: no duplicates from several focus
    // listeners, and no older answer landing after a newer one.
    condition: (storeCode, { getState }) =>
      !getState().GetStoresReducer.WidgetLiveChecking[storeCode],
  },
);

/**
 * Deactivate a store, or activate it again (owner only). A Shopify store
 * goes through Shopify both ways: activating sends the browser to
 * `authorizeUrl` (Shopify's approval), deactivating to `uninstallUrl` (the
 * store's Apps page, where the app is uninstalled; the uninstall is what
 * deactivates it). A `holder` in the answer names the other account the
 * store is active in.
 */
export const SetStoreActive = createAsyncThunk<
  { code: string; authorizeUrl: string | null; uninstallUrl: string | null },
  { code: string; active: boolean },
  { rejectValue: { holder?: StoreHolder; message?: string } }
>("SetStoreActive", async ({ code, active }, thunkAPI) => {
  try {
    const response = await axiosInstance.patch(ENDPOINTS.storeStatus(code), {
      is_active: active,
    });
    const data = response.data?.data;
    // Active in another account: the caller shows who holds it.
    if (data?.holder) {
      return thunkAPI.rejectWithValue({ holder: data.holder as StoreHolder });
    }
    const authorizeUrl = data?.authorize_url ?? null;
    const uninstallUrl = data?.uninstall_url ?? null;
    if (!authorizeUrl && !uninstallUrl) toast.success(response.data?.message);
    return { code, authorizeUrl, uninstallUrl };
  } catch (error) {
    // A billing provider's refusal comes as a field error; it says why.
    const message = bestErrorMessage(
      errorEnvelope(error),
      "Try again in a moment.",
    );
    toast.error(
      active ? "Couldn't activate the store" : "Couldn't deactivate the store",
      { description: message },
    );
    return thunkAPI.rejectWithValue({ message });
  }
});

export type StoreDetails = {
  code: string;
  name: string;
  url: string;
  platform: string;
  currency: string;
  country: number | null;
  time_zone: string;
  country_options: { id: number; name: string; time_zones: string[] }[];
  default_language: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export const FetchStoreDetails = createAsyncThunk(
  "FetchStoreDetails",
  async (storeCode: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.storeDetails()}?store_code=${encodeURIComponent(storeCode)}`,
        { useBackend: true },
      );
      return response.data.data as StoreDetails;
    } catch (error) {
      const message = bestErrorMessage(
        errorEnvelope(error),
        "Please try again later.",
      );
      toast.error("Couldn't load the store.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

export const UpdateStoreDetails = createAsyncThunk(
  "UpdateStoreDetails",
  async (
    {
      code,
      ...changes
    }: {
      code: string;
      default_language?: string;
      country?: number | null;
      time_zone?: string;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.patch(
        `${ENDPOINTS.storeDetails()}?store_code=${encodeURIComponent(code)}`,
        changes,
        { useBackend: true },
      );
      toast.success(response.data?.message);
      return response.data.data as StoreDetails;
    } catch (error) {
      const message = bestErrorMessage(
        errorEnvelope(error),
        "Try again in a moment.",
      );
      toast.error("Couldn't save the store.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

const StoresSlice = createSlice({
  name: "Stores",
  initialState: {
    GetStoresState: {
      GetStoresIsLoading: false,
      GetStoresIsSuccess: false,
      GetStoresIsError: null as null | string | object,
      GetStoresListData: [] as Store[],
    },
    FetchStoresListState: {
      FetchStoresListIsLoading: false,
      FetchStoresListIsSuccess: false,
      FetchStoresListIsError: null as null | string | object,
      FetchStoresListData: toPaginatedList<StoreListItem>(null),
    },
    FetchWidgetScriptState: {
      FetchWidgetScriptIsLoading: false,
      FetchWidgetScriptIsSuccess: false,
      FetchWidgetScriptIsError: null as null | string | object,
      FetchWidgetScriptData: null as WidgetScript | null,
    },
    // Widget live per store code; a code not in here is still being checked.
    WidgetLive: {} as Record<string, boolean | null>,
    // Store codes with a widget check in flight.
    WidgetLiveChecking: {} as Record<string, boolean>,
    SetStoreActiveIsLoading: false,
    StoreDetailsState: {
      isLoading: false,
      isSaving: false,
      data: null as StoreDetails | null,
    },
    // Single source of truth for the currently selected store code.
    // Kept empty on the server so SSR and the first client render match;
    // it is hydrated from localStorage after mount (see NavMain).
    selectedStore: "" as string,
  },
  reducers: {
    setSelectedStore: (state, action: PayloadAction<string>) => {
      state.selectedStore = action.payload;
      if (typeof window !== "undefined") {
        localStorage.setItem(SELECTED_STORE_KEY, action.payload);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(GetStores.pending, (state, action) => {
        if (action.meta.arg?.silent) return;
        state.GetStoresState.GetStoresIsLoading = true;
        state.GetStoresState.GetStoresIsSuccess = false;
        state.GetStoresState.GetStoresIsError = null;
      })
      .addCase(GetStores.fulfilled, (state, action) => {
        state.GetStoresState.GetStoresIsLoading = false;
        state.GetStoresState.GetStoresIsSuccess = true;
        state.GetStoresState.GetStoresListData = action.payload;
      })
      .addCase(GetStores.rejected, (state, action) => {
        state.GetStoresState.GetStoresIsLoading = false;
        state.GetStoresState.GetStoresIsSuccess = false;
        state.GetStoresState.GetStoresIsError =
          action.payload || "Couldn't load stores.";
      })
      .addCase(FetchStoresList.pending, (state) => {
        state.FetchStoresListState.FetchStoresListIsLoading = true;
        state.FetchStoresListState.FetchStoresListIsSuccess = false;
        state.FetchStoresListState.FetchStoresListIsError = null;
      })
      .addCase(FetchStoresList.fulfilled, (state, action) => {
        state.FetchStoresListState.FetchStoresListIsLoading = false;
        state.FetchStoresListState.FetchStoresListIsSuccess = true;
        state.FetchStoresListState.FetchStoresListData = action.payload;
      })
      .addCase(FetchStoresList.rejected, (state, action) => {
        state.FetchStoresListState.FetchStoresListIsLoading = false;
        state.FetchStoresListState.FetchStoresListIsError = action.payload as
          | string
          | object;
      })
      .addCase(FetchWidgetScript.pending, (state) => {
        state.FetchWidgetScriptState.FetchWidgetScriptIsLoading = true;
        state.FetchWidgetScriptState.FetchWidgetScriptIsSuccess = false;
        state.FetchWidgetScriptState.FetchWidgetScriptIsError = null;
        // Clear the previous store's key so a slow request can't show it.
        state.FetchWidgetScriptState.FetchWidgetScriptData = null;
      })
      .addCase(FetchWidgetScript.fulfilled, (state, action) => {
        state.FetchWidgetScriptState.FetchWidgetScriptIsLoading = false;
        state.FetchWidgetScriptState.FetchWidgetScriptIsSuccess = true;
        state.FetchWidgetScriptState.FetchWidgetScriptData = action.payload;
      })
      .addCase(FetchWidgetScript.rejected, (state, action) => {
        state.FetchWidgetScriptState.FetchWidgetScriptIsLoading = false;
        state.FetchWidgetScriptState.FetchWidgetScriptIsError =
          action.payload as string | object;
      })
      .addCase(FetchWidgetStatus.pending, (state, action) => {
        state.WidgetLiveChecking[action.meta.arg] = true;
      })
      .addCase(FetchWidgetStatus.fulfilled, (state, action) => {
        state.WidgetLiveChecking[action.meta.arg] = false;
        state.WidgetLive[action.meta.arg] = action.payload;
      })
      .addCase(FetchWidgetStatus.rejected, (state, action) => {
        state.WidgetLiveChecking[action.meta.arg] = false;
        // Keep an earlier answer; else stop showing "Checking".
        state.WidgetLive[action.meta.arg] ??= null;
      })
      .addCase(SetStoreActive.pending, (state) => {
        state.SetStoreActiveIsLoading = true;
      })
      .addCase(SetStoreActive.fulfilled, (state) => {
        state.SetStoreActiveIsLoading = false;
      })
      .addCase(SetStoreActive.rejected, (state) => {
        state.SetStoreActiveIsLoading = false;
      })
      .addCase(FetchStoreDetails.pending, (state) => {
        state.StoreDetailsState.isLoading = true;
        state.StoreDetailsState.data = null;
      })
      .addCase(FetchStoreDetails.fulfilled, (state, action) => {
        state.StoreDetailsState.isLoading = false;
        state.StoreDetailsState.data = action.payload;
      })
      .addCase(FetchStoreDetails.rejected, (state) => {
        state.StoreDetailsState.isLoading = false;
      })
      .addCase(UpdateStoreDetails.pending, (state) => {
        state.StoreDetailsState.isSaving = true;
      })
      .addCase(UpdateStoreDetails.fulfilled, (state, action) => {
        state.StoreDetailsState.isSaving = false;
        state.StoreDetailsState.data = action.payload;
        // Keep the switcher's copy of the currency up to date.
        const store = state.GetStoresState.GetStoresListData.find(
          (s) => s.code === action.payload.code,
        );
        if (store) store.currency = action.payload.currency;
      })
      .addCase(UpdateStoreDetails.rejected, (state) => {
        state.StoreDetailsState.isSaving = false;
      });
  },
});

export const { setSelectedStore } = StoresSlice.actions;

export default StoresSlice.reducer;
