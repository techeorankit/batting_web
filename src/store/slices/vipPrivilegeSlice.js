import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchVipPrivilege = createAsyncThunk(
  'vipPrivilege/fetchVipPrivilege',
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpClient.get('/api/client/vipPlanPrivilege/retrieveVipPrivilege');
      const base = response?.data ?? response;
      if (base?.status === false) {
        throw new Error(base?.message || 'Failed to load VIP privilege');
      }
      return base?.data ?? null;
    } catch (err) {
      const status = err?.response?.status;
      const message = err?.response?.data?.message || err.message || 'Failed to load VIP privilege';
      return rejectWithValue({ status, message });
    }
  },
);

const initialState = {
  privilege: null,
  loading: false,
  error: null,
};

const vipPrivilegeSlice = createSlice({
  name: 'vipPrivilege',
  initialState,
  reducers: {
    clearVipPrivilege(state) {
      state.privilege = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchVipPrivilege.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchVipPrivilege.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.privilege = action.payload;
      })
      .addCase(fetchVipPrivilege.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.error = payload.message || 'Failed to load VIP privilege';
        } else {
          state.error = payload || 'Failed to load VIP privilege';
        }
      });
  },
});

export const { clearVipPrivilege } = vipPrivilegeSlice.actions;
export default vipPrivilegeSlice.reducer;

