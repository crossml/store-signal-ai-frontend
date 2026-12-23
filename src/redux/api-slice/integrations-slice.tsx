import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { axiosInstance } from "../axios-config";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { ENDPOINTS } from "@/lib/config";

export type IntegrationCategory = {
  id: number;
  name: string;
  description: string;
};

export type Integration = {
  id: number;
  name: string;
  description: string;
  category: IntegrationCategory;
  logo: string;
  is_active: boolean;
  steps_for_creds: string;
  scope: string[];
  attributes: IntegrationAttribute[];
};

export type IntegrationAttribute = {
  name: string;
  code: string;
  display_name: string;
  type: "text" | "password" | "select" | "url";
  is_required: boolean;
  options?: string[];
  order?: number;
  placeholder?: string;
};

export const FetchIntegrations = createAsyncThunk(
  "fetchIntegrations",
  async (_, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.fetchIntegrations(), {
        useBackend: true,
      });
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the integrations.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the integrations.",
      );
    }
  },
);

// A single saved credential/attribute for a store's integration connection.
export type StoreIntegrationAttribute = {
  key: string;
  value: string;
};

// Payload sent to the (in-progress) backend when a store connects an
// integration. The `attribute` list is built dynamically from whatever
// attributes the selected integration defines.
export type ConnectStoreIntegrationPayload = {
  store_code: string;
  integration: number;
  attribute: StoreIntegrationAttribute[];
  // The helpdesk groups the store handles; none means every ticket.
  group_ids?: string[];
  // Another store's connection whose account is used, instead of `attribute`.
  use_account_of?: number;
};

// A helpdesk account that other stores of the company already use. `id` is
// one of their connections to it; its credentials never reach the browser.
export type HelpdeskAccount = {
  id: number;
  account: string;
  stores: string[];
};

// A group of a helpdesk account. `used_by` names the store of this company
// that already handles it, which then can't be chosen again.
export type HelpdeskGroup = {
  id: string;
  name: string;
  used_by: string | null;
};

// An account's groups, and the store that handles the tickets in no group
// (null if none does): while there is one, a new store must choose groups.
export type HelpdeskGroupsResult = {
  groups: HelpdeskGroup[];
  ungrouped_used_by: string | null;
};

export const ConnectStoreIntegration = createAsyncThunk(
  "connectStoreIntegration",
  async (
    {
      store_code,
      integration,
      attribute,
      group_ids,
      use_account_of,
    }: ConnectStoreIntegrationPayload,
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.post(
        `${ENDPOINTS.connectStoreIntegration()}?store_code=${store_code}`,
        {
          integration,
          // Backend serializer expects the nested list under `attributes`.
          attributes: attribute,
          group_ids,
          use_account_of,
        },
      );
      const data = response.data.data;

      toast.success(
        response?.data?.message || "Integration connected successfully!",
      );

      return data;
    } catch (error) {
      // No toast: the form shows the reason beside the fields it concerns.
      const data = isAxiosError(error) ? error.response?.data : undefined;

      return thunkAPI.rejectWithValue(
        data || "Couldn't connect the integration.",
      );
    }
  },
);

// Looks the groups up with the credentials typed so far; nothing is saved.
// No toast: the form shows the reason beside the fields it concerns.
export const FetchHelpdeskGroups = createAsyncThunk<
  HelpdeskGroupsResult,
  Omit<ConnectStoreIntegrationPayload, "group_ids">
>(
  "fetchHelpdeskGroups",
  async ({ store_code, integration, attribute, use_account_of }, thunkAPI) => {
    try {
      const response = await axiosInstance.post(
        `${ENDPOINTS.storeIntegrationGroups()}?store_code=${store_code}`,
        { integration, attributes: attribute, use_account_of },
      );

      return response.data.data;
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;

      return thunkAPI.rejectWithValue(
        data || "Couldn't load the list. Please try again.",
      );
    }
  },
);

// No toast: without the list the form simply asks for the credentials.
export const FetchHelpdeskAccounts = createAsyncThunk<
  HelpdeskAccount[],
  { store_code: string; integration: number }
>("fetchHelpdeskAccounts", async ({ store_code, integration }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationAccounts(),
      { params: { store_code, integration }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;

    return thunkAPI.rejectWithValue(data);
  }
});

