import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { bestErrorMessage, errorEnvelope } from "@/lib/api-errors";
import { ENDPOINTS } from "@/lib/config";
import type { StoreHolder } from "@/redux/api-slice/stores-slice";
import { axiosInstance } from "../axios-config";

export type ShopifyConnectedStore = {
  store_code: string;
  store_name: string;
  webhooks: {
    subscribed: string[];
    existing: string[];
    /** topic → reason. The store is connected even when this is non-empty. */
    failed: Record<string, string>;
  };
};

export type OnboardingStatus = {
  onboarding_pending: boolean;
  onboarding_step: string | null;
  /** Every connected store; each carries the widget key issued for it. */
  stores: OnboardingStore[];
};

export type OnboardingStore = {
  code: string;
  name: string;
  platform: string;
  widget_key: string;
  /** Theme editor link that switches on the chat embed; set only for
   * stores on the StoreSignal Shopify app, which need no pasted snippet. */
  embed_url: string | null;
};

/** What the dashboard may set the step to; the backend owns the rest. */
export type OnboardingOutcome = "brand_voice" | "completed" | "skipped";

export const FetchOnboardingStatus = createAsyncThunk(
  "FetchOnboardingStatus",
  async (_, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.companyOnboarding(), {
        useBackend: true,
      });
      return response.data.data as OnboardingStatus;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't load your setup progress.", {
        description: data?.message || "Please try again later.",
      });
      return thunkAPI.rejectWithValue(
        data || "Couldn't load your setup progress.",
      );
    }
  },
);

export const UpdateOnboardingStep = createAsyncThunk(
  "UpdateOnboardingStep",
  async (onboardingStep: OnboardingOutcome, thunkAPI) => {
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.companyOnboarding(),
        { onboarding_step: onboardingStep },
      );
      // Moving between steps is silent; only the end of setup is announced.
      if (onboardingStep === "completed") {
        toast.success("You're all set");
      } else if (onboardingStep === "skipped") {
        toast.success("Setup finished — you can finish the rest later");
      }
      return response.data.data as Partial<OnboardingStatus>;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't update your setup", {
        description: data?.message || "Try again in a moment.",
      });
      return thunkAPI.rejectWithValue(data || "Couldn't update your setup");
    }
  },
);

/** Shopify's install page for the public app (the backend builds it). */
export const GetShopifyInstallLink = createAsyncThunk<string, void>(
  "GetShopifyInstallLink",
  async (_, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.shopifyInstallLink(), {
        useBackend: true,
      });
      return response.data.data.install_url as string;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // A 401 signs the user out (axios interceptor); no error toast then.
      if (response?.status !== 401) {
        toast.error("Couldn't open Shopify", {
          description: bestErrorMessage(
            errorEnvelope(error),
            "Please try again in a minute.",
          ),
        });
      }
      return thunkAPI.rejectWithValue(response?.status);
    }
  },
);

/** A custom store as the backend created it. */
export type CustomStore = {
  url: string;
  name: string;
  code: string;
  platform: "custom";
};

/**
 * Add a custom (non-Shopify) store by its website address. Our team sets up
 * its connection afterwards; the backend validates the address and the plan's
 * store limit.
 */
export const CreateCustomStore = createAsyncThunk<CustomStore, string>(
  "CreateCustomStore",
  async (url, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        ENDPOINTS.createCustomStore(),
        { url },
        { useBackend: true },
      );
      toast.success(response.data?.message || "Store added");
      return response.data.data as CustomStore;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      // A 401 signs the user out (axios interceptor); no error toast then.
      if (response?.status !== 401) {
        toast.error("Couldn't add the store", {
          description: bestErrorMessage(
            errorEnvelope(error),
            "Please try again in a minute.",
          ),
        });
      }
      return thunkAPI.rejectWithValue(response?.status);
    }
  },
);

