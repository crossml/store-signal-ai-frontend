import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { axiosInstance } from "@/redux/axios-config";
import { ENDPOINTS } from "@/lib/config";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import type {
  ThreadCloseReason,
  ThreadClosedByType,
} from "@/lib/thread-options";
import type { CustomerSegment } from "@/redux/api-slice/customer-slice";

type ThreadFilters = {
  from?: string;
  to?: string;
  search?: string;
  is_active?: boolean;
  need_escalation?: boolean;
  user_type?: string;
  has_ticket?: boolean;
  has_order?: boolean;
  has_agent?: boolean;
  has_feedback?: boolean;
  feedback_rating?: string;
  tags?: (string | ThreadTagData)[];
  handled_by?: string;
  channel?: string | string[];
  assignee?: string[];
  before_thread_id?: string;
};

/**
 * A tag as the threads endpoints return it.
 *
 * Declared here rather than imported from the support-ticket slice, which
 * already imports from this file — the shape is identical, so `TagBadge`
 * takes either without a conversion.
 */
export type ThreadTagData = {
  id?: number;
  name: string;
  color: string;
  description: string;
};

/** A tag chip on the Threads page: a store ticket tag and its thread count. */
export type ThreadTagOption = Required<ThreadTagData> & { count: number };

export type FeedbackEntry = {
  id: number;
  rating: string;
  feedback_message: string | null;
  created_at: string;
};

export type FeedbackSequenceData = {
  feedback: FeedbackEntry | null;
};

type GetThreadsArgs = {
  store_code?: string;
  page?: number;
  limit?: number;
  filters?: ThreadFilters;
  skipListStateUpdate?: boolean;
};

export type Customer = {
  // Null for a guest — decides which tickets endpoint the UI calls.
  id: number | null;
  name: string;
  email: string;
  phone?: string | null;
  registered_at?: string | null;
  /** Our row's date; "customer since" falls back to it when not synced. */
  created_at?: string;
  total_spent?: string | number | null;
  orders_count?: number | null;
  past_threads_count?: number;
};

export type ThreadHandlerUser = {
  id: number;
  name: string;
  email: string;
};

export type Thread = {
  id: string;
  name: string | null;
  customer: Customer | null;
  /** The customer's segment when they were linked to this chat; kept after. */
  customer_segment?: CustomerSegment;
  source?: "native" | "webhook" | "whatsapp" | null;
  chat_handler?: "ai" | "human";
  chat_handler_user?: ThreadHandlerUser | null;
  ai_responding: boolean;
  need_escalation: boolean;
  escalation_time: string | null;
  is_active: boolean;
  total_messages: number;
  created_at: string;
  last_message_at: string | null;
  cart_total: number;
  ended_at: string | null;
  tags?: (string | ThreadTagData)[];
  last_message?: string | null;
};

export type OrderItem = {
  line_item_id: string;
  name: string;
  price: string;
  product_id: number;
  quantity: number;
  variant_id: number;
};
export type OrderDetail = {
  order_id: string | number;
  order_url: string;
  financial_status: string;
  fulfillment_status: string;
  is_cancelable: boolean;
  is_returnable: boolean;
  cancel_reason: string | null;
  cancel_message: string | null;
  cancelled_at: string | null;
  return_message: string | null;
  discount: string;
  discount_codes: string[];
  subtotal: string;
  tax: string;
  total: string;
  email: string;
  note: string | null;
  payment_gateways: string[];
  items: OrderItem[];
};

export type CartItem = {
  name: string;
  image: string;
  price: string;
  quantity: number;
  product_id: number;
};

export type CartDetails = {
  items: CartItem[];
  sub_total: string;
};

export type ProductComparisonBlock = {
  product_id: string;
  comparison_message: string;
};

/** Ticket card raised from a chat, by the AI or an agent. */
export type TicketDetails = {
  ticket_id: string | number;
  subject?: string;
  description: string;
  customer_name: string;
  customer_email: string;
  created_at: string;
};

/** One question from the card shown to a shopper in the widget. */
export type ClarifyingQuestion = {
  question: string;
  options: string[];
  multi_select?: boolean;
  from_catalogue?: boolean;
};

/** One item a customer picked on a return's item picker, with its reason. */
export type PickerPick = {
  item: string;
  /** The reason's code, e.g. "too_small"; "" when they gave none. */
  reason: string;
  /** The reason as the customer saw it. */
  label: string;
  /** Their own words, for an "other" reason. */
  note: string;
};

export type ThreadJsonContent = {
  questions?: ClarifyingQuestion[];
  /** On a customer's message: what they picked on the item picker above it. */
  picker_answer?: PickerPick[];
  products?: ProductData[];
  related_products?: ProductData[];
  comparison_block?: ProductComparisonBlock[] | null;
  order_details?: OrderDetail;
  cart_details?: CartDetails;
  cart_action?: string;
  order_id?: string;
  order_verification_step?: string;
  suggestions?: string[];
  ticket_details?: TicketDetails;
  /** Mirrors ChatHistory.confidence for resilient session reloads. */
  confidence?: number | null;
  /** Mirrors ChatHistory.source_used for resilient session reloads. */
  source_used?: string;
};

