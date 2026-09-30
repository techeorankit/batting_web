import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchAppSettings = createAsyncThunk(
  'settings/fetchAppSettings',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/setting/retrieveAppSettings');
      // Backend typically returns { status, message, data: { ...settings } }
      const data = res.data?.data ?? res.data ?? res;
      return data || {};
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load app settings',
      );
    }
  },
);

export const fetchSystemConfiguration = createAsyncThunk(
  'settings/fetchSystemConfiguration',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/setting/getSystemConfiguration');
      const data = res.data?.data ?? res.data ?? res;
      return data || {};
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to load system configuration',
      );
    }
  },
);

const initialState = {
  appSettings: null,
  loading: false,
  error: null,
  systemConfiguration: null,
  systemConfigurationLoading: true,
  systemConfigurationError: null,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAppSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAppSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.appSettings = action.payload || {};
      })
      .addCase(fetchAppSettings.rejected, (state, action) => {
        state.loading = false;
        state.error =
          action.payload || action.error?.message || 'Failed to load app settings';
      })
      .addCase(fetchSystemConfiguration.pending, (state) => {
        state.systemConfigurationLoading = true;
        state.systemConfigurationError = null;
      })
      .addCase(fetchSystemConfiguration.fulfilled, (state, action) => {
        state.systemConfigurationLoading = false;
        state.systemConfigurationError = null;
        state.systemConfiguration = action.payload || {};
      })
      .addCase(fetchSystemConfiguration.rejected, (state, action) => {
        state.systemConfigurationLoading = false;
        state.systemConfigurationError =
          action.payload ||
          action.error?.message ||
          'Failed to load system configuration';
      });
  },
});

export default settingsSlice.reducer;

