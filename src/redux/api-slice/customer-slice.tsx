import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { ENDPOINTS } from "@/lib/config";
import { toPaginatedList } from "@/lib/helpers";
import type { OrderData } from "@/redux/api-slice/thread-slice";
import { axiosInstance } from "../axios-config";

/** A billing/shipping address belonging to a customer. */
export type CustomerAddress = {
  id: number;
  external_id: string;
  first_name: string;
  last_name: string;
  company: string;
  /** Street lines as the platform returns them — Magento sends a list. */
  street: string[];
  country_id: string | null;
  region: string | null;
  city: string | null;
  postcode: string | null;
  telephone: string | null;
  default_billing: boolean;
  default_shipping: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

/**
 * The segment the customer analysis pipeline gives a customer every day
 * ("regular" until then). A chat or ticket copies it when it gets the
 * customer, and is "" for a guest. Mirrors the backend's
 * `chat.models.Customer.Segment`.
 */
export type CustomerSegment =
  | "vip"
  | "at_risk_vip"
  | "new"
  | "high_potential"
  | "loyal"
  | "at_risk_loyal"
  | "lapsed"
  | "regular"
  | "inactive"
  | "";

export type CustomerRecord = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  /** Canonical form, e.g. "+919876543210". Empty when unknown. */
  phone: string;
  store: string | null;
  /** The shopper's id on the commerce platform. */
  customer_id: string;
  /** When the shopper's account was created on the platform. */
  registered_at: string | null;
  modified_at: string | null;
  orders_count: number;
  /** DecimalField — DRF serialises it as a string. */
  total_spent: string | number;
  accepts_email_marketing: boolean;
  accepts_sms_marketing: boolean;
  is_email_verified: boolean;
  /** The customer's current segment. */
  segment?: CustomerSegment;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  /** Present on the detail response; the list may omit it. */
  addresses?: CustomerAddress[];
  /** The customer's orders, sent whole on the detail response. */
  orders?: OrderData[];
  /** The conversation this customer was first identified in, if any. */
  thread_id?: string | null;
};

/** The one group badge a list row shows; the backend picks it. */
/** Only the daily analysis's segments get a badge. */
export type CustomerBadge = "at_risk" | "vip";

/** One row of the Customers page table (GET /chat/customers/table/). */
export type CustomerListRow = Pick<
  CustomerRecord,
  "id" | "first_name" | "last_name" | "email"
> & {
  badge: CustomerBadge | null;
  order_count: number;
  /** Decimal strings, in the store's currency. */
  lifetime_value: string;
  average_order: string | null;
  last_order_at: string | null;
};

export type CustomerListResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: CustomerListRow[];
};

export type CustomerGroup =
  | "vip"
  | "repeat"
  | "at_risk"
  | "lapsed"
  | "never_ordered";
/**
 * Everything the list screen can narrow by. All of it resolves server-side —
 * the client only ever holds one page, so filtering here would silently
 * search a fraction of the store. The filters narrow together.
 */
export type CustomerFilters = {
  /** Matches name, email, phone and platform customer id. */
  search?: string;
  group?: CustomerGroup[];
  /** ISO instants bounding the last order date. */
  last_order_from?: string;
  last_order_to?: string;
  /** Sort key, e.g. "-lifetime_value" — leading "-" is descending. */
  ordering?: string;
};

export type CustomerOrdering =
  | "-lifetime_value"
  | "-orders_count"
  | "-last_order_at"
  | "-registered_at"
  | "first_name";

/** How shipping went for one order; `hours` is null when not known. */
export type OrderShipping = {
  kind: "cancelled" | "shipped" | "waiting";
  hours: number | null;
};

/** One activity feed event; the extra fields depend on `kind`. */
export type CustomerActivity =
  | { kind: "chat"; id: string; title: string; handler: string; at: string }
  | {
      kind: "ticket";
      id: number;
      ticket_id: string;
      title: string;
      status: string;
      channel: string;
      at: string;
    };

/** One customer's page numbers (GET /chat/customers/<id>/profile/). */
export type CustomerProfile = CustomerListRow & {
  usual_gap_days: number | null;
  /** Help Desk tickets still being worked on. */
  open_tickets: number;
  platform: string;
  currency: string;
  admin_url: string | null;
  recent_orders: {
    id: number;
    label: string;
    created_at: string;
    items: number;
    total_price: string;
    fulfillment_status: string | null;
    shipping: OrderShipping;
    chat_assisted: boolean;
  }[];
  top_products: {
    title: string;
    units: number;
    usual_variant: string | null;
    image: string | null;
  }[];
  activity: CustomerActivity[];
  median_reply_minutes: number | null;
  /** A thread source ("native" is the web chat), or null with no chats. */
  preferred_channel: string | null;
};

