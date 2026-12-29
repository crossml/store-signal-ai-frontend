import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { ENDPOINTS } from "@/lib/config";
import { toPaginatedList } from "@/lib/helpers";
import type { OrderData } from "@/redux/api-slice/thread-slice";
import { axiosInstance } from "../axios-config";

/** The shopper as the order endpoints nest them — an identity, not a full record. */
export type OrderCustomerSummary = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
};

/**
 * One row of the orders list.
 *
 * Deliberately narrower than the detail response: the list serializer
 * returns identity, status, money and tracking, and leaves out line items,
 * addresses, the price breakdown and merchant notes. Typing the list as
 * the full order would let a column read a field that is never sent and
 * render a confident zero.
 */
export type OrderListRow = {
  id: number;
  /** Nested object in practice; a bare id is tolerated. Read via `orderCustomer`. */
  customer: OrderCustomerSummary | number | null;
  order_id: string;
  order_number: string;
  /** Display label from the platform, e.g. "#1001". */
  name: string;
  customer_email: string;
  customer_phone: string;
  /** Arrives capitalised ("Paid"); the badges normalise it. */
  financial_status: string | null;
  /** Null means nothing has shipped — the platform has no "unfulfilled" string. */
  fulfillment_status: string | null;
  currency: string;
  total_price: string | number;
  total_paid: string | number;
  total_refunded: string | number;
  tracking_number: string | null;
  cancelled_at: string | null;
  created_at: string;
  admin_url?: string | null;
};

/**
 * A whole order, as the detail endpoint returns it.
 *
 * Built on OrderData — the shape the thread panels already render — so the
 * shared OrderDetails component works here unchanged and the two can't
 * drift. The rest are the fields a support agent asks for that a thread
 * never needed: what is still owed, what came back, where the parcel is.
 */
export type OrderRecord = OrderListRow &
  OrderData & {
    confirmation_number: string | null;
    confirmed: boolean;
    cancel_reason: string;
    total_outstanding: string | number;
    total_price_usd: string | number | null;
    discount_codes: { code: string; amount: string; type?: string }[] | null;
    payment_details: Record<string, unknown> | null;
    billing_address: OrderData["shipping_address"] | null;
    tracking_company: string | null;
    tracking_url: string | null;
    order_status_url: string;
    tags: string;
    note: string;
    processed_at: string | null;
    closed_at: string | null;
    updated_at: string | null;
  };

/** One row of the Orders page table (GET /chat/orders/table/). */
export type OrderTableRow = {
  id: number;
  /** The platform's own name, e.g. "#1001". */
  label: string;
  created_at: string;
  /** Units in the order. */
  items: number;
  total_price: string;
  total_refunded: string;
  currency: string;
  financial_status: string | null;
  fulfillment_status: string | null;
  cancelled_at: string | null;
  customer: { id: number; name: string; email: string; vip: boolean } | null;
};

export type OrderListResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: OrderListRow[];
};

export type OrderTableResponse = Omit<OrderListResponse, "results"> & {
  results: OrderTableRow[];
};

export type OrderTab = "unfulfilled" | "partial" | "fulfilled" | "cancelled";
export type OrderPayment = "paid" | "pending" | "refunded";

/**
 * Everything the Orders page can narrow by. All of it resolves server-side:
 * the client holds one page, so filtering here would search a fraction of
 * the store and quietly report it as the whole.
 */
export type OrderFilters = {
  /** Matches the order number and the customer's name and email. */
  search?: string;
  tab?: OrderTab;
  payment?: OrderPayment;
  /** ISO instants bounding when the order was placed. */
  placed_from?: string;
  placed_to?: string;
  /** Sort key, e.g. "-created_at" — leading "-" is descending. */
  ordering?: string;
};

export type OrderOrdering =
  | "-created_at"
  | "created_at"
  | "-total_price"
  | "total_price";

/** Tab counts (GET /chat/orders/summary/). */
export type OrderSummary = {
  total: number;
  currency: string;
  tabs: Record<OrderTab, number>;
};