// The groups a connected account offers. No toast: the dialog shows the reason.
export const FetchConnectionGroups = createAsyncThunk<
  HelpdeskGroup[],
  { store_code: string; id: number }
>("fetchConnectionGroups", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationGroupsOf(id),
      { params: { store_code }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;

    return thunkAPI.rejectWithValue(data);
  }
});

// Makes a connected store handle some groups. No error toast: the dialog
// shows the reason.
export const ChooseConnectionGroups = createAsyncThunk<
  unknown,
  { store_code: string; id: number; group_ids: string[] }
>("chooseConnectionGroups", async ({ store_code, id, group_ids }, thunkAPI) => {
  try {
    const response = await axiosInstance.patch(
      ENDPOINTS.storeIntegrationGroupsOf(id),
      { group_ids },
      { params: { store_code } },
    );

    toast.success(response?.data?.message || "Groups saved.");

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;

    return thunkAPI.rejectWithValue(data);
  }
});

export type ConnectedStoreIntegration = {
  id: number;
  integration: number;
  status: "connected" | "needs_reconnect" | "paused";
  /** Why the platform refused us, when the status is needs_reconnect. */
  last_error?: string;
  attributes: StoreIntegrationAttribute[];
};

// What the merchant needs to point their helpdesk's webhook at us. The
// fields and guides come from the backend, so they fit any platform.
export type IntegrationWebhookSetup = {
  fields: { label: string; value: string }[];
  guides: { title: string; steps: string[] }[];
  last_event_at: string | null;
};

// No toast on failure: the setup panel polls this and shows its own error.
export const FetchIntegrationWebhook = createAsyncThunk<
  IntegrationWebhookSetup,
  { store_code: string; id: number },
  { rejectValue: string }
>("fetchIntegrationWebhook", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationDetail(id),
      { params: { store_code }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;
    const message = [data?.data?.integration].flat()[0];

    return thunkAPI.rejectWithValue(
      message || "Couldn't load the webhook details. Please try again later.",
    );
  }
});

export const FetchStoreIntegrations = createAsyncThunk(
  "fetchStoreIntegrations",
  async (store_code: string, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        `${ENDPOINTS.connectStoreIntegration()}?store_code=${store_code}`,
        {
          useBackend: true,
        },
      );
      const data = response.data.data;

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't fetch the store integrations.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't fetch the store integrations.",
      );
    }
  },
);

export const DisconnectStoreIntegration = createAsyncThunk(
  "disconnectStoreIntegration",
  async (
    // `id` is the StoreIntegration object id (from the connected list), NOT
    // the integration catalog id — the backend deletes by its own pk.
    { store_code, id }: { store_code: string; id: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.delete(
        `${ENDPOINTS.storeIntegrationDetail(id)}?store_code=${store_code}`,
      );
      const data = response.data.data;

      toast.success(
        response?.data?.message || "Integration disconnected successfully!",
      );

      return data;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;

      toast.error("Couldn't disconnect the integration.", {
        description: data?.message || "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't disconnect the integration.",
      );
    }
  },
);

// Off keeps the saved keys and webhook; disconnecting is the thunk above.
export const SetStoreIntegrationEnabled = createAsyncThunk(
  "setStoreIntegrationEnabled",
  async (
    {
      store_code,
      id,
      enabled,
    }: { store_code: string; id: number; enabled: boolean },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.storeIntegrationDetail(id),
        { enabled },
        { params: { store_code } },
      );

      toast.success(response?.data?.message || "Integration updated.");

      return response.data.data;
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;

      // Why a platform can't be turned on, such as a refused login.
      toast.error("Couldn't update the integration.", {
        description:
          data?.data?.enabled?.[0] ||
          data?.message ||
          "Please try again later.",
      });

      return thunkAPI.rejectWithValue(
        data || "Couldn't update the integration.",
      );
    }
  },
);

// Where new tickets are created: here from the helpdesk, on the helpdesk from
// here, both, or by an agent on the helpdesk alone.
export type HelpdeskCreateMode =
  | "from_helpdesk"
  | "to_helpdesk"
  | "two_way"
  | "helpdesk_only";

