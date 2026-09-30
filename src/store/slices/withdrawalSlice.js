import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

const PAGE_LIMIT = 20;

export const submitWithdrawalRequest = createAsyncThunk(
  'withdrawal/submitWithdrawalRequest',
  async ({ hostId, paymentGateway, paymentDetails, coin }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post(
        `/api/client/withdrawalRequest/submitWithdrawalRequest?hostId=${hostId}`,
        {
          paymentGateway,
          paymentDetails,
          coin,
        },
      );
      const data = res?.data ?? res;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to submit withdrawal request');
      }
      return { raw: data, message: data?.message || 'Withdrawal request submitted.' };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to submit withdrawal request',
      });
    }
  },
);

export const listPayoutRequests = createAsyncThunk(
  'withdrawal/listPayoutRequests',
  async (
    {
      hostId,
      status = 1,
      startDate = 'All',
      endDate = 'All',
      start = 1,
      limit = PAGE_LIMIT,
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await httpClient.get('/api/client/withdrawalRequest/listPayoutRequests', {
        params: {
          hostId,
          status,
          startDate,
          endDate,
          start,
          limit,
        },
      });
      const data = res?.data ?? res;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to load payout requests');
      }
      const items = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.requests)
          ? data.requests
          : Array.isArray(data?.payoutRequests)
            ? data.payoutRequests
            : [];
      return { start, limit, items, raw: data };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load payout requests',
      });
    }
  },
);

const initialState = {
  items: [],
  total: null,
  page: 1,
  hasMore: true,
  loading: false,
  loadingMore: false,
  error: null,
  submitLoading: false,
  submitError: null,
  submitSuccessMessage: null,
};

const withdrawalSlice = createSlice({
  name: 'withdrawal',
  initialState,
  reducers: {
    resetPayoutRequests(state) {
      state.items = [];
      state.total = null;
      state.page = 1;
      state.hasMore = true;
      state.loading = false;
      state.loadingMore = false;
      state.error = null;
    },
    clearWithdrawalSubmitState(state) {
      state.submitLoading = false;
      state.submitError = null;
      state.submitSuccessMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(listPayoutRequests.pending, (state, action) => {
        const start = action.meta?.arg?.start ?? 1;
        if (start === 1) {
          state.loading = true;
          state.error = null;
          state.items = [];
          state.page = 1;
          state.hasMore = true;
        } else {
          state.loadingMore = true;
        }
      })
      .addCase(listPayoutRequests.fulfilled, (state, action) => {
        const { start, limit, items, raw } = action.payload || {};
        const rawTotal = raw?.total;
        state.loading = false;
        state.loadingMore = false;
        state.error = null;
        if (typeof rawTotal === 'number') {
          state.total = rawTotal;
        }
        if (start === 1) {
          state.items = items || [];
        } else {
          state.items = [...state.items, ...(items || [])];
        }
        state.page = start;
        state.hasMore = Array.isArray(items) ? items.length === (limit || PAGE_LIMIT) : false;
      })
      .addCase(listPayoutRequests.rejected, (state, action) => {
        state.loading = false;
        state.loadingMore = false;
        const payload = action.payload;
        state.error =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to load payout requests'
            : payload || 'Failed to load payout requests';
      });

    builder
      .addCase(submitWithdrawalRequest.pending, (state) => {
        state.submitLoading = true;
        state.submitError = null;
        state.submitSuccessMessage = null;
      })
      .addCase(submitWithdrawalRequest.fulfilled, (state, action) => {
        state.submitLoading = false;
        state.submitError = null;
        state.submitSuccessMessage =
          action.payload?.message || 'Withdrawal request submitted.';
      })
      .addCase(submitWithdrawalRequest.rejected, (state, action) => {
        state.submitLoading = false;
        const payload = action.payload;
        state.submitError =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to submit withdrawal request'
            : payload || 'Failed to submit withdrawal request';
        state.submitSuccessMessage = null;
      });
  },
});

export const { resetPayoutRequests, clearWithdrawalSubmitState } = withdrawalSlice.actions;
export { PAGE_LIMIT as WITHDRAWAL_PAGE_LIMIT };
export default withdrawalSlice.reducer;