/** Tab and filter counts (GET /chat/customers/summary/). */
export type CustomerSummary = {
  total: number;
  currency: string;
  groups: Record<CustomerGroup, number>;
  /** Days without an order before a customer counts as lapsed. */
  lapsed_days: number;
};

/**
 * A product as the journey shows it; null once it left the store. Ids are
 * opaque strings here, never numbers.
 */
export type JourneyProduct = {
  external_id: string;
  name: string;
  image: string;
  url: string;
} | null;

export type JourneyVariant = { external_id: string; name: string };

/** Whose journey: a customer, or a guest browser (a visitor). */
export type Shopper = { kind: "customers" | "visitors"; id: string };

/** One thing the shopper did in a visit; the fields depend on `type`. */
export type JourneyEvent =
  | {
      type: "page_view";
      at: string;
      page_type: string;
      url: string;
      engaged_ms: number;
      product: JourneyProduct;
      variants: (JourneyVariant & { at: string; engaged_ms: number })[];
      size_chart_opens: number;
      /** The backend's call: they switched variants 3+ times on the page. */
      hesitated: boolean;
    }
  | { type: "search"; at: string; term: string; results_count: number }
  | {
      type: "cart_change";
      at: string;
      action: "add" | "remove" | "update";
      product: JourneyProduct;
      variant: JourneyVariant | null;
      quantity: number;
      unit_price: string;
      currency: string;
      source: "page" | "chat" | "popup";
    }
  | {
      type: "checkout_step";
      at: string;
      step: string;
      order_external_id: string;
    }
  | {
      type: "chat";
      at: string;
      thread_id: string;
      /** The shopper's first message: the backend leaves out chats they never wrote in. */
      message: string;
      is_active: boolean;
    }
  | {
      /** A chip the shopper tapped; chips we only showed are not their activity. */
      type: "suggestion";
      at: string;
      suggestion: string;
      surface: string;
    }
  | {
      type: "order";
      at: string;
      /** The order's page id, or null when it isn't synced here. */
      order_id: string | null;
      name: string;
      total: string;
      currency: string;
    };

/** One tracked visit (GET /chat/<kind>/<id>/journey/), events oldest first. */
export type JourneyVisit = {
  id: string;
  started_at: string;
  ended_at: string;
  engaged_ms: number;
  device_type: string;
  os: string;
  browser: string;
  country: string;
  landing_url: string;
  referrer: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  events: JourneyEvent[];
};

export type JourneyList = {
  count: number;
  next: string | null;
  previous: string | null;
  results: JourneyVisit[];
};

/** The journey's numbers (GET /chat/<kind>/<id>/journey/summary/). */
export type JourneySummary = {
  first_seen: string | null;
  last_seen: string | null;
  visits: number;
  engaged_ms: number;
  returning: boolean;
  /** The newest visit's IP, place, device and browser; null before any visit. */
  last_visit: {
    ip_address: string | null;
    city: string;
    /** Two-letter code, e.g. "IN". */
    country: string;
    device_type: string;
    os: string;
    browser: string;
    /** Browser language, e.g. "en-IN". */
    language: string;
    currency: string;
  } | null;
  /** Top 3 by engaged time on product pages. */
  favourite_categories: { name: string; views: number; engaged_ms: number }[];
  usual_size: { value: string; from: "orders" | "cart" } | null;
  /** Decimal strings. */
  price_range: { min: string; max: string; currency: string } | null;
  /** The newest "why they didn't buy" chat fact; not repeated in insights. */
  not_bought_reason: {
    value_label: string;
    product: JourneyProduct;
    at: string;
    thread_id: string;
  } | null;
  /** Top 5 clicked proactive messages. */
  proactive_that_worked: {
    suggestion: string;
    clicks: number;
    last_at: string;
  }[];
  products: {
    product: JourneyProduct;
    views: number;
    last_viewed_at: string;
    engaged_ms: number;
    variants: {
      variant: JourneyVariant | null;
      selections: number;
      engaged_ms: number;
    }[];
  }[];
  flow: {
    from: JourneyProduct;
    to: JourneyProduct;
    times: number;
    same_category: boolean;
  }[];
  searches: { term: string; times: number; last_at: string }[];
  insights: {
    key: string;
    label: string;
    value: string;
    value_label: string;
    number: number | null;
    unit: string;
    text: string;
    product: JourneyProduct;
    confidence: number;
    thread_id: string;
    at: string;
  }[];
};

