import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchReportReasons = createAsyncThunk(
  'report/fetchReportReasons',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/reportReason/fetchReportReasons');
      const data = res.data ?? res;
      if (data.status === false) throw new Error(data.message || 'Failed to fetch report reasons');
      return Array.isArray(data.data) ? data.data : [];
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to fetch report reasons',
      );
    }
  },
);

export const submitReport = createAsyncThunk(
  'report/submitReport',
  async ({ reporterId, reporterRole, targetId, targetRole, reason }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post('/api/client/report/submitReport', {
        reporterId,
        reporterRole,
        targetId,
        targetRole,
        reason,
      });
      const data = res.data ?? res;
      if (data.status === false) throw new Error(data.message || 'Failed to submit report');
      return data;
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to submit report',
      );
    }
  },
);

const initialState = {
  reasons: [],
  reasonsLoading: false,
  reasonsError: null,
  submitting: false,
  submitSuccess: false,
  submitError: null,
};

const reportSlice = createSlice({
  name: 'report',
  initialState,
  reducers: {
    resetReportState(state) {
      state.submitting = false;
      state.submitSuccess = false;
      state.submitError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchReportReasons.pending, (state) => {
        state.reasonsLoading = true;
        state.reasonsError = null;
      })
      .addCase(fetchReportReasons.fulfilled, (state, action) => {
        state.reasonsLoading = false;
        state.reasons = action.payload;
      })
      .addCase(fetchReportReasons.rejected, (state, action) => {
        state.reasonsLoading = false;
        state.reasonsError = action.payload || action.error?.message || 'Failed to fetch report reasons';
      })
      .addCase(submitReport.pending, (state) => {
        state.submitting = true;
        state.submitSuccess = false;
        state.submitError = null;
      })
      .addCase(submitReport.fulfilled, (state) => {
        state.submitting = false;
        state.submitSuccess = true;
      })
      .addCase(submitReport.rejected, (state, action) => {
        state.submitting = false;
        state.submitError = action.payload || action.error?.message || 'Failed to submit report';
      });
  },
});

export const { resetReportState } = reportSlice.actions;
export default reportSlice.reducer;