export type ThreadMessage = {
  id: string | number;
  role: string;
  message: string;
  message_type?: "user_message" | "reply" | "internal" | "ai_action" | string;
  agent_name?: string | null;
  confidence?: number | null;
  source_used?: string;
  json_content?: ThreadJsonContent;
  image_url?: string | string[] | null;
  created_at: string;
  messaged_by: string;
  /** Sender's email, to show "You" for the signed-in agent. */
  messaged_by_email?: string | null;
  /** Latest feedback the customer attached to this message. */
  feedback_rating?: string | null;
  /** Optional written comment attached to the message feedback. */
  feedback_message?: string | null;
};

/** One handover of a chat; a null agent name means the AI. */
export type HandlerEvent = {
  id: number | string;
  action: string;
  from_agent_name: string | null;
  to_agent_name: string | null;
  assigned_by_name: string | null;
  /** Emails, so the UI can show "You" for the signed-in user. */
  from_agent_email?: string | null;
  to_agent_email?: string | null;
  assigned_by_email?: string | null;
  after_message_id?: number | null;
  created_at: string;
};

export type ProductVariant = {
  variant_id: number;
  variant_name: string;
  variant_price: string | null;
  compare_at_price: string | null;
  available_for_sale: boolean;
  discount_percentage: number | null;
  options: { name: string; value: string }[];
};

export type ProductData = {
  id: string;
  name: string;
  image: string;
  description: string;
  price: string;
  product_url: string;
  available_for_sale: boolean;
  discount_percentage?: number | null;
  variants?: ProductVariant[];
};

/** One row of the paginated `/products/` list, picked in Attach Products. */
export type ProductListItem = {
  id: string;
  name: string;
  external_id: number;
  price: string | null;
  sale_price: string | null;
  /** These are absent on an older backend, like `variants`. */
  currency?: string;
  discount_percentage?: number | null;
  description?: string;
  url: string;
  images: { url: string; alt?: string; position?: number }[];
  variants?: {
    id: string;
    external_id: number;
    name: string;
    price: string | null;
    sale_price: string | null;
    discount_percentage?: number | null;
    stock_quantity: number | null;
    options: Record<string, string>;
  }[];
};

export type ProductListResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: ProductListItem[];
};

export type ThreadVerdict = {
  confidence: number;
  created_at: string;
  query_summaries: string[];
  reason: string;
  resolved_count: number;
  total_queries: number;
  unresolved_count: number;
  verdict: string;
};

export type ThreadDetails = {
  id: string;
  name: string | null;
  store: number;
  customer_name: string | null;
  customer_email: string | null;
  /** Identity, plus the phone and past-thread count the side panel shows. */
  customer: { id: number; phone: string; past_threads_count: number } | null;
  is_active: boolean;
  close_reason?: ThreadCloseReason | null;
  closed_by_type?: ThreadClosedByType | null;
  closed_by_name?: string | null;
  total_messages: number;
  created_at: string;
  ended_at: string | null;
  messages: ThreadMessage[];
  handler_events?: HandlerEvent[];
  verdict: ThreadVerdict;
  followup_level: number;
};

export type ThreadSummary = {
  conversation_summary: string;
};

// DRF-style paginated envelope.
export type ThreadsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Thread[];
};

export type AIInsightResponse = {
  underperforming_cases: string[];
  overperforming_cases: string[];
  resolution_success_rate: string;
  reason_for_score: string;
  tags: string[];
  ai_insight_required: boolean;
  next_actionable_items: string[];
};

export type CartData = {
  qty: number;
  sku: string;
  name: string;
  price: string;
  currency: string;
  product_id: number;
  product_url: string;
  product_image: string;
};

export type CartDataResponse = {
  thread_id: string;
  initial_cart_data: {
    items: CartData[];
    total: string;
  };
  updated_cart_data: {
    items: CartData[];
    total: string;
  };
};

export type UserMetadata = {
  thread_id: string;
  customer_name: string;
  geo_location: string;
  ip_address: string;
  device_type: string;
  browser: string;
  os: string;
  /** Product pages the shopper opened, in viewing order. */
  viewed_products: ViewedProduct[];
};

export type ViewedProduct = {
  id: string;
  name: string;
  url: string;
  image: string;
  /** Sale price when there is one, in the store's `currency`. */
  price: string | null;
  currency: string;
};

/** Normalised slugs, never the helpdesk provider's numeric codes. */
export type TicketStatus =
  | "open"
  | "snoozed"
  | "waiting_for_customer"
  | "resolved"
  | "closed"
  | "reopen";
export type TicketPriority = "low" | "normal" | "high" | "urgent";

export type ThreadTicketData = {
  id: number;
  ticket_id: string;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  channel: string;
  is_read: boolean;
  /** The conversation it was raised from — lets the UI jump back to it. */
  thread_id: string;
  /** Deep link to the provider, or null for tickets that live only here. */
  ticket_url: string | null;
  created_at: string;
  updated_at: string;
};

export type OrderItemData = {
  sku: string;
  name: string;
  quantity: number;
  price: string;
  product_id: number;
  total_price: string | number;
  price_incl_tax: string | number;
  total_tax_price: string | number;
};

