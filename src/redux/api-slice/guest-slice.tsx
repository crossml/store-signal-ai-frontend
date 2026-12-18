import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { ENDPOINTS } from "@/lib/config";
import { toPaginatedList } from "@/lib/helpers";
import { axiosInstance } from "../axios-config";

/**
 * One guest browser not linked to a customer (GET /chat/visitors/). Once a
 * guest logs in or gives their email in a chat, they move to Customers.
 */
export type GuestRow = {
  /** Opaque: only ever put in a URL, never counted with. */
  id: string;
  /** "Guest #<id>", from the backend. */
  label: string;
  /** Null for a guest with no visit yet. */
  first_seen: string | null;
  last_seen: string | null;
  visits: number;
  engaged_ms: number;
  cart_adds: number;
  has_chat: boolean;
  returning: boolean;
};

export type GuestList = {
  count: number;
  next: string | null;
  previous: string | null;
  results: GuestRow[];
};

export type GuestFilter = "returning";

export type GuestOrdering = "-last_seen" | "-visits";

/** The tab counts of the Guests list, for the whole store. */
export type GuestSummary = { total: number; returning: number };

export const FetchGuests = createAsyncThunk(
  "FetchGuests",
  async (
    {
      storeCode,
      page,
      limit,
      filter,
      ordering,
      search,
      lastSeenFrom,
      lastSeenTo,
    }: {
      storeCode: string;
      page: number;
      limit: number;
      filter: GuestFilter | null;
      ordering: GuestOrdering;
      search?: string;
      /** ISO datetimes; both ends inclusive. */
      lastSeenFrom?: string;
      lastSeenTo?: string;
    },
    thunkAPI,
  ) => {
    const params = new URLSearchParams({
      store_code: storeCode,
      page: String(page),
      limit: String(limit),
      ordering,
    });
    if (filter) params.set("filter", filter);
    if (search) params.set("search", search);
    if (lastSeenFrom) params.set("last_seen_from", lastSeenFrom);
    if (lastSeenTo) params.set("last_seen_to", lastSeenTo);
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchGuests()}?${params}`,
        { useBackend: true },
      );
      return toPaginatedList<GuestRow>(response.data?.data ?? response.data);
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      toast.error("Couldn't load guests.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load guests.");
    }
  },
);

export const FetchGuestSummary = createAsyncThunk(
  "FetchGuestSummary",
  async ({ storeCode }: { storeCode: string }, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchGuestSummary()}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as GuestSummary | null;
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      // The list still works without the counts, so no toast here.
      return thunkAPI.rejectWithValue(data || "Couldn't load guest counts.");
    }
  },
);

const emptyList: GuestList = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const GuestSlice = createSlice({
  name: "Guest",
  initialState: {
    FetchGuestsState: {
      FetchGuestsIsLoading: false,
      FetchGuestsIsError: null as null | string | object,
      FetchGuestsData: emptyList,
    },
    FetchGuestSummaryState: {
      FetchGuestSummaryData: null as GuestSummary | null,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchGuests.pending, (state) => {
        state.FetchGuestsState.FetchGuestsIsLoading = true;
        state.FetchGuestsState.FetchGuestsIsError = null;
      })
      .addCase(FetchGuests.fulfilled, (state, action) => {
        state.FetchGuestsState.FetchGuestsIsLoading = false;
        state.FetchGuestsState.FetchGuestsData = action.payload;
      })
      .addCase(FetchGuests.rejected, (state, action) => {
        state.FetchGuestsState.FetchGuestsIsLoading = false;
        state.FetchGuestsState.FetchGuestsIsError = action.payload as
          | string
          | object;
        state.FetchGuestsState.FetchGuestsData = emptyList;
      })
      .addCase(FetchGuestSummary.fulfilled, (state, action) => {
        state.FetchGuestSummaryState.FetchGuestSummaryData = action.payload;
      })
      .addCase(FetchGuestSummary.rejected, (state) => {
        state.FetchGuestSummaryState.FetchGuestSummaryData = null;
      });
  },
});

export default GuestSlice.reducer;
