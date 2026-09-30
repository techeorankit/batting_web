import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchFollowingList = createAsyncThunk(
  'followingList/fetchFollowingList',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get(
        '/api/client/followerFollowing/getFollowingList',
      );
      const data = res.data ?? res;

      if (data.status === false) {
        throw new Error(data.message || 'Failed to load following list');
      }

      const followingList = Array.isArray(data.followingList)
        ? data.followingList
        : [];

      return { followingList };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to load following list',
      );
    }
  },
);

const initialState = {
  items: [],
  loading: false,
  error: null,
};

const followingListSlice = createSlice({
  name: 'followingList',
  initialState,
  reducers: {
    clearFollowingList(state) {
      state.items = [];
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFollowingList.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFollowingList.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.items = action.payload.followingList;
      })
      .addCase(fetchFollowingList.rejected, (state, action) => {
        state.loading = false;
        if (typeof action.payload === 'string') {
          state.error = action.payload;
        } else if (action.payload && typeof action.payload === 'object') {
          state.error =
            action.payload.message ||
            action.error?.message ||
            'Failed to load following list';
        } else {
          state.error =
            action.error?.message || 'Failed to load following list';
        }
      });
  },
});

export const { clearFollowingList } = followingListSlice.actions;
export default followingListSlice.reducer;

