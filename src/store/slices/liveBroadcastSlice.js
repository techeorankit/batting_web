import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

/**
 * Host live broadcast lifecycle.
 *
 * The backend returns the agora token, channel, liveHistoryId, etc.
 * We store the resolved session so the broadcast UI can read it.
 */

export const startHostLiveStream = createAsyncThunk(
  'liveBroadcast/startHostLiveStream',
  async ({ hostId, channel, agoraUID = 0 }, { rejectWithValue }) => {
    try {
      const response = await httpClient.post(
        '/api/client/liveBroadcaster/HostStreaming',
        null,
        {
          params: { hostId, channel, agoraUID },
        },
      );
      const data = response?.data ?? response;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to start live stream');
      }
      const session = data?.data ?? null;
      if (!session) throw new Error('Live session not found in response');
      return session;
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to start live stream',
      });
    }
  },
);

const initialState = {
  starting: false,
  error: null,
  liveSession: null,
};

const liveBroadcastSlice = createSlice({
  name: 'liveBroadcast',
  initialState,
  reducers: {
    clearLiveSession(state) {
      state.starting = false;
      state.error = null;
      state.liveSession = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(startHostLiveStream.pending, (state) => {
        state.starting = true;
        state.error = null;
      })
      .addCase(startHostLiveStream.fulfilled, (state, action) => {
        state.starting = false;
        state.error = null;
        state.liveSession = action.payload;
      })
      .addCase(startHostLiveStream.rejected, (state, action) => {
        state.starting = false;
        const payload = action.payload;
        state.error =
          payload && typeof payload === 'object'
            ? payload.message || 'Failed to start live stream'
            : payload || 'Failed to start live stream';
      });
  },
});

export const { clearLiveSession } = liveBroadcastSlice.actions;
export default liveBroadcastSlice.reducer;