export const StartShopifyOauth = createAsyncThunk<
  { authorize_url: string | null },
  { launch: Record<string, string>; redirectToSetting?: boolean },
  // The HTTP status tells the caller whether the session ran out (401).
  // A `holder` names the other account the store is active in.
  {
    rejectValue: { status?: number; message?: string; holder?: StoreHolder };
  }
>(
  "StartShopifyOauth",
  async (
    {
      launch,
      redirectToSetting = false,
    }: {
      /** The signed query Shopify opened our app with after the install
       * (shop, timestamp, host, hmac...), forwarded untouched: the backend
       * verifies its HMAC to trust the shop. */
      launch: Record<string, string>;
      /** True when the install started from Settings → Stores: Shopify then
       * sends the user back to /settings/store, and a never-finished
       * onboarding is marked completed instead of advancing to go-live. */
      redirectToSetting?: boolean;
    },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.post(ENDPOINTS.shopifyOauthStart(), {
        launch,
        ...(redirectToSetting && { redirect_to_setting: true }),
      });
      const data = response.data.data as {
        authorize_url: string | null;
        holder?: StoreHolder | null;
      };
      // Active in another account (an answer, not an error): the caller
      // shows who holds it.
      if (data?.holder) {
        return thunkAPI.rejectWithValue({
          status: response.status,
          message: response.data?.message,
          holder: data.holder,
        });
      }
      // authorize_url is null when the store is already live on the public
      // app (opened from the Shopify admin): nothing to connect.
      return { authorize_url: data?.authorize_url ?? null };
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const message = bestErrorMessage(
        errorEnvelope(error),
        "Please try again later.",
      );
      // A 401 signs the user out (axios interceptor); no error toast then.
      if (response?.status !== 401) {
        // A launch that fails its signature or is too old says so in a
        // field error, which bestErrorMessage prefers.
        toast.error("Couldn't start the Shopify connection", {
          description: message,
        });
      }
      return thunkAPI.rejectWithValue({ status: response?.status, message });
    }
  },
);

