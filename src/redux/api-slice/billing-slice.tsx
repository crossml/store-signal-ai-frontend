import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { ENDPOINTS } from "@/lib/config";
import { axiosInstance } from "@/redux/axios-config";

/** What choosing a plan would do now; decided by the backend. */
export type PlanAction =
  | "current"
  | "subscribe"
  | "upgrade"
  | "downgrade"
  | "switch"
  | "renew"
  | "contact"
  | "unavailable";

/** One plan on one billing cycle, as the backend sees it for this company. */
export type PlanChoice = {
  action: PlanAction;
  is_current: boolean;
  /** Why it can't be bought right now (empty when it can). */
  reason: string;
  /** Price per cycle. */
  amount: string;
  starts_on: string | null;
  starts_today: boolean;
  /** Charged at checkout; "0" when a monthly plan starts later. */
  pay_today: string;
  /** When the plan in force stops, if one does. */
  current_ends_on: string | null;
  /** A yearly plan cut short today: what it was paid until. */
  yearly_stops_on: string | null;
  free_credits_end: boolean;
  /** An approved Shopify plan is replaced: Shopify charges only the difference. */
  shopify_prorates: boolean;
  /** What the company must bring down first (empty when it fits the plan). */
  barriers: PlanBarrier[];
  /** What stops being available on this plan (nothing is deleted). */
  warnings: string[];
};

/** Something over a plan's limit, which the owner fixes before switching. */
export type PlanBarrier = {
  kind: "team_members" | "stores" | "channel" | "knowledge_storage";
  /** For a channel: email, whatsapp, facebook or instagram. */
  channel: string;
  message: string;
};

/** Knowledge-base tier a plan includes (SA-517). */
export type KnowledgeBaseTier = "basic" | "full";
/** Messaging channels a plan unlocks (SA-517). */
export type ChannelTier = "website" | "website_whatsapp_email" | "all";
/** Helpdesk tier a plan includes (SA-517). */
export type HelpdeskTier = "basic" | "full" | "full_quality" | "full_custom";
/** Reporting tier a plan includes (SA-517). */
export type ReportingTier = "basic" | "advanced" | "custom";

/** A plan the company can buy, priced monthly and (optionally) yearly. */
export type BillingPlan = {
  id: number;
  code: string;
  name: string;
  description: string;
  monthly_credits: number;
  monthly_price: string;
  yearly_price: string | null;
  currency: string;
  // Module entitlements (SA-517).
  ai_sales_agent: boolean;
  ai_support_agent: boolean;
  workflow_customisation: boolean;
  industry_workflows: boolean;
  knowledge_base: KnowledgeBaseTier;
  channels: ChannelTier;
  live_chat: boolean;
  ai_copilot: boolean;
  helpdesk: HelpdeskTier;
  help_center: boolean;
  reporting: ReportingTier;
  role_based_access: boolean;
  sso_and_api: boolean;
  audit_log: boolean;
  /** null = unlimited. */
  helpdesk_user_limit: number | null;
  /** null = unlimited. */
  store_limit: number | null;
  choices: { monthly: PlanChoice | null; yearly: PlanChoice | null } | null;
};

/** A credit pack the company can buy. */
export type TopUpPack = {
  id: number;
  name: string;
  credits: number;
  price: string;
  currency: string;
};

/** Who charges the company: Razorpay in our portal, or Shopify Billing. */
export type BillingProvider = "razorpay" | "shopify";

/** One payment in the billing history (Razorpay or Shopify). */
export type BillingPayment = {
  id: number;
  /** Set on Shopify rows; Razorpay rows leave it out. */
  provider?: BillingProvider;
  purpose: "monthly_plan" | "yearly_plan" | "top_up";
  status: "created" | "paid" | "failed" | "needs_review" | "refunded";
  plan_name: string | null;
  credits: number | null;
  amount: string;
  currency: string;
  razorpay_payment_id: string | null;
  /** Shopify's charge id (Shopify rows only). */
  shopify_charge_id?: string;
  period_start: string | null;
  period_end: string | null;
  error_message: string;
  /** Set once paid, e.g. "SS/2026-27/00001". */
  invoice_number: string | null;
  /** Shopify rows: the shop's Settings > Billing page, where Shopify's bill is. */
  billing_url?: string;
  /** Whether a retry can be offered (a failed yearly plan or top-up). */
  can_retry: boolean;
  /** Short line when the gateway sent the money back (Razorpay rows). */
  money_note?: string;
  created_at: string;
};

/** One page of the company's payment history. */
export type PaginatedPayments = {
  count: number;
  next: string | null;
  previous: string | null;
  results: BillingPayment[];
  /** Where to get help if a failed payment's money left the account. */
  money_help?: string;
};

type PlanRef = { code: string; name: string };