export type OrderShippingAddress = {
  city: string;
  email: string;
  street: string[];
  postcode: string;
  firstname: string;
  telephone: string;
  country_id: string;
  address1: string;
  address2: string;
  company: string;
  country: string;
  country_code: string;
  first_name: string;
  last_name: string;
  latitude: string;
  name: string;
  longitude: string;
  phone: string;
  province: string;
  province_code: string;
  zip: string;
  lastname: string;
};

export type OrderData = {
  id: number;
  order_id: string;
  order_number: string;
  created_at: string;
  currency: string;
  total_price: string;
  subtotal_price: string;
  total_tax: string;
  total_shipping: string;
  total_discounts: string;
  financial_status: string | null;
  fulfillment_status: string | null;
  gateway: string;
  shipping_method: string | null;
  shipping_address: OrderShippingAddress;
  /** Phone on the order itself, when its shipping address has none. */
  customer_phone?: string | null;
  items: OrderItemData[];
  /**
   * Deep link to this order in the store's own admin, for the actions we
   * deliberately do not reimplement — refunds, cancellations, edits.
   *
   * Built server-side rather than here: the shape differs per platform
   * (Shopify's admin.shopify.com/store/<handle>/orders/<id> against
   * Magento's own admin path), and nothing the client holds identifies the
   * store's admin host. Absent until the backend sends it, in which case
   * the button simply does not render.
   */
  admin_url?: string | null;
  /** Product image per ordered variant (`product_id` of an item). */
  item_images?: Record<string, string>;
  tracking_company?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  /** Where the parcel is, as a connected shipping platform reports it; "" until then. */
  shipment_status?: string;
  /** The platform's own words for the status. */
  shipment_label?: string;
  shipment_last_scan?: string;
  shipment_expected_at?: string | null;
  shipment_updated_at?: string | null;
};

export type ThreadCounts = {
  active: number;
  needsHuman: number;
};

export const FetchThreadCounts = createAsyncThunk<
  ThreadCounts,
  { store_code: string }
>("ThreadCounts", async ({ store_code }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      `${ENDPOINTS.fetchThreadCounts()}?store_code=${encodeURIComponent(store_code)}`,
    );
    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;
    return thunkAPI.rejectWithValue(data || "Unable to fetch thread counts.");
  }
});

/**
 * `&key=value` pairs for a set of thread filters.
 *
 * Values are URI-encoded (a tag like "Return & Refund" would otherwise split
 * the query at the "&"); arrays repeat the key so a value that contains a
 * comma survives too. Empty when there is nothing to send.
 */
function filterQuery(filters: ThreadFilters): string {
  return Object.entries(filters)
    .flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value]).map(
        (item) =>
          `&${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`,
      ),
    )
    .join("");
}

export const FetchThreads = createAsyncThunk<ThreadsResponse, GetThreadsArgs>(
  "Threads",
  async (
    {
      store_code = "",
      page = 1,
      limit = 10,
      filters = {},
    }: GetThreadsArgs = {},
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchThreads()}?store_code=${store_code}&page=${page}&page_size=${limit}${filterQuery(filters)}`,
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the threads.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data || "Couldn't fetch the threads.");
    }
  },
);

export const FetchThreadDetails = createAsyncThunk(
  "ThreadDetails",
  async (
    { threadId, storeCode }: { threadId: string; storeCode: string },
    thunkAPI,
  ) => {
    try {
      // Scoped to the selected store, so another store's thread is not found.
      const response = await axiosInstance.get(
        ENDPOINTS.fetchThreadDetails(threadId),
        { params: { store_code: storeCode } },
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the thread details.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the thread details.",
      );
    }
  },
);

export const CreateInternalNote = createAsyncThunk(
  "CreateInternalNote",
  async (
    { threadId, message }: { threadId: string; message: string },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.createInternalNote(),
        {
          thread_id: threadId,
          message,
        },
      );

      return response.data.data as ThreadMessage;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't save the internal note.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't save the internal note.",
      );
    }
  },
);

export const FetchUserMetadata = createAsyncThunk(
  "UserMetadata",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchUserMetadata(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the user metadata.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the user metadata.",
      );
    }
  },
);

export const FetchConversationSummary = createAsyncThunk(
  "ConversationSummary",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchConversationSummary(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the conversation summary.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the conversation summary.",
      );
    }
  },
);

export const FetchFeedbackSequence = createAsyncThunk(
  "FeedbackSequence",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchFeedbackSequence(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the feedback sequence.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the feedback sequence.",
      );
    }
  },
);

export const FetchTags = createAsyncThunk(
  "Tags",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.fetchTags(threadId));
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the tags.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data || "Couldn't fetch the tags.");
    }
  },
);

/**
 * The tags threads carry, each with its thread count, for the Threads page tag
 * chips. Counted against the given filters (the tag filter itself aside), so
 * the chips follow whatever the list is currently narrowed to.
 */
export const FetchThreadTagOptions = createAsyncThunk(
  "ThreadTagOptions",
  async (
    {
      store_code = "",
      filters = {},
    }: { store_code?: string; filters?: ThreadFilters } = {},
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchThreadTagOptions()}?store_code=${encodeURIComponent(store_code)}${filterQuery(filters)}`,
      );
      return response.data.data as ThreadTagOption[];
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch tag options.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data || "Couldn't fetch tag options.");
    }
  },
);

