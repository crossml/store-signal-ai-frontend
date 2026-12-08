import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { ENDPOINTS } from "@/lib/config";
import { axiosInstance } from "../axios-config";

/** How a user left the tour. `exempt` marks accounts older than the tour. */
export type PortalTourStatus = "completed" | "skipped" | "dismissed" | "exempt";
/** What the dashboard may record; `exempt` is the backend's own. */
export type PortalTourOutcome = Exclude<PortalTourStatus, "exempt">;

/** The stored outcome; empty for a user who has never seen the tour. */
export type PortalTourData = {
  status?: PortalTourStatus;
  last_step?: number;
};

export const FetchPortalTour = createAsyncThunk(
  "FetchPortalTour",
  // The user the answer belongs to, so a different login asks again.
  async (_userId: number | null, thunkAPI) => {
    try {
      const response = await axiosInstance.get(ENDPOINTS.portalTour(), {
        useBackend: true,
      });
      return response.data.data as PortalTourData;
    } catch (error) {
      // No toast: the tour is a nicety, and not knowing means not starting
      // it — nothing the user needs to act on.
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      return thunkAPI.rejectWithValue(
        data || "Couldn't load your tour progress.",
      );
    }
  },
);

export const UpdatePortalTour = createAsyncThunk(
  "UpdatePortalTour",
  async (
    payload: { status: PortalTourOutcome; last_step: number },
    thunkAPI,
  ) => {
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.portalTour(),
        payload,
      );
      return response.data.data as PortalTourData;
    } catch (error) {
      const response = isAxiosError(error) ? error.response : undefined;
      const data = response?.data;
      // A 401 signs the user out (axios interceptor); no error toast then.
      if (response?.status !== 401) {
        toast.error("Couldn't save your tour progress", {
          description:
            data?.message ||
            "The tour may show again the next time you sign in.",
        });
      }
      return thunkAPI.rejectWithValue(
        data || "Couldn't save your tour progress",
      );
    }
  },
);

const PortalTourSlice = createSlice({
  name: "PortalTour",
  initialState: {
    FetchPortalTourState: {
      FetchPortalTourIsLoading: false,
      FetchPortalTourIsSuccess: false,
      FetchPortalTourIsError: null as null | string | object,
      FetchPortalTourData: {} as PortalTourData,
      // Whose outcome this is; undefined until the first request.
      FetchPortalTourUserId: undefined as number | null | undefined,
    },
    UpdatePortalTourState: {
      UpdatePortalTourIsLoading: false,
      UpdatePortalTourIsSuccess: false,
      UpdatePortalTourIsError: null as null | string | object,
    },
    // Whether the tour is showing now.
    TourOpen: false,
  },
  reducers: {
    // Open the tour from its first step (auto-start, or a replay).
    openTour: (state) => {
      state.TourOpen = true;
    },
    // Close it; the caller records how with UpdatePortalTour.
    closeTour: (state) => {
      state.TourOpen = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(FetchPortalTour.pending, (state, action) => {
        state.FetchPortalTourState.FetchPortalTourIsLoading = true;
        state.FetchPortalTourState.FetchPortalTourIsSuccess = false;
        state.FetchPortalTourState.FetchPortalTourIsError = null;
        state.FetchPortalTourState.FetchPortalTourUserId = action.meta.arg;
      })
      .addCase(FetchPortalTour.fulfilled, (state, action) => {
        state.FetchPortalTourState.FetchPortalTourIsLoading = false;
        state.FetchPortalTourState.FetchPortalTourIsSuccess = true;
        state.FetchPortalTourState.FetchPortalTourData = action.payload ?? {};
      })
      .addCase(FetchPortalTour.rejected, (state, action) => {
        state.FetchPortalTourState.FetchPortalTourIsLoading = false;
        state.FetchPortalTourState.FetchPortalTourIsError = action.payload as
          | string
          | object;
      })
      .addCase(UpdatePortalTour.pending, (state, action) => {
        state.UpdatePortalTourState.UpdatePortalTourIsLoading = true;
        state.UpdatePortalTourState.UpdatePortalTourIsSuccess = false;
        state.UpdatePortalTourState.UpdatePortalTourIsError = null;
        // Recorded locally straight away, so nothing in this tab starts the
        // tour again while the request is in flight or if it fails.
        state.FetchPortalTourState.FetchPortalTourData = action.meta.arg;
      })
      .addCase(UpdatePortalTour.fulfilled, (state) => {
        state.UpdatePortalTourState.UpdatePortalTourIsLoading = false;
        state.UpdatePortalTourState.UpdatePortalTourIsSuccess = true;
      })
      .addCase(UpdatePortalTour.rejected, (state, action) => {
        state.UpdatePortalTourState.UpdatePortalTourIsLoading = false;
        state.UpdatePortalTourState.UpdatePortalTourIsError = action.payload as
          | string
          | object;
      });
  },
});

export const { openTour, closeTour } = PortalTourSlice.actions;

export default PortalTourSlice.reducer;