/** Where the company stands with its billing provider. */
export type BillingOverview = {
  provider: BillingProvider;
  /** Razorpay keys set, or (Shopify) a store with our app installed. */
  payments_enabled: boolean;
  key_id: string;
  auto_renew: {
    plan: PlanRef;
    amount: string;
    currency: string;
    /** Shopify renews yearly plans too; Razorpay's auto-renew is monthly. */
    billing_cycle?: "monthly" | "yearly";
    status: string;
    cancel_at_cycle_end: boolean;
    next_charge_on: string | null;
  } | null;
  scheduled_change: {
    plan: PlanRef;
    billing_cycle: "monthly" | "yearly";
    starts_on: string;
    can_cancel: boolean;
  } | null;
  yearly_plan: {
    plan: PlanRef;
    amount: string;
    currency: string;
    starts_on: string;
    ends_on: string;
  } | null;
  paid_until: string | null;
  recent_payments: BillingPayment[];
  /** Counted the way the plan limits count them (owner included). */
  usage: {
    team_members: number;
    stores: number;
    /** The plan in force's limits; null = unlimited (or no plan). */
    team_limit: number | null;
    store_limit: number | null;
  };
  /** How strongly the dashboard draws the owner's eye (backend decides). */
  attention: {
    /** 0 calm, 1 soon, 2 close, 3 act now. */
    level: 0 | 1 | 2 | 3;
    reason: "" | "expiry" | "credits" | "no_plan";
    /** Days until the plan ends (null when it renews or nothing ends). */
    days_left: number | null;
    credits_left_percent: number | null;
  };
};

export type CheckoutPurpose = "monthly_plan" | "yearly_plan" | "top_up";

/** What the backend needs to start a Razorpay payment. */
export type CheckoutRequest = {
  purpose: CheckoutPurpose;
  plan?: number;
  top_up_pack?: number;
  /** Free-text top-up amount (in the active currency); credits derive from it. */
  amount?: number;
};

/** The options Razorpay Checkout opens with, from the backend. */
export type CheckoutOptions = {
  provider: "razorpay";
  key_id: string;
  purpose: CheckoutPurpose;
  subscription_id: string | null;
  order_id: string | null;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
  starts_on: string | null;
};

/** A Shopify charge waiting for approval on Shopify's own page. */
export type ShopifyCheckout = {
  provider: "shopify";
  /** The plan in force simply goes on: nothing to approve on Shopify. */
  kept?: boolean;
  confirmation_url: string;
  purpose: CheckoutPurpose;
  description: string;
  amount: string;
  currency: string;
};

/** What the backend found after the owner came back from Shopify. */
export type ShopifyReturnResult = {
  /** "scheduled": an approved downgrade that starts on ``starts_on``. */
  result: "paid" | "scheduled" | "pending" | "declined" | "none";
  kind: "subscription" | "one_time" | "";
  name: string;
  starts_on: string | null;
};

/** What Razorpay Checkout hands back after a payment. */
export type CheckoutResult = {
  razorpay_payment_id: string;
  razorpay_signature: string;
  razorpay_subscription_id?: string;
  razorpay_order_id?: string;
};

/** The backend's answer after checking a payment. */
export type VerifyResult = {
  result: "paid" | "scheduled" | "processing" | "needs_review";
  message: string;
};

/** The backend's message, or our fallback. */
function errorMessage(error: unknown, fallback: string) {
  const data = isAxiosError(error) ? error.response?.data : undefined;
  // Field errors carry the real reason (e.g. "Choose a plan.").
  const details = data?.data && typeof data.data === "object" ? data.data : {};
  const first = Object.values(details).find(
    (value) => typeof value === "string",
  );
  return (first as string | undefined) || data?.message || fallback;
}

/** Fetches the plans the company can buy. */
export const fetchBillingPlans = createAsyncThunk(
  "billing/fetchBillingPlans",
  async (_: void, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.fetchBillingPlans(), {
        useBackend: true,
      });
      return response.data.data as BillingPlan[];
    } catch (error) {
      const message = errorMessage(error, "Couldn't fetch plans.");
      toast.error("Couldn't fetch plans.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

/** Fetches the credit packs the company can buy. */
export const fetchTopUpPacks = createAsyncThunk(
  "billing/fetchTopUpPacks",
  async (_: void, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.fetchTopUpPacks(), {
        useBackend: true,
      });
      return response.data.data as TopUpPack[];
    } catch (error) {
      const message = errorMessage(error, "Couldn't fetch credit packs.");
      toast.error("Couldn't fetch credit packs.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

/** Fetches the company's auto-renew, yearly plan and payment history. */
export const fetchBillingOverview = createAsyncThunk(
  "billing/fetchBillingOverview",
  async (_: void, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchBillingOverview(),
        { useBackend: true },
      );
      return response.data.data as BillingOverview;
    } catch (error) {
      const message = errorMessage(error, "Couldn't fetch billing details.");
      toast.error("Couldn't fetch billing details.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

/** Fetches one page of the company's payment history (newest first). */
export const fetchPaymentHistory = createAsyncThunk(
  "billing/fetchPaymentHistory",
  async (
    {
      page,
      pageSize = 15,
      status,
      search,
    }: { page: number; pageSize?: number; status?: string; search?: string },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchPaymentHistory(page, pageSize, status, search),
        { useBackend: true },
      );
      return response.data.data as PaginatedPayments;
    } catch (error) {
      const message = errorMessage(error, "Couldn't fetch payments.");
      toast.error("Couldn't fetch payments.", { description: message });
      return thunkAPI.rejectWithValue(message);
    }
  },
);

/**
 * Retries a failed one-time payment (yearly plan or top-up); resolves to the
 * Checkout options for a fresh Razorpay order.
 */
export const retryBillingPayment = createAsyncThunk(
  "billing/retryBillingPayment",
  async (paymentId: number, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.retryBillingPayment(paymentId),
      );
      return response.data.data as CheckoutOptions;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "Could not retry the payment."),
      );
    }
  },
);