/**
 * One customer issue found when the chat closed, and how it ended. The two
 * message ids point at the customer's question and the reply that settled it
 * (the last reply when it wasn't settled).
 */
export type ThreadResolution = {
  id: number;
  query: string;
  /** The workflow that answered, e.g. "order_status". */
  resolution_type: string;
  /** That workflow's display name; null when none matches. */
  workflow_name: string | null;
  outcome:
    | "answer"
    | "action_done"
    | "products"
    | "policy_outcome"
    | "question_back"
    | "cannot_help"
    | "nothing";
  status: "resolved" | "not_resolved";
  /** Empty when the issue was not resolved. */
  resolved_by: "ai" | "agent" | "";
  resolved_by_name: string | null;
  first_message: number;
  answer_message: number | null;
  answer_text: string | null;
  customer_turns: number;
  reason: string;
  confidence: number;
  resolved_at: string | null;
};

export const FetchThreadResolutions = createAsyncThunk(
  "ThreadResolutions",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchThreadResolutions(threadId),
        { useBackend: true },
      );
      return (response.data?.data ?? []) as ThreadResolution[];
    } catch {
      // A side panel: it says it couldn't load, no toast over the page.
      return thunkAPI.rejectWithValue(null);
    }
  },
);

/** What the AI spent on one chat, in USD, by kind of AI work. */
export type ThreadAICost = {
  total_cost: string;
  calls: number;
  lines: { feature: string; label: string; calls: number; cost: string }[];
};

export const FetchThreadAICost = createAsyncThunk(
  "ThreadAICost",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchThreadAICost(threadId),
        { useBackend: true },
      );
      return (response.data?.data ?? null) as ThreadAICost | null;
    } catch {
      // A hidden card: no toast over the page.
      return thunkAPI.rejectWithValue(null);
    }
  },
);

export const FetchAIInsight = createAsyncThunk(
  "AIInsight",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchAIInsight(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the AI insights.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the AI insights.",
      );
    }
  },
);

export const GenerateAIInsight = createAsyncThunk(
  "GenerateAIInsight",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.generateAIInsight(threadId),
        {},
        // Several model calls in one request.
        { timeout: 90_000 },
      );
      return response.data.data as AIInsightResponse;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't generate the AI insights.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't generate the AI insights.",
      );
    }
  },
);

export const FetchCart = createAsyncThunk(
  "CartData",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchCartData(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      // A 404 simply means no cart data exists for this thread — not an error worth surfacing.
      if (response?.status !== 404) {
        toast.error("Couldn't fetch the cart data.", {
          description: data?.message || "Please try again later.",
        });
      }

      return thunkAPI.rejectWithValue(data || "Couldn't fetch the cart data.");
    }
  },
);

/** Attach an existing customer record to a chat a guest started. */
export const ThreadCustomerLink = createAsyncThunk(
  "ThreadCustomerLink",
  async (
    {
      storeCode,
      threadId,
      customerId,
    }: { storeCode: string; threadId: string; customerId: string },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.post(
        `${ENDPOINTS.threadCustomerLink(threadId)}?store_code=${storeCode}`,
        { customer_id: customerId },
        { useBackend: true },
      );
      toast.success("Customer linked to this conversation.");
      return response.data?.data ?? response.data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't link the customer", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't link the customer");
    }
  },
);

export const FetchFreshdeskTicketId = createAsyncThunk(
  "FreshdeskTicketId",
  async (
    {
      threadId,
      customerId,
      storeCode,
    }: { threadId: string; customerId?: number | null; storeCode: string },
    thunkAPI,
  ) => {
    try {
      // A logged-in customer gets every ticket they've raised with this
      // store; a guest only has the one conversation to show.
      const url = customerId
        ? ENDPOINTS.fetchCustomerTickets(customerId)
        : ENDPOINTS.fetchThreadTickets(threadId);

      const response = await axiosInstance.get(
        `${url}?store_code=${storeCode}`,
        { useBackend: true },
      );
      // Paginated envelope — the card only renders the first page.
      return response.data.data?.results ?? [];
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the Support ticket ID.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the Support ticket ID.",
      );
    }
  },
);

export const UploadMessageAttachments = createAsyncThunk(
  "UploadMessageAttachments",
  async ({ formData }: { formData: FormData }, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.uploadAttachments(),
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Could not upload the selected image(s).", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data || "Please try again later.");
    }
  },
);

export const FetchOrders = createAsyncThunk(
  "OrderData",
  async (threadId: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.fetchOrderData(threadId),
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      // A 404 simply means no cart data exists for this thread — not an error worth surfacing.
      if (response?.status !== 404) {
        toast.error("Couldn't fetch the cart data.", {
          description: data?.message || "Please try again later.",
        });
      }

      return thunkAPI.rejectWithValue(data || "Couldn't fetch the cart data.");
    }
  },
);

