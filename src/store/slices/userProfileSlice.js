import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

/**
 * Fetches full logged-in user profile from retrieveUserProfile API.
 * Response: { status, message, user, hasHostRequest }
 */
export const fetchUserProfile = createAsyncThunk(
  'userProfile/fetchUserProfile',
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpClient.get('/api/client/user/retrieveUserProfile');
      const data = response.data ?? response;
      if (!data.status && data.status !== undefined) {
        throw new Error(data.message || 'Failed to fetch profile');
      }
      const user = data.user ?? null;
      return {
        user,
        hasHostRequest: data.hasHostRequest ?? false,
        isHost: user?.isHost === true,
      };
    } catch (err) {
      const status = err?.response?.status;
      const message = err?.response?.data?.message || err.message || 'Failed to load profile';
      return rejectWithValue({ status, message });
    }
  },
);

const initialState = {
  profileUser: null,
  hasHostRequest: false,
  isHost: false,
  loading: false,
  error: null,
};

const userProfileSlice = createSlice({
  name: 'userProfile',
  initialState,
  reducers: {
    clearUserProfile(state) {
      state.profileUser = null;
      state.hasHostRequest = false;
      state.isHost = false;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUserProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.profileUser = action.payload.user;
        state.hasHostRequest = action.payload.hasHostRequest;
        state.isHost = action.payload.isHost === true;
      })
      .addCase(fetchUserProfile.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.error = payload.message || 'Failed to load profile';
        } else {
          state.error = payload || 'Failed to load profile';
        }
      });
  },
});

export const { clearUserProfile } = userProfileSlice.actions;
export default userProfileSlice.reducer;
