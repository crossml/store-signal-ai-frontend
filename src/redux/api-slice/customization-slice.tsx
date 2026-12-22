import { ENDPOINTS } from "@/lib/config";
import { axiosInstance } from "@/redux/axios-config";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { toast } from "sonner";
import { isAxiosError } from "axios";

export type SettingsSectionHandle = {
  validate: () => Promise<boolean>;
  save: () => Promise<boolean>;
  discard: () => void;
  isDirty: () => boolean;
  isLoading: () => boolean;
};

export type WidgetQuickAction = {
  id?: number;
  name: string;
  message: string;
};

export type WidgetQuickLink = {
  id?: number;
  name: string;
  url: string;
  priority: number;
  is_active: boolean;
};

export type AiDisclaimer = {
  title?: string | null;
  description?: string | null;
};

/** Where the chat button sits on the storefront. */
export type LauncherPosition =
  | "bottom_left"
  | "bottom_center"
  | "bottom_right"
  | "center_left"
  | "center_right";

/** What a part of the widget shows: its icon, its text or both. */
export type DisplayStyle = "icon_text" | "icon_only" | "text_only";

export type UpdateWidgetCustomizationPayload = {
  is_home_page_enabled?: boolean;
  is_quick_actions_enabled?: boolean;
  is_quick_links_enabled?: boolean;
  store?: number;
  primary_color?: string;
  secondary_color?: string;
  tertiary_color?: string;
  logo?: string | null;
  welcome_message?: string;
  greeting_message?: string;
  quick_actions?: WidgetQuickAction[];
  quick_links?: WidgetQuickLink[];
  ai_disclaimer_title?: string | null;
  ai_disclaimer_description?: string | null;
  is_chat_suggestions_enabled?: boolean;
  is_hesitation_help_enabled?: boolean;
  launcher_position?: LauncherPosition;
  launcher_display?: DisplayStyle;
  launcher_mobile_display?: DisplayStyle;
  launcher_texts?: string[];
  thinking_display?: DisplayStyle;
  thinking_texts?: string[];
};

export type WidgetCustomizationDataResponse = {
  is_home_page_enabled?: boolean;
  is_quick_actions_enabled?: boolean;
  is_quick_links_enabled?: boolean;
  id: number;
  store: number;
  primary_color: string | null;
  secondary_color: string | null;
  tertiary_color: string | null;
  logo: string | null;
  welcome_message: string;
  greeting_message: string;
  quick_actions: WidgetQuickAction[];
  quick_links: WidgetQuickLink[];
  ai_disclaimer_title?: string | null;
  ai_disclaimer_description?: string | null;
  is_chat_suggestions_enabled?: boolean;
  is_hesitation_help_enabled?: boolean;
  launcher_position: LauncherPosition;
  launcher_display: DisplayStyle;
  launcher_mobile_display: DisplayStyle;
  launcher_texts: string[];
  thinking_display: DisplayStyle;
  thinking_texts: string[];
  created_at: string;
  updated_at: string;
};

export const FetchWidgetCustomization = createAsyncThunk(
  "customization/fetchWidgetCustomization",
  async (storeId: number, thunkAPI) => {
    try {
      // Widget customization is not ported to the Next.js API — read it
      // from the Django backend.
      const response = await axiosInstance.get(
        `${ENDPOINTS.widgetCustomization(storeId)}`,
        {
          useBackend: true,
        },
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;

      // A store with no customization yet is expected — treat it as an
      // empty record (create mode) rather than a hard error.
      if (response?.status === 404) {
        return null;
      }

      const data = response?.data;

      toast.error("Couldn't fetch customization metrics.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch customization metrics.",
      );
    }
  },
);

export const UpdateWidgetCustomization = createAsyncThunk(
  "customization/updateWidgetCustomization",
  async (
    {
      storeId,
      payload,
    }: { storeId: number; payload: UpdateWidgetCustomizationPayload },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.put(
        `${ENDPOINTS.widgetCustomization(storeId)}`,
        payload,
      );
      const data = response.data.data;

      toast.success(
        response?.data?.message || "Widget customization updated successfully",
      );
      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't update widget customization.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't update widget customization.",
      );
    }
  },
);

export const UpdateHomePageEnabled = createAsyncThunk(
  "customization/updateHomePageEnabled",
  async (
    { storeId, enabled }: { storeId: number; enabled: boolean },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.patch(
        `${ENDPOINTS.widgetCustomization(storeId)}`,
        {
          store: storeId,
          is_home_page_enabled: enabled,
        },
        { useBackend: true },
      );

      return response.data.data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't update homepage settings.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't update homepage settings.",
      );
    }
  },
);