/** Drop empty values so an untouched filter never reaches the query string. */
function toQueryParams(
  storeCode: string,
  page: number,
  limit: number,
  filters: CustomerFilters,
) {
  const params = new URLSearchParams({
    store_code: storeCode,
    page: String(page),
    limit: String(limit),
  });

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    // A list is sent as the key repeated once per value.
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, String(item)));
    } else {
      params.set(key, String(value));
    }
  }

  return params.toString();
}

export const FetchCustomers = createAsyncThunk(
  "FetchCustomers",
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
      filters?: CustomerFilters;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerTable()}?${toQueryParams(storeCode, page, limit, filters)}`,
        { useBackend: true },
      );
      // Accepts the payload wrapped in `data` or returned bare, so a
      // change on the backend shows an empty table rather than crashing.
      return toPaginatedList<CustomerListRow>(
        response.data?.data ?? response.data,
      );
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load customers.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load customers.");
    }
  },
);

export const FetchCustomerSummary = createAsyncThunk(
  "FetchCustomerSummary",
  async ({ storeCode }: { storeCode: string }, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerSummary()}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as CustomerSummary | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The list still works without the counts, so no toast here.
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load customer counts.",
      );
    }
  },
);

export const FetchCustomerProfile = createAsyncThunk(
  "FetchCustomerProfile",
  async (
    { storeCode, customerId }: { storeCode: string; customerId: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerProfile(customerId)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as CustomerProfile | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The page still shows the customer without these numbers.
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load this customer's numbers.",
      );
    }
  },
);

export const FetchCustomerDetails = createAsyncThunk(
  "FetchCustomerDetails",
  async (
    { storeCode, customerId }: { storeCode: string; customerId: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerDetails(customerId)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return response.data.data as CustomerRecord;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load this customer.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't load this customer.");
    }
  },
);

/** One page of the shopper's visits; page 1 replaces, later pages append. */
export const FetchShopperJourney = createAsyncThunk(
  "FetchShopperJourney",
  async (
    {
      storeCode,
      shopper,
      page = 1,
      pageSize,
      startedFrom,
      startedTo,
    }: {
      storeCode: string;
      shopper: Shopper;
      page?: number;
      pageSize?: number;
      /** ISO datetimes: only visits that started in this range. */
      startedFrom?: string;
      startedTo?: string;
    },
    thunkAPI,
  ) => {
    try {
      const params = new URLSearchParams({
        store_code: storeCode,
        page: String(page),
      });
      if (pageSize) params.set("page_size", String(pageSize));
      if (startedFrom) params.set("started_from", startedFrom);
      if (startedTo) params.set("started_to", startedTo);
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchShopperJourney(shopper.kind, shopper.id)}?${params}`,
        { useBackend: true },
      );
      return toPaginatedList<JourneyVisit>(
        response.data?.data ?? response.data,
      );
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // The panel shows the error in place; the rest of the page still works.
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load this shopper's journey.",
      );
    }
  },
);

export const FetchShopperJourneySummary = createAsyncThunk(
  "FetchShopperJourneySummary",
  async (
    { storeCode, shopper }: { storeCode: string; shopper: Shopper },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchShopperJourneySummary(shopper.kind, shopper.id)}?store_code=${storeCode}`,
        { useBackend: true },
      );
      return (response.data?.data ??
        response.data ??
        null) as JourneySummary | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't load this shopper's journey numbers.",
      );
    }
  },
);

/**
 * Type-ahead lookup for attaching a customer to something — kept apart
 * from FetchCustomers so searching in a dialog does not overwrite the Catalog
 * list behind it.
 */
export const SearchCustomers = createAsyncThunk(
  "SearchCustomers",
  async (
    { storeCode, search }: { storeCode: string; search: string },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchCustomerList()}?store_code=${storeCode}&limit=10&search=${encodeURIComponent(search)}`,
        { useBackend: true },
      );
      return toPaginatedList<CustomerRecord>(
        response.data?.data ?? response.data,
      ).results;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't search customers.",
      );
    }
  },
);