/** One order-page event; the extra fields depend on `kind`. */
export type OrderActivity = {
  kind: "payment" | "shipped" | "refunded" | "cancelled" | "ticket" | "chat";
  /** "store" for the platform's events, "help_desk" for tickets and chats. */
  source: "store" | "help_desk";
  at: string;
  title: string;
  detail?: string;
  id?: number | string;
  ticket_id?: string;
  status?: string;
  handler?: string;
};

/** The order page's extra blocks (GET /chat/orders/<id>/profile/). */
export type OrderProfile = {
  id: number;
  customer: {
    id: number;
    name: string;
    email: string;
    vip: boolean;
    lifetime_value: string;
    order_count: number;
    usual_gap_days: number | null;
    open_tickets: number;
  } | null;
  activity: OrderActivity[];
  /** { variant id: image URL } */
  item_images: Record<string, string>;
  platform: string;
};

/**
 * The shopper on an order, from whichever shape the serializer used.
 *
 * The email and phone captured at checkout win over the account's: the
 * model notes they can differ, and what the customer typed at the till is
 * what an agent should reply to.
 */
export function orderCustomer(order: OrderListRow) {
  const nested = typeof order.customer === "object" ? order.customer : null;

  return {
    id:
      typeof order.customer === "number"
        ? order.customer
        : (nested?.id ?? null),
    name: nested
      ? [nested.first_name, nested.last_name].filter(Boolean).join(" ")
      : "",
    email: order.customer_email || nested?.email || "",
    // Only the order carries a phone; the nested customer summary is
    // identity only.
    phone: order.customer_phone || "",
  };
}

/** Drop empty values so an untouched filter never reaches the query string. */
function toQueryParams(
  storeCode: string,
  page: number,
  limit: number,
  filters: OrderFilters,
) {
  const params = new URLSearchParams({
    store_code: storeCode,
    page: String(page),
    limit: String(limit),
  });

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    // Multi-value filters go out as repeated params, which DRF reads back
    // with getlist() — a comma-joined string would break on any value
    // containing one.
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const entry of value) params.append(key, String(entry));
      continue;
    }
    params.set(key, String(value));
  }

  return params.toString();
}

export const FetchOrders = createAsyncThunk(
  "FetchOrders",
  async (
    {
      storeCode,
      page = 1,
      limit = 25,
      filters = {},
    }: {
      storeCode: string;
      page?: number;
      limit?: number;
      filters?: OrderFilters;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchOrderTable()}?${toQueryParams(storeCode, page, limit, filters)}`,
        { useBackend: true },
      );
      // Accepts the payload wrapped in `data` or returned bare, so a
      // change on the backend shows an empty table rather than crashing.
      return toPaginatedList<OrderTableRow>(
        response.data?.data ?? response.data,
      );
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load orders.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load orders.");
    }
  },
);

/**
 * One customer's stored orders.
 *
 * Kept apart from FetchOrders, which backs the Catalog table: a dialog or a
 * details pane asking about one shopper must not overwrite the list screen's
 * page, filters and count.
 */
export const FetchCustomerOrders = createAsyncThunk(
  "FetchCustomerOrders",
  async (
    {
      storeCode,
      customerId,
      page = 1,
      limit = 50,
      filters = {},
    }: {
      storeCode: string;
      customerId: number;
      page?: number;
      limit?: number;
      filters?: OrderFilters;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerOrders(customerId)}?${toQueryParams(storeCode, page, limit, filters)}`,
        { useBackend: true },
      );
      return toPaginatedList<OrderListRow>(
        response.data?.data ?? response.data,
      );
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load this customer's orders.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(
        data || "Couldn't load this customer's orders.",
      );
    }
  },
);