export const FetchProducts = createAsyncThunk(
  "FetchProducts",
  async (
    {
      storeCode,
      search = "",
      page = 1,
    }: { storeCode: string; search?: string; page?: number },
    thunkAPI,
  ) => {
    try {
      const params = new URLSearchParams({
        store_code: storeCode,
        page: String(page),
      });
      if (search.trim()) params.set("search", search.trim());

      const response = await axiosInstance.get(
        `${ENDPOINTS.fetchProducts()}?${params.toString()}`,
        { useBackend: true },
      );
      return (response.data?.data ?? null) as ProductListResponse | null;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      return thunkAPI.rejectWithValue(
        response?.data || "Couldn't fetch products.",
      );
    }
  },
);

const ThreadSlice = createSlice({
  name: "Thread",
  initialState: {
    FetchThreadCountsState: {
      FetchThreadCountsIsLoading: false,
      FetchThreadCountsIsSuccess: false,
      FetchThreadCountsIsError: null as null | string | object | unknown,
      FetchThreadCountsData: { active: 0, needsHuman: 0 } as ThreadCounts,
    },
    FetchThreadsState: {
      FetchThreadsIsLoading: false,
      FetchThreadsIsSuccess: false,
      FetchThreadsIsError: null as null | string | object | unknown,
      FetchThreadsListData: {
        count: 0,
        next: null,
        previous: null,
        results: [],
      } as ThreadsResponse,
    },
    FetchThreadDetailsState: {
      FetchThreadDetailsIsLoading: false,
      FetchThreadDetailsIsSuccess: false,
      FetchThreadDetailsIsError: null as null | string | object | unknown,
      FetchThreadDetailsData: {} as ThreadDetails,
    },
    CreateInternalNoteState: {
      CreateInternalNoteIsLoading: false,
      CreateInternalNoteIsSuccess: false,
      CreateInternalNoteIsError: null as null | string | object | unknown,
    },
    FetchUserMetadataState: {
      FetchUserMetadataIsLoading: false,
      FetchUserMetadataIsSuccess: false,
      FetchUserMetadataIsError: null as null | string | object | unknown,
      FetchUserMetadataData: {} as UserMetadata,
    },
    FetchConversationSummaryState: {
      FetchConversationSummaryIsLoading: false,
      FetchConversationSummaryIsSuccess: false,
      FetchConversationSummaryIsError: null as null | string | object | unknown,
      FetchConversationSummaryData: {} as ThreadSummary,
    },
    FetchFeedbackSequenceState: {
      FetchFeedbackSequenceIsLoading: false,
      FetchFeedbackSequenceIsSuccess: false,
      FetchFeedbackSequenceIsError: null as null | string | object | unknown,
      FetchFeedbackSequenceData: { feedback: null } as FeedbackSequenceData,
    },
    FetchTagsState: {
      FetchTagsIsLoading: false,
      FetchTagsIsSuccess: false,
      FetchTagsIsError: null as null | string | object | unknown,
      FetchTags: [] as string[],
    },
    FetchThreadTagOptionsState: {
      FetchThreadTagOptionsIsLoading: false,
      FetchThreadTagOptionsIsSuccess: false,
      FetchThreadTagOptionsIsError: null as null | string | object | unknown,
      FetchThreadTagOptionsData: [] as ThreadTagOption[],
    },
    FetchThreadResolutionsState: {
      FetchThreadResolutionsIsLoading: false,
      FetchThreadResolutionsIsError: false,
      FetchThreadResolutionsData: [] as ThreadResolution[],
    },
    FetchThreadAICostState: {
      FetchThreadAICostIsLoading: false,
      FetchThreadAICostIsError: false,
      FetchThreadAICostData: null as ThreadAICost | null,
    },
    FetchAIInsightState: {
      FetchAIInsightIsLoading: false,
      FetchAIInsightIsSuccess: false,
      FetchAIInsightIsError: null as null | string | object | unknown,
      FetchAIInsightData: {} as AIInsightResponse,
    },
    GenerateAIInsightState: {
      GenerateAIInsightIsLoading: false,
      GenerateAIInsightIsSuccess: false,
      GenerateAIInsightIsError: null as null | string | object | unknown,
      GenerateAIInsightData: {} as AIInsightResponse,
    },
    FetchCartDataState: {
      FetchCartDataIsLoading: false,
      FetchCartDataIsSuccess: false,
      FetchCartDataIsError: null as null | string | object | unknown,
      FetchCartData: {} as CartDataResponse,
    },
    FetchFreshdeskTicketIdState: {
      FetchFreshdeskTicketIdIsLoading: false,
      FetchFreshdeskTicketIdIsSuccess: false,
      FetchFreshdeskTicketIdIsError: null as null | string | object | unknown,
      FetchFreshdeskTicketIdData: [] as ThreadTicketData[],
    },
    UploadMessageAttachmentsState: {
      UploadMessageAttachmentsIsLoading: false,
      UploadMessageAttachmentsIsSuccess: false,
      UploadMessageAttachmentsIsError: null as null | string | object | unknown,
    },
    FetchOrderDataState: {
      FetchOrderDataIsLoading: false,
      FetchOrderDataIsSuccess: false,
      FetchOrderDataIsError: null as null | string | object | unknown,
      FetchOrderData: [] as OrderData[],
    },
    FetchProductsState: {
      FetchProductsIsLoading: false,
      FetchProductsIsSuccess: false,
      FetchProductsIsError: null as null | string | object | unknown,
      FetchProductsData: null as ProductListResponse | null,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchThreadCounts.pending, (state) => {
        state.FetchThreadCountsState.FetchThreadCountsIsLoading = true;
        state.FetchThreadCountsState.FetchThreadCountsIsError = null;
        state.FetchThreadCountsState.FetchThreadCountsIsSuccess = false;
      })
      .addCase(FetchThreadCounts.fulfilled, (state, action) => {
        state.FetchThreadCountsState.FetchThreadCountsIsLoading = false;
        state.FetchThreadCountsState.FetchThreadCountsData = action.payload;
        state.FetchThreadCountsState.FetchThreadCountsIsSuccess = true;
      })
      .addCase(FetchThreadCounts.rejected, (state, action) => {
        state.FetchThreadCountsState.FetchThreadCountsIsLoading = false;
        state.FetchThreadCountsState.FetchThreadCountsIsError = action.payload;
        state.FetchThreadCountsState.FetchThreadCountsIsSuccess = false;
      })
      .addCase(FetchThreads.pending, (state, action) => {
        if (action.meta.arg?.skipListStateUpdate) return;
        state.FetchThreadsState.FetchThreadsIsLoading = true;
        state.FetchThreadsState.FetchThreadsIsError = null;
        state.FetchThreadsState.FetchThreadsIsSuccess = false;
      })
      .addCase(FetchThreads.fulfilled, (state, action) => {
        if (action.meta.arg?.skipListStateUpdate) return;
        state.FetchThreadsState.FetchThreadsIsLoading = false;
        state.FetchThreadsState.FetchThreadsListData = action.payload;
        state.FetchThreadsState.FetchThreadsIsSuccess = true;
      })
      .addCase(FetchThreads.rejected, (state, action) => {
        if (action.meta.arg?.skipListStateUpdate) return;
        state.FetchThreadsState.FetchThreadsIsLoading = false;
        state.FetchThreadsState.FetchThreadsIsError = action.payload;
        state.FetchThreadsState.FetchThreadsIsSuccess = false;
      })
      .addCase(FetchThreadDetails.pending, (state) => {
        state.FetchThreadDetailsState.FetchThreadDetailsIsLoading = true;
        state.FetchThreadDetailsState.FetchThreadDetailsIsError = null;
        state.FetchThreadDetailsState.FetchThreadDetailsIsSuccess = false;
      })
      .addCase(FetchThreadDetails.fulfilled, (state, action) => {
        state.FetchThreadDetailsState.FetchThreadDetailsIsLoading = false;
        state.FetchThreadDetailsState.FetchThreadDetailsData = action.payload;
        state.FetchThreadDetailsState.FetchThreadDetailsIsSuccess = true;
      })
      .addCase(FetchThreadDetails.rejected, (state, action) => {
        state.FetchThreadDetailsState.FetchThreadDetailsIsLoading = false;
        state.FetchThreadDetailsState.FetchThreadDetailsIsError =
          action.payload;
        state.FetchThreadDetailsState.FetchThreadDetailsIsSuccess = false;
        // Drop what was held: after a store switch it is this same thread as
        // the previous store saw it, and keeping it would leave that thread
        // on screen instead of redirecting on "Invalid thread ID".
        state.FetchThreadDetailsState.FetchThreadDetailsData =
          {} as ThreadDetails;
      })
      .addCase(CreateInternalNote.pending, (state) => {
        state.CreateInternalNoteState.CreateInternalNoteIsLoading = true;
        state.CreateInternalNoteState.CreateInternalNoteIsError = null;
        state.CreateInternalNoteState.CreateInternalNoteIsSuccess = false;
      })
      .addCase(CreateInternalNote.fulfilled, (state) => {
        state.CreateInternalNoteState.CreateInternalNoteIsLoading = false;
        state.CreateInternalNoteState.CreateInternalNoteIsSuccess = true;
      })
      .addCase(CreateInternalNote.rejected, (state, action) => {
        state.CreateInternalNoteState.CreateInternalNoteIsLoading = false;
        state.CreateInternalNoteState.CreateInternalNoteIsError =
          action.payload;
        state.CreateInternalNoteState.CreateInternalNoteIsSuccess = false;
      })
      .addCase(FetchUserMetadata.pending, (state) => {
        state.FetchUserMetadataState.FetchUserMetadataIsLoading = true;
        state.FetchUserMetadataState.FetchUserMetadataIsError = null;
        state.FetchUserMetadataState.FetchUserMetadataIsSuccess = false;
      })
      .addCase(FetchUserMetadata.fulfilled, (state, action) => {
        state.FetchUserMetadataState.FetchUserMetadataIsLoading = false;
        state.FetchUserMetadataState.FetchUserMetadataData = action.payload;
        state.FetchUserMetadataState.FetchUserMetadataIsSuccess = true;
      })
      .addCase(FetchUserMetadata.rejected, (state, action) => {
        state.FetchUserMetadataState.FetchUserMetadataIsLoading = false;
        state.FetchUserMetadataState.FetchUserMetadataIsError = action.payload;
        state.FetchUserMetadataState.FetchUserMetadataIsSuccess = false;
      })
      .addCase(FetchConversationSummary.pending, (state) => {
        state.FetchConversationSummaryState.FetchConversationSummaryIsLoading = true;
        state.FetchConversationSummaryState.FetchConversationSummaryIsError =
          null;
        state.FetchConversationSummaryState.FetchConversationSummaryIsSuccess = false;
      })
      .addCase(FetchConversationSummary.fulfilled, (state, action) => {
        state.FetchConversationSummaryState.FetchConversationSummaryIsLoading = false;
        state.FetchConversationSummaryState.FetchConversationSummaryData =
          action.payload;
        state.FetchConversationSummaryState.FetchConversationSummaryIsSuccess = true;
      })
      .addCase(FetchConversationSummary.rejected, (state, action) => {
        state.FetchConversationSummaryState.FetchConversationSummaryIsLoading = false;
        state.FetchConversationSummaryState.FetchConversationSummaryIsError =
          action.payload;
        state.FetchConversationSummaryState.FetchConversationSummaryIsSuccess = false;
      })
      .addCase(FetchFeedbackSequence.pending, (state) => {
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsLoading = true;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsError = null;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsSuccess = false;
      })
      .addCase(FetchFeedbackSequence.fulfilled, (state, action) => {
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsLoading = false;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceData =
          action.payload;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsSuccess = true;
      })
      .addCase(FetchFeedbackSequence.rejected, (state, action) => {
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsLoading = false;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsError =
          action.payload;
        state.FetchFeedbackSequenceState.FetchFeedbackSequenceIsSuccess = false;
      })
      .addCase(FetchTags.pending, (state) => {
        state.FetchTagsState.FetchTagsIsLoading = true;
        state.FetchTagsState.FetchTagsIsError = null;
        state.FetchTagsState.FetchTagsIsSuccess = false;
      })
      .addCase(FetchTags.fulfilled, (state, action) => {
        state.FetchTagsState.FetchTagsIsLoading = false;
        state.FetchTagsState.FetchTags = action.payload;
        state.FetchTagsState.FetchTagsIsSuccess = true;
      })
      .addCase(FetchTags.rejected, (state, action) => {
        state.FetchTagsState.FetchTagsIsLoading = false;
        state.FetchTagsState.FetchTagsIsError = action.payload;
        state.FetchTagsState.FetchTagsIsSuccess = false;
      })
      .addCase(FetchThreadTagOptions.pending, (state) => {
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsLoading = true;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsError = null;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsSuccess = false;
      })
      .addCase(FetchThreadTagOptions.fulfilled, (state, action) => {
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsLoading = false;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsData =
          action.payload;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsSuccess = true;
      })
      .addCase(FetchThreadTagOptions.rejected, (state, action) => {
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsLoading = false;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsError =
          action.payload;
        state.FetchThreadTagOptionsState.FetchThreadTagOptionsIsSuccess = false;
      })
      .addCase(FetchThreadResolutions.pending, (state) => {
        state.FetchThreadResolutionsState.FetchThreadResolutionsIsLoading = true;
        state.FetchThreadResolutionsState.FetchThreadResolutionsIsError = false;
        // Another thread's issues must not show while this one loads.
        state.FetchThreadResolutionsState.FetchThreadResolutionsData = [];
      })
      .addCase(FetchThreadResolutions.fulfilled, (state, action) => {
        state.FetchThreadResolutionsState.FetchThreadResolutionsIsLoading = false;
        state.FetchThreadResolutionsState.FetchThreadResolutionsData =
          action.payload;
      })
      .addCase(FetchThreadResolutions.rejected, (state) => {
        state.FetchThreadResolutionsState.FetchThreadResolutionsIsLoading = false;
        state.FetchThreadResolutionsState.FetchThreadResolutionsIsError = true;
      })
      .addCase(FetchThreadAICost.pending, (state) => {
        state.FetchThreadAICostState.FetchThreadAICostIsLoading = true;
        state.FetchThreadAICostState.FetchThreadAICostIsError = false;
        // Another thread's cost must not show while this one loads.
        state.FetchThreadAICostState.FetchThreadAICostData = null;
      })
      .addCase(FetchThreadAICost.fulfilled, (state, action) => {
        state.FetchThreadAICostState.FetchThreadAICostIsLoading = false;
        state.FetchThreadAICostState.FetchThreadAICostData = action.payload;
      })
      .addCase(FetchThreadAICost.rejected, (state) => {
        state.FetchThreadAICostState.FetchThreadAICostIsLoading = false;
        state.FetchThreadAICostState.FetchThreadAICostIsError = true;
      })
      .addCase(FetchAIInsight.pending, (state) => {
        state.FetchAIInsightState.FetchAIInsightIsLoading = true;
        state.FetchAIInsightState.FetchAIInsightIsError = null;
        state.FetchAIInsightState.FetchAIInsightIsSuccess = false;
      })
      .addCase(FetchAIInsight.fulfilled, (state, action) => {
        state.FetchAIInsightState.FetchAIInsightIsLoading = false;
        state.FetchAIInsightState.FetchAIInsightData = action.payload;
        state.FetchAIInsightState.FetchAIInsightIsSuccess = true;
      })
      .addCase(FetchAIInsight.rejected, (state, action) => {
        state.FetchAIInsightState.FetchAIInsightIsLoading = false;
        state.FetchAIInsightState.FetchAIInsightIsError = action.payload;
        state.FetchAIInsightState.FetchAIInsightIsSuccess = false;
      })
      .addCase(GenerateAIInsight.pending, (state) => {
        state.GenerateAIInsightState.GenerateAIInsightIsLoading = true;
        state.GenerateAIInsightState.GenerateAIInsightIsError = null;
        state.GenerateAIInsightState.GenerateAIInsightIsSuccess = false;
      })
      .addCase(GenerateAIInsight.fulfilled, (state, action) => {
        state.GenerateAIInsightState.GenerateAIInsightIsLoading = false;
        state.GenerateAIInsightState.GenerateAIInsightData = action.payload;
        state.GenerateAIInsightState.GenerateAIInsightIsSuccess = true;
        // The page shows the fetched insights, so the new ones go there too.
        state.FetchAIInsightState.FetchAIInsightData = action.payload;
      })
      .addCase(GenerateAIInsight.rejected, (state, action) => {
        state.GenerateAIInsightState.GenerateAIInsightIsLoading = false;
        state.GenerateAIInsightState.GenerateAIInsightIsError = action.payload;
        state.GenerateAIInsightState.GenerateAIInsightIsSuccess = false;
      })
      .addCase(FetchCart.pending, (state) => {
        state.FetchCartDataState.FetchCartDataIsLoading = true;
        state.FetchCartDataState.FetchCartDataIsError = null;
        state.FetchCartDataState.FetchCartDataIsSuccess = false;
      })
      .addCase(FetchCart.fulfilled, (state, action) => {
        state.FetchCartDataState.FetchCartDataIsLoading = false;
        state.FetchCartDataState.FetchCartData = action.payload;
        state.FetchCartDataState.FetchCartDataIsSuccess = true;
      })
      .addCase(FetchCart.rejected, (state, action) => {
        state.FetchCartDataState.FetchCartDataIsLoading = false;
        state.FetchCartDataState.FetchCartDataIsError = action.payload;
        state.FetchCartDataState.FetchCartDataIsSuccess = false;
      })
      .addCase(FetchFreshdeskTicketId.pending, (state) => {
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsLoading = true;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsError = null;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsSuccess = false;
      })
      .addCase(FetchFreshdeskTicketId.fulfilled, (state, action) => {
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsLoading = false;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdData =
          action.payload;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsSuccess = true;
      })
      .addCase(FetchFreshdeskTicketId.rejected, (state, action) => {
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsLoading = false;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsError =
          action.payload;
        state.FetchFreshdeskTicketIdState.FetchFreshdeskTicketIdIsSuccess = false;
      })
      .addCase(UploadMessageAttachments.pending, (state) => {
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsLoading = true;
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsError =
          null;
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsSuccess = false;
      })
      .addCase(UploadMessageAttachments.fulfilled, (state) => {
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsLoading = false;
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsSuccess = true;
      })
      .addCase(UploadMessageAttachments.rejected, (state, action) => {
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsLoading = false;
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsError =
          action.payload;
        state.UploadMessageAttachmentsState.UploadMessageAttachmentsIsSuccess = false;
      })
      .addCase(FetchOrders.pending, (state) => {
        state.FetchOrderDataState.FetchOrderDataIsLoading = true;
        state.FetchOrderDataState.FetchOrderDataIsError = null;
        state.FetchOrderDataState.FetchOrderDataIsSuccess = false;
      })
      .addCase(FetchOrders.fulfilled, (state, action) => {
        state.FetchOrderDataState.FetchOrderDataIsLoading = false;
        state.FetchOrderDataState.FetchOrderData = action.payload;
        state.FetchOrderDataState.FetchOrderDataIsSuccess = true;
      })
      .addCase(FetchOrders.rejected, (state, action) => {
        state.FetchOrderDataState.FetchOrderDataIsLoading = false;
        state.FetchOrderDataState.FetchOrderDataIsError = action.payload;
        state.FetchOrderDataState.FetchOrderDataIsSuccess = false;
      })
      .addCase(FetchProducts.pending, (state) => {
        state.FetchProductsState.FetchProductsIsLoading = true;
        state.FetchProductsState.FetchProductsIsError = null;
        state.FetchProductsState.FetchProductsIsSuccess = false;
      })
      .addCase(FetchProducts.fulfilled, (state, action) => {
        state.FetchProductsState.FetchProductsIsLoading = false;
        state.FetchProductsState.FetchProductsData = action.payload;
        state.FetchProductsState.FetchProductsIsSuccess = true;
      })
      .addCase(FetchProducts.rejected, (state, action) => {
        state.FetchProductsState.FetchProductsIsLoading = false;
        state.FetchProductsState.FetchProductsIsError = action.payload;
        state.FetchProductsState.FetchProductsIsSuccess = false;
      });
  },
});

export default ThreadSlice.reducer;
