import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchHostInfo = createAsyncThunk(
  'hostProfile/fetchHostInfo',
  async (hostId, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/host/fetchHostInfo', {
        params: { hostId },
      });
      const data = res?.data ?? res;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to load host profile');
      }
      const host = data?.host ?? null;
      if (!host) throw new Error('Host profile not found');
      return { host, raw: data };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message: err?.response?.data?.message || err?.message || 'Failed to load host profile',
      });
    }
  },
);

export const modifyHostDetails = createAsyncThunk(
  'hostProfile/modifyHostDetails',
  async (formData, { rejectWithValue }) => {
    try {
      const res = await httpClient.patch(`/api/client/host/modifyHostDetails`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = res?.data ?? res;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to update host profile');
      }
      return { raw: data, message: data?.message || 'Updated successfully.' };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message: err?.response?.data?.message || err?.message || 'Failed to update host profile',
      });
    }
  },
);

const initialState = {
  host: null,
  loading: false,
  error: null,
  updateLoading: false,
  updateError: null,
  updateSuccessMessage: null,
};

const hostProfileSlice = createSlice({
  name: 'hostProfile',
  initialState,
  reducers: {
    clearHostProfile(state) {
      state.host = null;
      state.loading = false;
      state.error = null;
      state.updateLoading = false;
      state.updateError = null;
      state.updateSuccessMessage = null;
    },
    clearHostProfileUpdateState(state) {
      state.updateLoading = false;
      state.updateError = null;
      state.updateSuccessMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHostInfo.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHostInfo.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.host = action.payload?.host ?? null;
      })
      .addCase(fetchHostInfo.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        state.error =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to load host profile'
            : payload || 'Failed to load host profile';
        state.host = null;
      });

    builder
      .addCase(modifyHostDetails.pending, (state) => {
        state.updateLoading = true;
        state.updateError = null;
        state.updateSuccessMessage = null;
      })
      .addCase(modifyHostDetails.fulfilled, (state, action) => {
        state.updateLoading = false;
        state.updateError = null;
        state.updateSuccessMessage = action.payload?.message || 'Updated successfully.';
      })
      .addCase(modifyHostDetails.rejected, (state, action) => {
        state.updateLoading = false;
        const payload = action.payload;
        state.updateError =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to update host profile'
            : payload || 'Failed to update host profile';
        state.updateSuccessMessage = null;
      });
  },
});

export const { clearHostProfile, clearHostProfileUpdateState } = hostProfileSlice.actions;
export default hostProfileSlice.reducer;

