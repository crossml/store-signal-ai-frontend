import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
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
  /** How long it may be and what it may look like; empty when unrestricted. */
  limits?: {
    min_length?: number;
    max_length?: number;
    /** A regular expression the whole value has to match, ignoring case. */
    pattern?: string;
    pattern_message?: string;
  };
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
  attributes: StoreIntegrationAttribute[];
};

// What the merchant needs to point their helpdesk's webhook at us. The
// fields and guides come from the backend, so they fit any platform.
export type IntegrationWebhookSetup = {
  fields: { label: string; value: string }[];
  guides: { title: string; steps: string[] }[];
  last_event_at: string | null;
  // Null where the webhook can only be added by hand.
  rules: IntegrationRules | null;
};

// What an automation rule reports: a new ticket, or a change to one.
export type IntegrationRuleEvent = "created" | "updated";

// The two automation rules that send a helpdesk's webhooks.
export type IntegrationRules = {
  // Whether we added the rules that are needed, and whether they were on when
  // last checked.
  added: boolean;
  active: boolean;
  // Whether each was seen working: new tickets, then ticket updates.
  created: boolean;
  updated: boolean;
  ready: boolean;
  // The rules the store's sync choices need. Empty where nothing the helpdesk
  // reports is used: new tickets are used where they are created here, and
  // changes to them where tickets are kept up to date.
  needed: IntegrationRuleEvent[];
  // What each is called in the helpdesk, as it is listed there.
  names: { created: string; updated: string };
};

// What the backend says is wrong with a connection, if it does.
const integrationError = (error: unknown, fallback: string): string => {
  const data = isAxiosError(error) ? error.response?.data : undefined;

  return [data?.data?.integration].flat()[0] || fallback;
};

// Adds our rules to the helpdesk, or puts right the ones that are there. No
// toast on failure: the live updates card shows it.
export const AddIntegrationRules = createAsyncThunk<
  IntegrationRules,
  { store_code: string; id: number },
  { rejectValue: string }
>("addIntegrationRules", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.post(
      ENDPOINTS.storeIntegrationRules(id),
      {},
      { params: { store_code } },
    );

    return response.data.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(
      integrationError(
        error,
        "Couldn't set up the rules. Please try again later.",
      ),
    );
  }
});

// Looks on the helpdesk whether our rules are still there and on.
export const CheckIntegrationRules = createAsyncThunk<
  IntegrationRules,
  { store_code: string; id: number },
  { rejectValue: string }