/**
 * Starts a payment through the company's provider; resolves to the Razorpay
 * Checkout options, or to Shopify's approval page.
 */
export const createBillingCheckout = createAsyncThunk(
  "billing/createBillingCheckout",
  async (body: CheckoutRequest, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.createBillingCheckout(),
        body,
      );
      return response.data.data as CheckoutOptions | ShopifyCheckout;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "Could not start the payment."),
      );
    }
  },
);

/** Sends Razorpay's reply to the backend to check and apply it. */
export const verifyBillingPayment = createAsyncThunk(
  "billing/verifyBillingPayment",
  async (body: CheckoutResult, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.verifyBillingPayment(),
        body,
      );
      return {
        ...(response.data.data as Omit<VerifyResult, "message">),
        message: response.data.message as string,
      } as VerifyResult;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "We could not verify this payment."),
      );
    }
  },
);

/**
 * A download link for a paid payment's invoice PDF. The backend builds the
 * PDF on the first request and reuses the stored file after that.
 */
export const fetchPaymentInvoice = createAsyncThunk(
  "billing/fetchPaymentInvoice",
  async (paymentId: number, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchPaymentInvoice(paymentId),
        { useBackend: true },
      );
      return response.data.data as { invoice_number: string; url: string };
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "Could not get the invoice."),
      );
    }
  },
);

/** Asks the backend to check the Shopify charges the owner just approved. */
export const confirmShopifyReturn = createAsyncThunk(
  "billing/confirmShopifyReturn",
  async (_: void, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.confirmShopifyReturn(),
      );
      return response.data.data as ShopifyReturnResult;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "Couldn't check the Shopify charge."),
      );
    }
  },
);

/** Turns off auto-renew for the monthly plan. */
export const cancelAutoRenew = createAsyncThunk(
  "billing/cancelAutoRenew",
  async (_: void, thunkAPI) => {
    try {
      const response = await axiosInstance.post(ENDPOINTS.cancelAutoRenew());
      return response.data.message as string;
    } catch (error) {
      return thunkAPI.rejectWithValue(
        errorMessage(error, "Could not turn off auto-renew."),
      );
    }
  },
);

const BillingSlice = createSlice({
  name: "Billing",
  initialState: {
    FetchBillingPlansState: {
      FetchBillingPlansIsLoading: false,
      FetchBillingPlansData: [] as BillingPlan[],
    },
    FetchTopUpPacksState: {
      FetchTopUpPacksIsLoading: false,
      FetchTopUpPacksData: [] as TopUpPack[],
    },
    FetchBillingOverviewState: {
      FetchBillingOverviewIsLoading: false,
      FetchBillingOverviewData: null as BillingOverview | null,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      // Plans
      .addCase(fetchBillingPlans.pending, (state) => {
        state.FetchBillingPlansState.FetchBillingPlansIsLoading = true;
      })
      .addCase(fetchBillingPlans.fulfilled, (state, action) => {
        state.FetchBillingPlansState.FetchBillingPlansIsLoading = false;
        state.FetchBillingPlansState.FetchBillingPlansData = action.payload;
      })
      .addCase(fetchBillingPlans.rejected, (state) => {
        state.FetchBillingPlansState.FetchBillingPlansIsLoading = false;
      })
      // Packs
      .addCase(fetchTopUpPacks.pending, (state) => {
        state.FetchTopUpPacksState.FetchTopUpPacksIsLoading = true;
      })
      .addCase(fetchTopUpPacks.fulfilled, (state, action) => {
        state.FetchTopUpPacksState.FetchTopUpPacksIsLoading = false;
        state.FetchTopUpPacksState.FetchTopUpPacksData = action.payload;
      })
      .addCase(fetchTopUpPacks.rejected, (state) => {
        state.FetchTopUpPacksState.FetchTopUpPacksIsLoading = false;
      })
      // Overview
      .addCase(fetchBillingOverview.pending, (state) => {
        state.FetchBillingOverviewState.FetchBillingOverviewIsLoading = true;
      })
      .addCase(fetchBillingOverview.fulfilled, (state, action) => {
        state.FetchBillingOverviewState.FetchBillingOverviewIsLoading = false;
        state.FetchBillingOverviewState.FetchBillingOverviewData =
          action.payload;
      })
      .addCase(fetchBillingOverview.rejected, (state) => {
        state.FetchBillingOverviewState.FetchBillingOverviewIsLoading = false;
      });
  },
});

export default BillingSlice.reducer;