// Who raised a StoreSignal ticket.
export type HelpdeskTicketType = "ai" | "agent" | "email";

// How a connected helpdesk syncs with StoreSignal, as the store has set it.
export type IntegrationSyncSettings = {
  import_tickets: "none" | "30_days" | "60_days" | "90_days" | "all";
  create_mode: HelpdeskCreateMode;
  /** Which StoreSignal tickets are also created on the helpdesk. */
  create_types: HelpdeskTicketType[];
  data_sync: boolean;
  close_on_auto_close: boolean;
  email_replies: boolean;
};

// The choices, and whether the store has made them (or accepted the defaults).
export type SavedIntegrationSyncSettings = IntegrationSyncSettings & {
  configured: boolean;
};

// No toast on failure: the settings card shows its own error.
export const FetchIntegrationSyncSettings = createAsyncThunk<
  SavedIntegrationSyncSettings,
  { store_code: string; id: number },
  { rejectValue: string }
>("fetchIntegrationSyncSettings", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationSettings(id),
      { params: { store_code }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;

    return thunkAPI.rejectWithValue(
      data?.message ||
        "Couldn't load the sync settings. Please try again later.",
    );
  }
});

// pending: listing the tickets to bring in. in_progress: bringing them in.
export type HelpdeskImportStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "failed";

// One import of a helpdesk's existing tickets. Imported, failed and remaining
// add up to total; tickets that were here already are counted apart.
export type HelpdeskImportRun = {
  id: number;
  period: IntegrationSyncSettings["import_tickets"];
  status: HelpdeskImportStatus;
  total: number;
  already_here: number;
  imported: number;
  failed: number;
  remaining: number;
  last_error: string;
  created_at: string;
  finished_at: string | null;
};

// What importing a period would bring in. `capped`: there are more than counted.
export type HelpdeskImportPreview = {
  to_import: number;
  already_here: number;
  capped: boolean;
};

// No toast: the progress card shows its own state, and polls again.
export const FetchHelpdeskImport = createAsyncThunk<
  HelpdeskImportRun | null,
  { store_code: string; id: number },
  { rejectValue: string }
>("fetchHelpdeskImport", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationImport(id),
      { params: { store_code }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;

    return thunkAPI.rejectWithValue(
      data?.message || "Couldn't load the import progress.",
    );
  }
});

export const StartHelpdeskImport = createAsyncThunk<
  HelpdeskImportRun,
  { store_code: string; id: number },
  { rejectValue: string }
>("startHelpdeskImport", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.post(
      ENDPOINTS.storeIntegrationImport(id),
      undefined,
      { params: { store_code } },
    );

    return response.data.data;
  } catch (error) {
    const data = isAxiosError(error) ? error.response?.data : undefined;
    const reason = [Object.values(data?.data ?? {})].flat(2)[0];
    const message =
      (typeof reason === "string" && reason) ||
      data?.message ||
      "Please try again later.";

    toast.error("Couldn't start the import.", { description: message });

    return thunkAPI.rejectWithValue(message);
  }
});

// No toast: the settings form shows the count, or that it could not be made.
export const FetchHelpdeskImportPreview = createAsyncThunk<
  HelpdeskImportPreview,
  {
    store_code: string;
    id: number;
    import_tickets: IntegrationSyncSettings["import_tickets"];
  },
  { rejectValue: string }
>(
  "fetchHelpdeskImportPreview",
  async ({ store_code, id, import_tickets }, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.storeIntegrationImportPreview(id),
        { params: { store_code, import_tickets }, useBackend: true },
      );

      return response.data.data;
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      const reason = [Object.values(data?.data ?? {})].flat(2)[0];

      return thunkAPI.rejectWithValue(
        (typeof reason === "string" && reason) ||
          data?.message ||
          "Couldn't count the tickets.",
      );
    }
  },
);

export const UpdateIntegrationSyncSettings = createAsyncThunk<
  SavedIntegrationSyncSettings,
  {
    store_code: string;
    id: number;
    changes: Partial<IntegrationSyncSettings>;
  }