>("checkIntegrationRules", async ({ store_code, id }, thunkAPI) => {
  try {
    const response = await axiosInstance.get(
      ENDPOINTS.storeIntegrationRules(id),
      { params: { store_code }, useBackend: true },
    );

    return response.data.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(
      integrationError(
        error,
        "Couldn't set up the rules. Please try again later.",
      ),
    );
  }
});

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
    return thunkAPI.rejectWithValue(
      integrationError(
        error,
        "Couldn't load the webhook details. Please try again later.",
      ),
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

      toast.error("Couldn't update the integration.", {
        description: data?.message || "Please try again later.",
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

// What a period would bring in and send out. `capped`: the helpdesk has more
// than were counted. `to_export`: StoreSignal tickets that would be sent.
export type HelpdeskImportPreview = {
  to_import: number;
  already_here: number;
  capped: boolean;
  to_export: number;
};

// The choices a preview is counted for; `create_*` are those on screen.
export type HelpdeskPreviewParams = Pick<
  IntegrationSyncSettings,
  "import_tickets" | "create_mode" | "create_types"
>;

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
    const run = response.data.data;

    // A connection that never imported comes back as an empty `{}` or `[]`.
    return run?.id ? run : null;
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
  { store_code: string; id: number } & HelpdeskPreviewParams,
  { rejectValue: string }
>(
  "fetchHelpdeskImportPreview",
  async ({ store_code, id, ...choices }, thunkAPI) => {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.storeIntegrationImportPreview(id),
        {
          params: { store_code, ...choices },
          // `create_types=ai&create_types=agent`, as the backend reads a list.
          paramsSerializer: { indexes: null },
          useBackend: true,
        },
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

const initialState = {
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
  // `requestId` is the only request whose answer still counts: an older one
  // may arrive late, or after the page it was for was left.
  FetchHelpdeskAccountsState: {
    FetchHelpdeskAccountsIsLoading: false,
    FetchHelpdeskAccountsIsSuccess: false,
    FetchHelpdeskAccountsIsError: null as null | string | object,
    FetchHelpdeskAccountsListData: [] as HelpdeskAccount[],
    requestId: "",
  },
  FetchHelpdeskGroupsState: {
    FetchHelpdeskGroupsIsLoading: false,
    FetchHelpdeskGroupsIsSuccess: false,
    FetchHelpdeskGroupsIsError: null as null | string | object,
    FetchHelpdeskGroupsData: null as null | HelpdeskGroupsResult,
    requestId: "",
  },
  FetchConnectionGroupsState: {
    FetchConnectionGroupsIsLoading: false,
    FetchConnectionGroupsIsSuccess: false,
    FetchConnectionGroupsIsError: null as null | string | object,
    FetchConnectionGroupsListData: null as null | HelpdeskGroup[],
    requestId: "",
  },
  ChooseConnectionGroupsState: {
    ChooseConnectionGroupsIsLoading: false,
    ChooseConnectionGroupsIsSuccess: false,
    ChooseConnectionGroupsIsError: null as null | string | object,
  },
  SetStoreIntegrationEnabledState: {
    SetStoreIntegrationEnabledIsLoading: false,
    SetStoreIntegrationEnabledIsSuccess: false,
    SetStoreIntegrationEnabledIsError: null as null | string | object,
  },
  FetchIntegrationSyncSettingsState: {
    FetchIntegrationSyncSettingsIsLoading: false,
    FetchIntegrationSyncSettingsIsSuccess: false,
    FetchIntegrationSyncSettingsIsError: null as null | string,
    FetchIntegrationSyncSettingsData:
      null as null | SavedIntegrationSyncSettings,
    connectionId: null as null | number,
    requestId: "",
  },
  UpdateIntegrationSyncSettingsState: {
    UpdateIntegrationSyncSettingsIsLoading: false,
    UpdateIntegrationSyncSettingsIsSuccess: false,
    UpdateIntegrationSyncSettingsIsError: null as null | string | object,
  },
  FetchHelpdeskImportState: {
    FetchHelpdeskImportIsLoading: false,
    FetchHelpdeskImportIsSuccess: false,
    FetchHelpdeskImportIsError: null as null | string | object,
    FetchHelpdeskImportData: null as null | HelpdeskImportRun,
    requestId: "",
  },
  StartHelpdeskImportState: {
    StartHelpdeskImportIsLoading: false,
    StartHelpdeskImportIsSuccess: false,
    StartHelpdeskImportIsError: null as null | string | object,
  },
  FetchHelpdeskImportPreviewState: {
    FetchHelpdeskImportPreviewIsLoading: false,
    FetchHelpdeskImportPreviewIsSuccess: false,
    FetchHelpdeskImportPreviewIsError: null as null | string,
    FetchHelpdeskImportPreviewData: null as null | HelpdeskImportPreview,
    // The choices that were counted.
    counted: null as null | HelpdeskPreviewParams,
    requestId: "",
  },
  FetchIntegrationWebhookState: {
    FetchIntegrationWebhookIsLoading: false,
    FetchIntegrationWebhookIsSuccess: false,
    FetchIntegrationWebhookIsError: null as null | string,
    FetchIntegrationWebhookData: null as null | IntegrationWebhookSetup,
    // The connection the data is of.
    connectionId: null as null | number,
    requestId: "",
  },
  AddIntegrationRulesState: {
    AddIntegrationRulesIsLoading: false,
    AddIntegrationRulesIsSuccess: false,
    AddIntegrationRulesIsError: null as null | string,
  },
};

const IntegrationSlice = createSlice({
  name: "Integration",
  initialState,
  reducers: {
    // Forgets how the last attempt went, for a page that is opened again.
    ResetAddIntegrationRules: (state) => {
      state.AddIntegrationRulesState = initialState.AddIntegrationRulesState;
    },
    // Back to the credentials: the groups looked up with them no longer count.
    ResetHelpdeskGroups: (state) => {
      state.FetchHelpdeskGroupsState = initialState.FetchHelpdeskGroupsState;
    },
    ResetHelpdeskAccounts: (state) => {
      state.FetchHelpdeskAccountsState =
        initialState.FetchHelpdeskAccountsState;
    },
    // The choice of groups is opened: nothing of the last time is shown.
    ResetConnectionGroups: (state) => {
      state.FetchConnectionGroupsState =
        initialState.FetchConnectionGroupsState;
      state.ChooseConnectionGroupsState =
        initialState.ChooseConnectionGroupsState;
    },
    // An earlier import is not shown again.
    ResetHelpdeskImport: (state) => {
      state.FetchHelpdeskImportState = initialState.FetchHelpdeskImportState;
    },
  },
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
      })
      .addCase(FetchHelpdeskAccounts.pending, (state, action) => {
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsLoading = true;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsSuccess = false;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsError = null;
        state.FetchHelpdeskAccountsState.requestId = action.meta.requestId;
      })
      .addCase(FetchHelpdeskAccounts.fulfilled, (state, action) => {
        if (
          state.FetchHelpdeskAccountsState.requestId !== action.meta.requestId
        )
          return;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsLoading = false;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsSuccess = true;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsListData =
          action.payload;
      })
      .addCase(FetchHelpdeskAccounts.rejected, (state, action) => {
        if (
          state.FetchHelpdeskAccountsState.requestId !== action.meta.requestId
        )
          return;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsLoading = false;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsSuccess = false;
        state.FetchHelpdeskAccountsState.FetchHelpdeskAccountsIsError =
          (action.payload ?? {}) as string | object;
      })
      .addCase(FetchHelpdeskGroups.pending, (state, action) => {
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsLoading = true;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsSuccess = false;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsError = null;
        state.FetchHelpdeskGroupsState.requestId = action.meta.requestId;
      })
      .addCase(FetchHelpdeskGroups.fulfilled, (state, action) => {
        if (state.FetchHelpdeskGroupsState.requestId !== action.meta.requestId)
          return;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsLoading = false;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsSuccess = true;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsData = action.payload;
      })
      .addCase(FetchHelpdeskGroups.rejected, (state, action) => {
        if (state.FetchHelpdeskGroupsState.requestId !== action.meta.requestId)
          return;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsLoading = false;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsSuccess = false;
        state.FetchHelpdeskGroupsState.FetchHelpdeskGroupsIsError =
          (action.payload ?? {}) as string | object;
      })
      .addCase(FetchConnectionGroups.pending, (state, action) => {
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsLoading = true;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsSuccess = false;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsError = null;
        state.FetchConnectionGroupsState.requestId = action.meta.requestId;
      })
      .addCase(FetchConnectionGroups.fulfilled, (state, action) => {
        if (
          state.FetchConnectionGroupsState.requestId !== action.meta.requestId
        )
          return;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsLoading = false;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsSuccess = true;
        state.FetchConnectionGroupsState.FetchConnectionGroupsListData =
          action.payload;
      })
      .addCase(FetchConnectionGroups.rejected, (state, action) => {
        if (
          state.FetchConnectionGroupsState.requestId !== action.meta.requestId
        )
          return;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsLoading = false;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsSuccess = false;
        state.FetchConnectionGroupsState.FetchConnectionGroupsIsError =
          (action.payload ?? {}) as string | object;
      })
      .addCase(ChooseConnectionGroups.pending, (state) => {
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsLoading = true;
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsSuccess = false;
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsError = null;
      })
      .addCase(ChooseConnectionGroups.fulfilled, (state) => {
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsLoading = false;
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsSuccess = true;
      })
      .addCase(ChooseConnectionGroups.rejected, (state, action) => {
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsLoading = false;
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsSuccess = false;
        state.ChooseConnectionGroupsState.ChooseConnectionGroupsIsError =
          (action.payload ?? {}) as string | object;
      })
      .addCase(SetStoreIntegrationEnabled.pending, (state) => {
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsLoading = true;
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsSuccess = false;
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsError =
          null;
      })
      .addCase(SetStoreIntegrationEnabled.fulfilled, (state) => {
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsLoading = false;
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsSuccess = true;
      })
      .addCase(SetStoreIntegrationEnabled.rejected, (state, action) => {
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsLoading = false;
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsSuccess = false;
        state.SetStoreIntegrationEnabledState.SetStoreIntegrationEnabledIsError =
          action.payload as string | object;
      })
      .addCase(FetchIntegrationSyncSettings.pending, (state, action) => {
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsLoading = true;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsSuccess = false;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsError =
          null;
        state.FetchIntegrationSyncSettingsState.requestId =
          action.meta.requestId;
        // The same connection keeps what is on screen while it is asked again.
        if (
          state.FetchIntegrationSyncSettingsState.connectionId !==
          action.meta.arg.id
        ) {
          state.FetchIntegrationSyncSettingsState.connectionId =
            action.meta.arg.id;
          state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsData =
            null;
        }
      })
      .addCase(FetchIntegrationSyncSettings.fulfilled, (state, action) => {
        if (
          state.FetchIntegrationSyncSettingsState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsLoading = false;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsSuccess = true;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsData =
          action.payload;
      })
      .addCase(FetchIntegrationSyncSettings.rejected, (state, action) => {
        if (
          state.FetchIntegrationSyncSettingsState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsLoading = false;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsSuccess = false;
        state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsError =
          action.payload ?? "Couldn't load the sync settings.";
      })
      .addCase(UpdateIntegrationSyncSettings.pending, (state) => {
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsLoading = true;
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsSuccess = false;
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsError =
          null;
      })
      .addCase(UpdateIntegrationSyncSettings.fulfilled, (state, action) => {
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsLoading = false;
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsSuccess = true;
        // The answer is the settings as saved, newer than a load under way.
        if (
          state.FetchIntegrationSyncSettingsState.connectionId ===
          action.meta.arg.id
        ) {
          state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsData =
            action.payload;
          state.FetchIntegrationSyncSettingsState.FetchIntegrationSyncSettingsIsLoading = false;
          state.FetchIntegrationSyncSettingsState.requestId = "";
        }
      })
      .addCase(UpdateIntegrationSyncSettings.rejected, (state, action) => {
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsLoading = false;
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsSuccess = false;
        state.UpdateIntegrationSyncSettingsState.UpdateIntegrationSyncSettingsIsError =
          (action.payload ?? {}) as string | object;
      })
      .addCase(FetchHelpdeskImport.pending, (state, action) => {
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsLoading = true;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsSuccess = false;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsError = null;
        state.FetchHelpdeskImportState.requestId = action.meta.requestId;
      })
      .addCase(FetchHelpdeskImport.fulfilled, (state, action) => {
        if (state.FetchHelpdeskImportState.requestId !== action.meta.requestId)
          return;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsLoading = false;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsSuccess = true;
        state.FetchHelpdeskImportState.FetchHelpdeskImportData = action.payload;
      })
      .addCase(FetchHelpdeskImport.rejected, (state, action) => {
        if (state.FetchHelpdeskImportState.requestId !== action.meta.requestId)
          return;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsLoading = false;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsSuccess = false;
        state.FetchHelpdeskImportState.FetchHelpdeskImportIsError =
          action.payload as string | object;
      })
      .addCase(StartHelpdeskImport.pending, (state) => {
        state.StartHelpdeskImportState.StartHelpdeskImportIsLoading = true;
        state.StartHelpdeskImportState.StartHelpdeskImportIsSuccess = false;
        state.StartHelpdeskImportState.StartHelpdeskImportIsError = null;
      })
      .addCase(StartHelpdeskImport.fulfilled, (state, action) => {
        state.StartHelpdeskImportState.StartHelpdeskImportIsLoading = false;
        state.StartHelpdeskImportState.StartHelpdeskImportIsSuccess = true;
        state.FetchHelpdeskImportState.FetchHelpdeskImportData = action.payload;
        state.FetchHelpdeskImportState.requestId = "";
      })
      .addCase(StartHelpdeskImport.rejected, (state, action) => {
        state.StartHelpdeskImportState.StartHelpdeskImportIsLoading = false;
        state.StartHelpdeskImportState.StartHelpdeskImportIsSuccess = false;
        state.StartHelpdeskImportState.StartHelpdeskImportIsError =
          action.payload as string | object;
      })
      .addCase(FetchHelpdeskImportPreview.pending, (state, action) => {
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsLoading = true;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsSuccess = false;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsError =
          null;
        state.FetchHelpdeskImportPreviewState.requestId = action.meta.requestId;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewData =
          null;
        const { import_tickets, create_mode, create_types } = action.meta.arg;
        state.FetchHelpdeskImportPreviewState.counted = {
          import_tickets,
          create_mode,
          create_types,
        };
      })
      .addCase(FetchHelpdeskImportPreview.fulfilled, (state, action) => {
        if (
          state.FetchHelpdeskImportPreviewState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsLoading = false;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsSuccess = true;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewData =
          action.payload;
      })
      .addCase(FetchHelpdeskImportPreview.rejected, (state, action) => {
        if (
          state.FetchHelpdeskImportPreviewState.requestId !==
          action.meta.requestId
        )
          return;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsLoading = false;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsSuccess = false;
        state.FetchHelpdeskImportPreviewState.FetchHelpdeskImportPreviewIsError =
          action.payload ?? "Couldn't count the tickets.";
      })
      .addCase(FetchIntegrationWebhook.pending, (state, action) => {
        const webhook = state.FetchIntegrationWebhookState;
        webhook.FetchIntegrationWebhookIsLoading = true;
        webhook.FetchIntegrationWebhookIsSuccess = false;
        webhook.requestId = action.meta.requestId;
        // The same connection keeps what is on screen while it is asked again.
        if (webhook.connectionId !== action.meta.arg.id) {
          webhook.connectionId = action.meta.arg.id;
          webhook.FetchIntegrationWebhookData = null;
          webhook.FetchIntegrationWebhookIsError = null;
        }
      })
      .addCase(FetchIntegrationWebhook.fulfilled, (state, action) => {
        const webhook = state.FetchIntegrationWebhookState;
        if (webhook.requestId !== action.meta.requestId) return;
        webhook.FetchIntegrationWebhookIsLoading = false;
        webhook.FetchIntegrationWebhookIsSuccess = true;
        webhook.FetchIntegrationWebhookIsError = null;
        webhook.FetchIntegrationWebhookData = action.payload;
      })
      .addCase(FetchIntegrationWebhook.rejected, (state, action) => {
        const webhook = state.FetchIntegrationWebhookState;
        if (webhook.requestId !== action.meta.requestId) return;
        webhook.FetchIntegrationWebhookIsLoading = false;
        webhook.FetchIntegrationWebhookIsSuccess = false;
        webhook.FetchIntegrationWebhookIsError =
          action.payload ?? "Couldn't load the webhook details.";
      })
      .addCase(AddIntegrationRules.pending, (state) => {
        state.AddIntegrationRulesState.AddIntegrationRulesIsLoading = true;
        state.AddIntegrationRulesState.AddIntegrationRulesIsSuccess = false;
        state.AddIntegrationRulesState.AddIntegrationRulesIsError = null;
      })
      .addCase(AddIntegrationRules.fulfilled, (state) => {
        state.AddIntegrationRulesState.AddIntegrationRulesIsLoading = false;
        state.AddIntegrationRulesState.AddIntegrationRulesIsSuccess = true;
      })
      .addCase(AddIntegrationRules.rejected, (state, action) => {
        state.AddIntegrationRulesState.AddIntegrationRulesIsLoading = false;
        state.AddIntegrationRulesState.AddIntegrationRulesIsSuccess = false;
        state.AddIntegrationRulesState.AddIntegrationRulesIsError =
          action.payload ?? "Couldn't add the rules.";
      })
      // Both answer with how the rules now stand, which is newer than what a
      // poll that is still under way will say.
      .addMatcher(
        isAnyOf(AddIntegrationRules.fulfilled, CheckIntegrationRules.fulfilled),
        (state, action) => {
          const webhook = state.FetchIntegrationWebhookState;
          if (
            webhook.connectionId === action.meta.arg.id &&
            webhook.FetchIntegrationWebhookData
          ) {
            webhook.FetchIntegrationWebhookData.rules = action.payload;
            webhook.FetchIntegrationWebhookIsLoading = false;
            webhook.requestId = "";
          }
        },
      );
  },
});

export const {
  ResetAddIntegrationRules,
  ResetConnectionGroups,
  ResetHelpdeskAccounts,
  ResetHelpdeskGroups,
  ResetHelpdeskImport,
} = IntegrationSlice.actions;

export default IntegrationSlice.reducer;