/** Orders available to link to a ticket, kept apart from the full order list. */
export const FetchUnlinkedCustomerOrders = createAsyncThunk(
  "FetchUnlinkedCustomerOrders",
  async (
    { storeCode, customerId }: { storeCode: string; customerId: number },
    thunkAPI,
  ) => {
    try {
      const orders: OrderListRow[] = [];
      let page = 1;
      let hasMore = true;
      while (hasMore) {
        const params = new URLSearchParams({
          store_code: storeCode,
          page: String(page),
          limit: "100",
          ordering: "-created_at",
          unlinked_only: "true",
        });
        const response = await axiosInstance.get(
          `${ENDPOINTS.fetchCustomerOrders(customerId)}?${params}`,
          { useBackend: true, signal: thunkAPI.signal },
        );
        const result = toPaginatedList<OrderListRow>(
          response.data?.data ?? response.data,
        );
        orders.push(...result.results);
        hasMore = Boolean(result.next);
        page += 1;
      }
      return orders;
    } catch (error) {
      if (thunkAPI.signal.aborted) throw error;
      const response = isAxiosError(error) ? error.response : undefined;
      toast.error("Couldn't load this customer's orders.");
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load this customer's orders.",
      );
    }
  },
);

/**
 * Pull a customer's order history from the commerce platform.
 *
 * The one sync route. It replaced a thread-scoped POST and a ticket-scoped
 * POST that both resolved to this same customer before doing anything —
 * addressing the shopper directly means one endpoint for every screen.
 */
export const SyncCustomerOrders = createAsyncThunk(
  "SyncCustomerOrders",
  async (
    { storeCode, customerId }: { storeCode: string; customerId: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.syncCustomerOrders(customerId)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? []) as OrderData[];
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't refresh orders", {
        description:
          data?.message || "The store did not return this customer's orders.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't refresh orders");
    }
  },
);

export const FetchOrderSummary = createAsyncThunk(
  "FetchOrderSummary",
  async ({ storeCode }: { storeCode: string }, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchOrderSummary()}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as OrderSummary | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The list still works without the counts, so no toast here.
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load order counts.",
      );
    }
  },
);

export const FetchOrderProfile = createAsyncThunk(
  "FetchOrderProfile",
  async (
    { storeCode, orderId }: { storeCode: string; orderId: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchOrderProfile(orderId)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as OrderProfile | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The page still shows the order without these blocks.
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load this order's details.",
      );
    }
  },
);

export const FetchOrderDetails = createAsyncThunk(
  "FetchOrderDetails",
  async (
    { storeCode, orderId }: { storeCode: string; orderId: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchOrderDetails(orderId)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return response.data.data as OrderRecord;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load this order.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load this order.");
    }
  },
);