export const UpdateWidgetCustomizationWithImage = createAsyncThunk(
  "customization/updateWidgetCustomizationWithImage",
  async (
    {
      storeId,
      payload,
      logoFile,
    }: {
      storeId: number;
      payload: UpdateWidgetCustomizationPayload;
      logoFile?: File | null;
    },
    thunkAPI,
  ) => {
    try {
      const formData = new FormData();
      // A new image goes up as a file; an empty value removes the saved one.
      if (logoFile) {
        formData.append("logo", logoFile);
      } else if (payload.logo === null) {
        formData.append("logo", "");
      }

      const scalarKeys = [
        "store",
        "is_quick_actions_enabled",
        "is_quick_links_enabled",
        "primary_color",
        "secondary_color",
        "tertiary_color",
        "welcome_message",
        "greeting_message",
        "launcher_position",
        "launcher_display",
        "launcher_mobile_display",
        "thinking_display",
      ] as const;

      for (const key of scalarKeys) {
        const value = (payload as Record<string, unknown>)[key];
        if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      }

      if (payload.quick_actions !== undefined) {
        formData.append("quick_actions", JSON.stringify(payload.quick_actions));
      }
      if (payload.quick_links !== undefined) {
        formData.append("quick_links", JSON.stringify(payload.quick_links));
      }
      if (payload.launcher_texts !== undefined) {
        formData.append(
          "launcher_texts",
          JSON.stringify(payload.launcher_texts),
        );
      }
      if (payload.thinking_texts !== undefined) {
        formData.append(
          "thinking_texts",
          JSON.stringify(payload.thinking_texts),
        );
      }
      if (payload.ai_disclaimer_title !== undefined) {
        formData.append(
          "ai_disclaimer_title",
          payload.ai_disclaimer_title ?? "",
        );
      }
      if (payload.ai_disclaimer_description !== undefined) {
        formData.append(
          "ai_disclaimer_description",
          payload.ai_disclaimer_description ?? "",
        );
      }

      if (payload.is_chat_suggestions_enabled !== undefined) {
        formData.append(
          "is_chat_suggestions_enabled",
          String(payload.is_chat_suggestions_enabled),
        );
      }

      if (payload.is_hesitation_help_enabled !== undefined) {
        formData.append(
          "is_hesitation_help_enabled",
          String(payload.is_hesitation_help_enabled),
        );
      }

      const response = await axiosInstance.patch(
        `${ENDPOINTS.widgetCustomization(storeId)}`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      const data = response.data.data;

      toast.success(
        response?.data?.message || "Widget customization updated successfully",
      );
      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't update widget customization.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't update widget customization.",
      );
    }
  },
);

const CustomizationSlice = createSlice({
  name: "Customization",
  initialState: {
    FetchWidgetCustomizationState: {
      FetchWidgetCustomizationIsLoading: false,
      FetchWidgetCustomizationIsSuccess: false,
      FetchWidgetCustomizationIsError: null as null | string | object,
      FetchWidgetCustomizationData:
        null as null | WidgetCustomizationDataResponse,
    },
    UpdateWidgetCustomizationState: {
      UpdateWidgetCustomizationIsLoading: false,
      UpdateWidgetCustomizationIsSuccess: false,
      UpdateWidgetCustomizationIsError: null as null | string | object,
    },
    UpdateWidgetCustomizationWithImageState: {
      UpdateWidgetCustomizationWithImageIsLoading: false,
      UpdateWidgetCustomizationWithImageIsSuccess: false,
      UpdateWidgetCustomizationWithImageIsError: null as null | string | object,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchWidgetCustomization.pending, (state) => {
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsLoading = true;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsSuccess = false;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsError =
          null;
      })
      .addCase(FetchWidgetCustomization.fulfilled, (state, action) => {
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsLoading = false;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsSuccess = true;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationData =
          action.payload;
      })
      .addCase(FetchWidgetCustomization.rejected, (state, action) => {
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsLoading = false;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsSuccess = false;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationIsError =
          action.payload || "Couldn't load widget customization.";
      })
      // UpdateWidgetCustomization
      .addCase(UpdateWidgetCustomization.pending, (state) => {
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsLoading = true;
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsSuccess = false;
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsError =
          null;
      })
      .addCase(UpdateWidgetCustomization.fulfilled, (state, action) => {
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsLoading = false;
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsSuccess = true;
        state.FetchWidgetCustomizationState.FetchWidgetCustomizationData =
          action.payload;
      })
      .addCase(UpdateWidgetCustomization.rejected, (state, action) => {
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsLoading = false;
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsSuccess = false;
        state.UpdateWidgetCustomizationState.UpdateWidgetCustomizationIsError =
          action.payload || "Couldn't update widget customization.";
      })
      // UpdateWidgetCustomizationWithImage
      .addCase(UpdateWidgetCustomizationWithImage.pending, (state) => {
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsLoading = true;
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsSuccess = false;
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsError =
          null;
      })
      .addCase(
        UpdateWidgetCustomizationWithImage.fulfilled,
        (state, action) => {
          state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsLoading = false;
          state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsSuccess = true;
          state.FetchWidgetCustomizationState.FetchWidgetCustomizationData =
            action.payload;
        },
      )
      .addCase(UpdateWidgetCustomizationWithImage.rejected, (state, action) => {
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsLoading = false;
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsSuccess = false;
        state.UpdateWidgetCustomizationWithImageState.UpdateWidgetCustomizationWithImageIsError =
          action.payload || "Couldn't update widget customization with image.";
      });
  },
});

export default CustomizationSlice.reducer;