export const CompleteShopifyOauth = createAsyncThunk(
  "CompleteShopifyOauth",
  // The query string Shopify redirected back with, forwarded untouched:
  // the backend verifies its HMAC over every parameter.
  async (search: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.shopifyOauthCallback()}?${search}`,
        { useBackend: true },
      );
      const data = response.data.data as ShopifyConnectedStore & {
        holder?: StoreHolder;
      };
      // Became active in another account while the user was on Shopify
      // (an answer, not an error): the caller shows who holds it.
      if (data?.holder) {
        return thunkAPI.rejectWithValue({
          message: response.data?.message,
          holder: data.holder,
        });
      }
      const failed = Object.keys(data?.webhooks?.failed ?? {});
      if (failed.length) {
        toast.warning(
          response?.data?.message || "Store connected, some webhooks failed",
          { description: `Not subscribed: ${failed.join(", ")}.` },
        );
      } else {
        toast.success(response?.data?.message || "Shopify store connected");
      }
      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      toast.error("Couldn't finish the Shopify connection", {
        description:
          data?.message || "Shopify didn't complete the handshake. Try again.",
      });
      return thunkAPI.rejectWithValue(
        data || "Couldn't finish the Shopify connection",
      );
    }
  },
);

const OnboardingSlice = createSlice({
  name: "Onboarding",
  initialState: {
    FetchOnboardingStatusState: {
      FetchOnboardingStatusIsLoading: false,
      FetchOnboardingStatusIsSuccess: false,
      FetchOnboardingStatusIsError: null as null | string | object,
      FetchOnboardingStatusData: null as OnboardingStatus | null,
    },
    UpdateOnboardingStepState: {
      UpdateOnboardingStepIsLoading: false,
      UpdateOnboardingStepIsSuccess: false,
      UpdateOnboardingStepIsError: null as null | string | object,
    },
    StartShopifyOauthState: {
      StartShopifyOauthIsLoading: false,
      StartShopifyOauthIsSuccess: false,
      StartShopifyOauthIsError: null as null | string | object,
    },
    CompleteShopifyOauthState: {
      CompleteShopifyOauthIsLoading: false,
      CompleteShopifyOauthIsSuccess: false,
      CompleteShopifyOauthIsError: null as null | string | object,
      CompleteShopifyOauthData: null as ShopifyConnectedStore | null,
    },
  },
  reducers: {
    // The fulfilled case leaves loading on for the hop to Shopify; a Back
    // from there can restore the page with the button still spinning.
    resetStartShopifyOauth: (state) => {
      state.StartShopifyOauthState.StartShopifyOauthIsLoading = false;
      state.StartShopifyOauthState.StartShopifyOauthIsSuccess = false;
      state.StartShopifyOauthState.StartShopifyOauthIsError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(FetchOnboardingStatus.pending, (state) => {
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsLoading = true;
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsSuccess = false;
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsError = null;
      })
      .addCase(FetchOnboardingStatus.fulfilled, (state, action) => {
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsLoading = false;
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsSuccess = true;
        state.FetchOnboardingStatusState.FetchOnboardingStatusData =
          action.payload;
      })
      .addCase(FetchOnboardingStatus.rejected, (state, action) => {
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsLoading = false;
        state.FetchOnboardingStatusState.FetchOnboardingStatusIsError =
          action.payload as string | object;
      })
      .addCase(UpdateOnboardingStep.pending, (state) => {
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsLoading = true;
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsSuccess = false;
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsError = null;
      })
      .addCase(UpdateOnboardingStep.fulfilled, (state, action) => {
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsLoading = false;
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsSuccess = true;
        // Keep the read slot in step so the drawer reflects it immediately.
        if (state.FetchOnboardingStatusState.FetchOnboardingStatusData) {
          Object.assign(
            state.FetchOnboardingStatusState.FetchOnboardingStatusData,
            action.payload,
          );
        }
      })
      .addCase(UpdateOnboardingStep.rejected, (state, action) => {
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsLoading = false;
        state.UpdateOnboardingStepState.UpdateOnboardingStepIsError =
          action.payload as string | object;
      })
      .addCase(StartShopifyOauth.pending, (state) => {
        state.StartShopifyOauthState.StartShopifyOauthIsLoading = true;
        state.StartShopifyOauthState.StartShopifyOauthIsSuccess = false;
        state.StartShopifyOauthState.StartShopifyOauthIsError = null;
      })
      .addCase(StartShopifyOauth.fulfilled, (state, action) => {
        // Loading stays true on purpose when the browser is about to leave
        // for Shopify, so the "Finishing" state holds until it does. An
        // already-connected store goes nowhere, so it ends here.
        state.StartShopifyOauthState.StartShopifyOauthIsLoading =
          !!action.payload.authorize_url;
        state.StartShopifyOauthState.StartShopifyOauthIsSuccess = true;
      })
      .addCase(StartShopifyOauth.rejected, (state, action) => {
        state.StartShopifyOauthState.StartShopifyOauthIsLoading = false;
        state.StartShopifyOauthState.StartShopifyOauthIsError =
          action.payload as string | object;
      })
      .addCase(CompleteShopifyOauth.pending, (state) => {
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsLoading = true;
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsSuccess = false;
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsError = null;
      })
      .addCase(CompleteShopifyOauth.fulfilled, (state, action) => {
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsLoading = false;
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsSuccess = true;
        state.CompleteShopifyOauthState.CompleteShopifyOauthData =
          action.payload;
      })
      .addCase(CompleteShopifyOauth.rejected, (state, action) => {
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsLoading = false;
        state.CompleteShopifyOauthState.CompleteShopifyOauthIsError =
          action.payload as string | object;
      });
  },
});

export const { resetStartShopifyOauth } = OnboardingSlice.actions;

export default OnboardingSlice.reducer;