>(
  "updateIntegrationSyncSettings",
  async ({ store_code, id, changes }, thunkAPI) => {
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.storeIntegrationSettings(id),
        changes,
        { params: { store_code } },
      );

      toast.success(response?.data?.message || "Sync settings saved.");

      return response.data.data;
    } catch (error) {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      // A refused choice comes back keyed by its field; say that rather than
      // the general message.
      const reason = [Object.values(data?.data ?? {})].flat(2)[0];

      toast.error("Couldn't save the sync settings.", {
        description:
          (typeof reason === "string" && reason) ||
          data?.message ||
          "Please try again later.",
      });

      return thunkAPI.rejectWithValue(data);
    }
  },
);

const IntegrationSlice = createSlice({
  name: "Integration",
  initialState: {
    FetchIntegrationsState: {
      FetchIntegrationsIsLoading: false,
      FetchIntegrationsIsSuccess: false,
      FetchIntegrationsIsError: null as null | string | object,
      FetchIntegrationsListData: [] as Integration[],
    },
    ConnectStoreIntegrationState: {
      ConnectStoreIntegrationIsLoading: false,
      ConnectStoreIntegrationIsSuccess: false,
      ConnectStoreIntegrationIsError: null as null | string | object,
    },
    FetchStoreIntegrationsState: {
      FetchStoreIntegrationsIsLoading: false,
      FetchStoreIntegrationsIsSuccess: false,
      FetchStoreIntegrationsIsError: null as null | string | object,
      FetchStoreIntegrationsListData: [] as ConnectedStoreIntegration[],
    },
    DisconnectStoreIntegrationState: {
      DisconnectStoreIntegrationIsLoading: false,
      DisconnectStoreIntegrationIsSuccess: false,
      DisconnectStoreIntegrationIsError: null as null | string | object,
    },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(FetchIntegrations.pending, (state) => {
        state.FetchIntegrationsState.FetchIntegrationsIsLoading = true;
        state.FetchIntegrationsState.FetchIntegrationsIsSuccess = false;
        state.FetchIntegrationsState.FetchIntegrationsIsError = null;
      })
      .addCase(FetchIntegrations.fulfilled, (state, action) => {
        state.FetchIntegrationsState.FetchIntegrationsIsLoading = false;
        state.FetchIntegrationsState.FetchIntegrationsIsSuccess = true;
        state.FetchIntegrationsState.FetchIntegrationsListData =
          action.payload as Integration[];
      })
      .addCase(FetchIntegrations.rejected, (state, action) => {
        state.FetchIntegrationsState.FetchIntegrationsIsLoading = false;
        state.FetchIntegrationsState.FetchIntegrationsIsSuccess = false;
        state.FetchIntegrationsState.FetchIntegrationsIsError =
          action.payload as string | object;
      })
      .addCase(ConnectStoreIntegration.pending, (state) => {
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsLoading = true;
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsSuccess = false;
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsError =
          null;
      })
      .addCase(ConnectStoreIntegration.fulfilled, (state) => {
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsLoading = false;
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsSuccess = true;
      })
      .addCase(ConnectStoreIntegration.rejected, (state, action) => {
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsLoading = false;
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsSuccess = false;
        state.ConnectStoreIntegrationState.ConnectStoreIntegrationIsError =
          action.payload as string | object;
      })
      .addCase(FetchStoreIntegrations.pending, (state) => {
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsLoading = true;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsSuccess = false;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsError = null;
      })
      .addCase(FetchStoreIntegrations.fulfilled, (state, action) => {
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsLoading = false;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsSuccess = true;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsListData =
          action.payload as ConnectedStoreIntegration[];
      })
      .addCase(FetchStoreIntegrations.rejected, (state, action) => {
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsLoading = false;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsSuccess = false;
        state.FetchStoreIntegrationsState.FetchStoreIntegrationsIsError =
          action.payload as string | object;
      })
      .addCase(DisconnectStoreIntegration.pending, (state) => {
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsLoading = true;
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsSuccess = false;
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsError =
          null;
      })
      .addCase(DisconnectStoreIntegration.fulfilled, (state) => {
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsLoading = false;
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsSuccess = true;
      })
      .addCase(DisconnectStoreIntegration.rejected, (state, action) => {
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsLoading = false;
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsSuccess = false;
        state.DisconnectStoreIntegrationState.DisconnectStoreIntegrationIsError =
          action.payload as string | object;
      });
  },
});

export default IntegrationSlice.reducer;