export const CreateCustomer = createAsyncThunk(
  "CreateCustomer",
  async (
    {
      storeCode,
      email,
      firstName,
      lastName,
    }: {
      storeCode: string;
      email: string;
      firstName?: string;
      lastName?: string;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.post(
        `${ENDPOINTS.createCustomer()}?store_code=${storeCode}`,
        {
          email,
          first_name: firstName ?? "",
          last_name: lastName ?? "",
        },
        { useBackend: true },
      );
      return (response.data?.data ?? response.data) as CustomerRecord;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't create the customer", {
        description: data?.message || "Please check the email and try again.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't create the customer");
    }
  },
);

const emptyList: CustomerListResponse = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const emptyJourney: JourneyList = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const CustomerSlice = createSlice({
  name: "Customer",
  initialState: {
    FetchCustomersState: {
      FetchCustomersIsLoading: false,
      FetchCustomersIsSuccess: false,
      FetchCustomersIsError: null as null | string | object,
      FetchCustomersData: emptyList,
    },
    FetchCustomerProfileState: {
      FetchCustomerProfileIsLoading: false,
      FetchCustomerProfileData: null as CustomerProfile | null,
    },
    FetchCustomerSummaryState: {
      FetchCustomerSummaryIsLoading: false,
      FetchCustomerSummaryData: null as CustomerSummary | null,
    },
    SearchCustomersState: {
      SearchCustomersIsLoading: false,
      SearchCustomersData: [] as CustomerRecord[],
    },
    CreateCustomerState: {
      CreateCustomerIsLoading: false,
    },
    FetchCustomerDetailsState: {
      FetchCustomerDetailsIsLoading: false,
      FetchCustomerDetailsIsSuccess: false,
      FetchCustomerDetailsIsError: null as null | string | object,
      FetchCustomerDetailsData: null as CustomerRecord | null,
    },
    FetchShopperJourneyState: {
      FetchShopperJourneyIsLoading: false,
      FetchShopperJourneyIsSuccess: false,
      FetchShopperJourneyIsError: null as null | string | object,
      FetchShopperJourneyPage: 1,
      FetchShopperJourneyData: emptyJourney,
      // The newest request; a slower reply for an older range is dropped.
      FetchShopperJourneyRequestId: "",
    },
    FetchShopperJourneySummaryState: {
      FetchShopperJourneySummaryIsLoading: false,
      FetchShopperJourneySummaryIsError: null as null | string | object,
      FetchShopperJourneySummaryData: null as JourneySummary | null,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchCustomers.pending, (state) => {
        state.FetchCustomersState.FetchCustomersIsLoading = true;
        state.FetchCustomersState.FetchCustomersIsSuccess = false;
        state.FetchCustomersState.FetchCustomersIsError = null;
      })
      .addCase(FetchCustomers.fulfilled, (state, action) => {
        state.FetchCustomersState.FetchCustomersIsLoading = false;
        state.FetchCustomersState.FetchCustomersIsSuccess = true;
        state.FetchCustomersState.FetchCustomersData =
          action.payload ?? emptyList;
      })
      .addCase(FetchCustomers.rejected, (state, action) => {
        state.FetchCustomersState.FetchCustomersIsLoading = false;
        state.FetchCustomersState.FetchCustomersIsError = action.payload as
          | string
          | object;
      })
      .addCase(FetchCustomerProfile.pending, (state) => {
        state.FetchCustomerProfileState.FetchCustomerProfileIsLoading = true;
        state.FetchCustomerProfileState.FetchCustomerProfileData = null;
      })
      .addCase(FetchCustomerProfile.fulfilled, (state, action) => {
        state.FetchCustomerProfileState.FetchCustomerProfileIsLoading = false;
        state.FetchCustomerProfileState.FetchCustomerProfileData =
          action.payload;
      })
      .addCase(FetchCustomerProfile.rejected, (state) => {
        state.FetchCustomerProfileState.FetchCustomerProfileIsLoading = false;
      })
      .addCase(FetchCustomerSummary.pending, (state) => {
        state.FetchCustomerSummaryState.FetchCustomerSummaryIsLoading = true;
      })
      .addCase(FetchCustomerSummary.fulfilled, (state, action) => {
        state.FetchCustomerSummaryState.FetchCustomerSummaryIsLoading = false;
        state.FetchCustomerSummaryState.FetchCustomerSummaryData =
          action.payload;
      })
      .addCase(FetchCustomerSummary.rejected, (state) => {
        state.FetchCustomerSummaryState.FetchCustomerSummaryIsLoading = false;
        state.FetchCustomerSummaryState.FetchCustomerSummaryData = null;
      })
      .addCase(SearchCustomers.pending, (state) => {
        state.SearchCustomersState.SearchCustomersIsLoading = true;
      })
      .addCase(SearchCustomers.fulfilled, (state, action) => {
        state.SearchCustomersState.SearchCustomersIsLoading = false;
        state.SearchCustomersState.SearchCustomersData = action.payload ?? [];
      })
      .addCase(SearchCustomers.rejected, (state) => {
        state.SearchCustomersState.SearchCustomersIsLoading = false;
        state.SearchCustomersState.SearchCustomersData = [];
      })
      .addCase(CreateCustomer.pending, (state) => {
        state.CreateCustomerState.CreateCustomerIsLoading = true;
      })
      .addCase(CreateCustomer.fulfilled, (state) => {
        state.CreateCustomerState.CreateCustomerIsLoading = false;
      })
      .addCase(CreateCustomer.rejected, (state) => {
        state.CreateCustomerState.CreateCustomerIsLoading = false;
      })
      .addCase(FetchCustomerDetails.pending, (state) => {
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsLoading = true;
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsSuccess = false;
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsError = null;
      })
      .addCase(FetchCustomerDetails.fulfilled, (state, action) => {
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsLoading = false;
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsSuccess = true;
        state.FetchCustomerDetailsState.FetchCustomerDetailsData =
          action.payload ?? null;
      })
      .addCase(FetchCustomerDetails.rejected, (state, action) => {
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsLoading = false;
        state.FetchCustomerDetailsState.FetchCustomerDetailsIsError =
          action.payload as string | object;
      })
      .addCase(FetchShopperJourney.pending, (state, action) => {
        const journey = state.FetchShopperJourneyState;
        journey.FetchShopperJourneyRequestId = action.meta.requestId;
        journey.FetchShopperJourneyIsLoading = true;
        journey.FetchShopperJourneyIsError = null;
        // A first page is a new shopper: drop the last one's visits.
        if ((action.meta.arg.page ?? 1) === 1) {
          journey.FetchShopperJourneyIsSuccess = false;
          journey.FetchShopperJourneyData = emptyJourney;
        }
      })
      .addCase(FetchShopperJourney.fulfilled, (state, action) => {
        const journey = state.FetchShopperJourneyState;
        if (action.meta.requestId !== journey.FetchShopperJourneyRequestId) {
          return;
        }
        const page = action.meta.arg.page ?? 1;
        journey.FetchShopperJourneyIsLoading = false;
        journey.FetchShopperJourneyIsSuccess = true;
        journey.FetchShopperJourneyPage = page;
        journey.FetchShopperJourneyData =
          page === 1
            ? action.payload
            : {
                ...action.payload,
                results: [
                  ...journey.FetchShopperJourneyData.results,
                  ...action.payload.results,
                ],
              };
      })
      .addCase(FetchShopperJourney.rejected, (state, action) => {
        if (
          action.meta.requestId !==
          state.FetchShopperJourneyState.FetchShopperJourneyRequestId
        ) {
          return;
        }
        state.FetchShopperJourneyState.FetchShopperJourneyIsLoading = false;
        state.FetchShopperJourneyState.FetchShopperJourneyIsError =
          action.payload as string | object;
      })
      .addCase(FetchShopperJourneySummary.pending, (state) => {
        const summary = state.FetchShopperJourneySummaryState;
        summary.FetchShopperJourneySummaryIsLoading = true;
        summary.FetchShopperJourneySummaryIsError = null;
        summary.FetchShopperJourneySummaryData = null;
      })
      .addCase(FetchShopperJourneySummary.fulfilled, (state, action) => {
        const summary = state.FetchShopperJourneySummaryState;
        summary.FetchShopperJourneySummaryIsLoading = false;
        summary.FetchShopperJourneySummaryData = action.payload;
      })
      .addCase(FetchShopperJourneySummary.rejected, (state, action) => {
        const summary = state.FetchShopperJourneySummaryState;
        summary.FetchShopperJourneySummaryIsLoading = false;
        summary.FetchShopperJourneySummaryIsError = action.payload as
          | string
          | object;
      });
  },
});

export default CustomerSlice.reducer;