const emptyList: OrderListResponse = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const OrderSlice = createSlice({
  name: "Order",
  initialState: {
    FetchOrdersState: {
      FetchOrdersIsLoading: false,
      FetchOrdersIsSuccess: false,
      FetchOrdersIsError: null as null | string | object,
      FetchOrdersData: { ...emptyList, results: [] } as OrderTableResponse,
    },
    FetchOrderSummaryState: {
      FetchOrderSummaryData: null as OrderSummary | null,
    },
    FetchOrderProfileState: {
      FetchOrderProfileData: null as OrderProfile | null,
    },
    FetchCustomerOrdersState: {
      FetchCustomerOrdersIsLoading: false,
      FetchCustomerOrdersIsSuccess: false,
      FetchCustomerOrdersIsError: null as null | string | object,
      FetchCustomerOrdersData: emptyList,
    },
    FetchUnlinkedCustomerOrdersState: {
      loading: false,
      requestId: "",
      storeCode: "",
      customerId: 0,
      data: [] as OrderListRow[],
    },
    SyncCustomerOrdersState: {
      SyncCustomerOrdersIsLoading: false,
      SyncCustomerOrdersIsSuccess: false,
      SyncCustomerOrdersIsError: null as null | string | object,
      SyncCustomerOrdersData: [] as OrderData[],
    },
    FetchOrderDetailsState: {
      FetchOrderDetailsIsLoading: false,
      FetchOrderDetailsIsSuccess: false,
      FetchOrderDetailsIsError: null as null | string | object,
      FetchOrderDetailsData: null as OrderRecord | null,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchOrders.pending, (state) => {
        state.FetchOrdersState.FetchOrdersIsLoading = true;
        state.FetchOrdersState.FetchOrdersIsSuccess = false;
        state.FetchOrdersState.FetchOrdersIsError = null;
      })
      .addCase(FetchOrders.fulfilled, (state, action) => {
        state.FetchOrdersState.FetchOrdersIsLoading = false;
        state.FetchOrdersState.FetchOrdersIsSuccess = true;
        state.FetchOrdersState.FetchOrdersData = action.payload;
      })
      .addCase(FetchOrders.rejected, (state, action) => {
        state.FetchOrdersState.FetchOrdersIsLoading = false;
        state.FetchOrdersState.FetchOrdersIsError = action.payload as
          | string
          | object;
      })
      .addCase(FetchUnlinkedCustomerOrders.pending, (state, action) => {
        state.FetchUnlinkedCustomerOrdersState = {
          loading: true,
          requestId: action.meta.requestId,
          storeCode: action.meta.arg.storeCode,
          customerId: action.meta.arg.customerId,
          data: [],
        };
      })
      .addCase(FetchUnlinkedCustomerOrders.fulfilled, (state, action) => {
        if (
          state.FetchUnlinkedCustomerOrdersState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchUnlinkedCustomerOrdersState.loading = false;
        state.FetchUnlinkedCustomerOrdersState.data = action.payload;
      })
      .addCase(FetchUnlinkedCustomerOrders.rejected, (state, action) => {
        if (
          state.FetchUnlinkedCustomerOrdersState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchUnlinkedCustomerOrdersState.loading = false;
      })
      .addCase(FetchCustomerOrders.pending, (state) => {
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsLoading = true;
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsError = null;
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsSuccess = false;
      })
      .addCase(FetchCustomerOrders.fulfilled, (state, action) => {
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsLoading = false;
        state.FetchCustomerOrdersState.FetchCustomerOrdersData = action.payload;
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsSuccess = true;
      })
      .addCase(FetchCustomerOrders.rejected, (state, action) => {
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsLoading = false;
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsError =
          action.payload as null | string | object;
        state.FetchCustomerOrdersState.FetchCustomerOrdersIsSuccess = false;
      })
      .addCase(SyncCustomerOrders.pending, (state) => {
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsLoading = true;
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsError = null;
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsSuccess = false;
      })
      .addCase(SyncCustomerOrders.fulfilled, (state, action) => {
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsLoading = false;
        state.SyncCustomerOrdersState.SyncCustomerOrdersData = action.payload;
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsSuccess = true;
      })
      .addCase(SyncCustomerOrders.rejected, (state, action) => {
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsLoading = false;
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsError =
          action.payload as null | string | object;
        state.SyncCustomerOrdersState.SyncCustomerOrdersIsSuccess = false;
      })
      .addCase(FetchOrderSummary.fulfilled, (state, action) => {
        state.FetchOrderSummaryState.FetchOrderSummaryData = action.payload;
      })
      .addCase(FetchOrderProfile.pending, (state) => {
        state.FetchOrderProfileState.FetchOrderProfileData = null;
      })
      .addCase(FetchOrderProfile.fulfilled, (state, action) => {
        state.FetchOrderProfileState.FetchOrderProfileData = action.payload;
      })
      .addCase(FetchOrderDetails.pending, (state) => {
        state.FetchOrderDetailsState.FetchOrderDetailsIsLoading = true;
        state.FetchOrderDetailsState.FetchOrderDetailsIsSuccess = false;
        state.FetchOrderDetailsState.FetchOrderDetailsIsError = null;
      })
      .addCase(FetchOrderDetails.fulfilled, (state, action) => {
        state.FetchOrderDetailsState.FetchOrderDetailsIsLoading = false;
        state.FetchOrderDetailsState.FetchOrderDetailsIsSuccess = true;
        state.FetchOrderDetailsState.FetchOrderDetailsData =
          action.payload ?? null;
      })
      .addCase(FetchOrderDetails.rejected, (state, action) => {
        state.FetchOrderDetailsState.FetchOrderDetailsIsLoading = false;
        state.FetchOrderDetailsState.FetchOrderDetailsIsError =
          action.payload as string | object;
      });
  },
});

export default OrderSlice.reducer;
