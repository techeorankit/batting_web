import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

const PAGE_LIMIT = 20;

function resolveMyHostId(state) {
  return (
    state?.userProfile?.profileUser?.hostId ??
    state?.auth?.user?.hostId ??
    null
  );
}

export const fetchBlockedHosts = createAsyncThunk(
  'blockList/fetchBlockedHosts',
  async (page = 1, { rejectWithValue, getState }) => {
    const state = getState();
    const isHost = state?.userProfile?.isHost === true;
    const endpoint = isHost
      ? '/api/client/block/getBlockedUsersForHost'
      : '/api/client/block/getBlockedHostsForUser';
    const listKey = isHost ? 'blockedUsers' : 'blockedHosts';
    const failLabel = isHost ? 'blocked users' : 'blocked hosts';

    const params = {
      start: page,
      limit: PAGE_LIMIT,
    };
    if (isHost) {
      const hostId = resolveMyHostId(state);
      if (!hostId) {
        return rejectWithValue(
          'Could not resolve host account. Try again after your profile loads.',
        );
      }
      params.hostId = String(hostId);
    }

    try {
      const res = await httpClient.get(endpoint, {
        params,
      });
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || `Failed to load ${failLabel}`);
      }
      const items = Array.isArray(data[listKey]) ? data[listKey] : [];
      return { page, items };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          `Failed to load ${failLabel}`,
      );
    }
  },
);

/** User blocks a host from chat; `hostId` is the host's _id (conversation partner). */
export const blockHostFromChat = createAsyncThunk(
  'blockList/blockHostFromChat',
  async ({ hostId }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post('/api/client/block/blockHost', null, {
        params: { hostId: String(hostId) },
      });
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || 'Failed to block host');
      }
      return { hostId };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to block host',
      );
    }
  },
);

/** Host blocks a user from chat; `hostId` is the logged-in host's id, `userId` is the guest's id. */
export const blockUserFromChat = createAsyncThunk(
  'blockList/blockUserFromChat',
  async ({ hostId, userId }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post('/api/client/block/blockUser', null, {
        params: { hostId: String(hostId), userId: String(userId) },
      });
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || 'Failed to block user');
      }
      return { hostId, userId };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to block user',
      );
    }
  },
);

export const unblockHost = createAsyncThunk(
  'blockList/unblockHost',
  async ({ blockedId, hostId }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post('/api/client/block/blockHost', null, {
        params: { hostId: String(hostId) },
      });
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || 'Failed to unblock host');
      }
      return { blockedId };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to unblock host',
      );
    }
  },
);

export const unblockUser = createAsyncThunk(
  'blockList/unblockUser',
  async ({ blockedId, hostId, userId }, { rejectWithValue }) => {
    try {
      const res = await httpClient.post('/api/client/block/blockUser', null, {
        params: { hostId: String(hostId), userId: String(userId) },
      });
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || 'Failed to unblock user');
      }
      return { blockedId };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message ||
          err.message ||
          'Failed to unblock user',
      );
    }
  },
);

const initialState = {
  open: false,
  items: [],
  page: 1,
  hasMore: true,
  loading: false,
  loadingMore: false,
  error: null,
};

const blockListSlice = createSlice({
  name: 'blockList',
  initialState,
  reducers: {
    openBlockList(state) {
      state.open = true;
      state.items = [];
      state.page = 1;
      state.hasMore = true;
      state.error = null;
    },
    closeBlockList(state) {
      state.open = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBlockedHosts.pending, (state, action) => {
        const page = action.meta?.arg ?? 1;
        if (page === 1) {
          state.loading = true;
          state.error = null;
          state.items = [];
          state.page = 1;
          state.hasMore = true;
        } else {
          state.loadingMore = true;
        }
      })
      .addCase(fetchBlockedHosts.fulfilled, (state, action) => {
        const { page, items } = action.payload;
        state.loading = false;
        state.loadingMore = false;
        state.error = null;
        if (page === 1) {
          state.items = items;
        } else {
          state.items = [...state.items, ...items];
        }
        state.page = page;
        state.hasMore = items.length === PAGE_LIMIT;
      })
      .addCase(fetchBlockedHosts.rejected, (state, action) => {
        state.loading = false;
        state.loadingMore = false;
        if (typeof action.payload === 'string') {
          state.error = action.payload;
        } else if (action.payload && typeof action.payload === 'object') {
          state.error =
            action.payload.message ||
            action.error?.message ||
            'Failed to load blocked hosts';
        } else {
          state.error =
            action.error?.message || 'Failed to load blocked hosts';
        }
      })
      .addCase(unblockHost.fulfilled, (state, action) => {
        const { blockedId } = action.payload;
        state.items = state.items.filter((item) => item._id !== blockedId);
      })
      .addCase(unblockHost.rejected, (state, action) => {
        if (typeof action.payload === 'string') {
          state.error = action.payload;
        } else if (action.payload && typeof action.payload === 'object') {
          state.error =
            action.payload.message ||
            action.error?.message ||
            'Failed to unblock host';
        } else {
          state.error =
            action.error?.message || 'Failed to unblock host';
        }
      })
      .addCase(unblockUser.fulfilled, (state, action) => {
        const { blockedId } = action.payload;
        state.items = state.items.filter((item) => item._id !== blockedId);
      })
      .addCase(unblockUser.rejected, (state, action) => {
        if (typeof action.payload === 'string') {
          state.error = action.payload;
        } else if (action.payload && typeof action.payload === 'object') {
          state.error =
            action.payload.message ||
            action.error?.message ||
            'Failed to unblock user';
        } else {
          state.error =
            action.error?.message || 'Failed to unblock user';
        }
      });
  },
});

export const { openBlockList, closeBlockList } = blockListSlice.actions;
export default blockListSlice.reducer;

