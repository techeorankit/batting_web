import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchActivePaymentMethods = createAsyncThunk(
  'paymentMethods/fetchActivePaymentMethods',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/paymentMethod/getActivePaymentMethods');
      const data = res?.data ?? res;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to load payment methods');
      }
      const methods = Array.isArray(data?.data) ? data.data : [];
      return { methods, raw: data };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load payment methods',
      });
    }
  },
);

const initialState = {
  methods: [],
  loading: false,
  error: null,
};

const paymentMethodsSlice = createSlice({
  name: 'paymentMethods',
  initialState,
  reducers: {
    clearPaymentMethods(state) {
      state.methods = [];
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActivePaymentMethods.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchActivePaymentMethods.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.methods = action.payload?.methods || [];
      })
      .addCase(fetchActivePaymentMethods.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        state.error =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to load payment methods'
            : payload || 'Failed to load payment methods';
        state.methods = [];
      });
  },
});

export const { clearPaymentMethods } = paymentMethodsSlice.actions;
export default paymentMethodsSlice.reducer;

