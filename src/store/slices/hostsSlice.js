import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';
import { getBaseUrl } from '@/lib/api';

/**
 * Follower list entries are follow documents: `{ _id, followerId, followingId, ... }`.
 * Host profile fields for the grid live on populated `followerId`.
 */
function normalizeFollowerListItem(item) {
  if (!item || typeof item !== 'object') return item;
  const ref = item.followerId;
  if (ref && typeof ref === 'object' && !Array.isArray(ref)) {
    const id = ref._id || ref.id;
    if (id) return { ...ref };
  }
  if (ref && (typeof ref === 'string' || typeof ref === 'number')) {
    return {
      ...item,
      _id: String(ref),
      id: String(ref),
      hostId: String(ref),
    };
  }
  return item;
}

/**
 * Host list + seed-based pagination.
 *
 * The backend returns:
 * - seed
 * - liveHost[]
 * - hosts[]
 * - followedHost[]
 *
 * We:
 * - store `seed` globally in this slice
 * - always pass it on subsequent pages
 * - keep three parallel arrays and only switch UI by filter
 */

export const fetchHosts = createAsyncThunk(
  'hosts/fetchHosts',
  async ({ page = 1, limit = 20, userId, hostId, search }, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const { hosts: hostsState } = state;
      const isHost = state?.userProfile?.isHost === true;
      const baseUrl = getBaseUrl();
      const params = {
        country: 'global',
        start: page,
        limit,
      };
      if (isHost) {
        const resolvedHostId = hostId || userId;
        if (resolvedHostId) params.hostId = resolvedHostId;
      } else {
        if (userId) params.userId = userId;
      }
      const trimmedSearch = typeof search === 'string' ? search.trim() : '';
      if (trimmedSearch) {
        params.search = trimmedSearch;
      }
      if (hostsState.seed && page > 1) {
        params.seed = hostsState.seed;
      }

      const url = isHost
        ? '/api/client/host/fetchHostsList'
        : '/api/client/host/retrieveHosts';

      const response = await httpClient.get(url, {
        baseURL: baseUrl || undefined,
        params,
      });
      const data = response.data || {};

      return {
        page,
        seed: typeof data.seed === 'number' ? data.seed : hostsState.seed,
        liveHost: Array.isArray(data.liveHost) ? data.liveHost : [],
        hosts: Array.isArray(data.hosts) ? data.hosts : [],
        followedHost: Array.isArray(data.followedHost) ? data.followedHost : [],
        followerList: Array.isArray(data.followerList) ? data.followerList : [],
        isHost,
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load hosts');
    }
  },
);

export const fetchSingleHost = createAsyncThunk(
  'hosts/fetchSingleHost',
  async (hostId, { rejectWithValue }) => {
    try {
      const response = await httpClient.get(
        '/api/client/host/retrieveHostDetails',
        { params: { hostId } },
      );
      const data = response.data || {};
      const host = data.host || data.data || data;
      if (!host) throw new Error('Host not found');
      return { host, receivedGifts: Array.isArray(data.receivedGifts) ? data.receivedGifts : [] };
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load profile');
    }
  },
);

const initialState = {
  liveHosts: [],
  hosts: [],
  followedHosts: [],
  followers: [],
  activeFilter: 'live', // 'live' | 'hosts' | 'following' | 'followers'
  seed: null,
  lastFetchedListSearch: null,
  hostsLoading: false,
  hostsError: null,
  hasMore: true,
  currentPage: 1,
  singleHost: null,
  singleHostReceivedGifts: [],
  singleHostLoading: false,
  singleHostError: null,
};

const hostsSlice = createSlice({
  name: 'hosts',
  initialState,
  reducers: {
    setActiveFilter(state, action) {
      state.activeFilter = action.payload;
    },
    resetHostLists(state) {
      state.liveHosts = [];
      state.hosts = [];
      state.followedHosts = [];
      state.followers = [];
      state.seed = null;
      state.lastFetchedListSearch = null;
      state.currentPage = 1;
      state.hasMore = true;
      state.hostsError = null;
    },
    clearSingleHost(state) {
      state.singleHost = null;
      state.singleHostReceivedGifts = [];
      state.singleHostError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Hosts list
      .addCase(fetchHosts.pending, (state, action) => {
        state.hostsLoading = true;
        const page = action.meta?.arg?.page ?? 1;
        if (page === 1) {
          state.hostsError = null;
          state.liveHosts = [];
          state.hosts = [];
          state.followedHosts = [];
          state.followers = [];
          state.seed = null;
          state.currentPage = 1;
          state.hasMore = true;
        }
      })
      .addCase(fetchHosts.fulfilled, (state, action) => {
        state.hostsLoading = false;
        state.hostsError = null;

        const { page, seed, liveHost, hosts, followedHost, followerList: rawFollowerList } =
          action.payload;
        const reqSearch = action.meta?.arg?.search;
        state.lastFetchedListSearch = typeof reqSearch === 'string' ? reqSearch.trim() : '';
        const followerList = Array.isArray(rawFollowerList)
          ? rawFollowerList.map(normalizeFollowerListItem)
          : [];
        state.seed = seed ?? state.seed;

        const appendUnique = (existing, incoming) => {
          const byId = new Map(
            existing.map((h) => {
              const id = h._id || h.id || h.hostId;
              return [id, h];
            }),
          );
          incoming.forEach((h) => {
            const id = h._id || h.id || h.hostId;
            if (id && !byId.has(id)) {
              byId.set(id, h);
            }
          });
          return Array.from(byId.values());
        };

        if (page === 1) {
          state.liveHosts = liveHost;
          state.hosts = hosts;
          state.followedHosts = followedHost;
          state.followers = followerList;
        } else {
          state.liveHosts = appendUnique(state.liveHosts, liveHost);
          state.hosts = appendUnique(state.hosts, hosts);
          state.followedHosts = appendUnique(state.followedHosts, followedHost);
          state.followers = appendUnique(state.followers, followerList);
        }

        state.currentPage = page;
        state.hasMore =
          liveHost.length > 0 || hosts.length > 0 || followedHost.length > 0 || followerList.length > 0;
      })
      .addCase(fetchHosts.rejected, (state, action) => {
        state.hostsLoading = false;
        state.hostsError = action.payload || action.error?.message || 'Failed to load hosts';
      })
      // Single host
      .addCase(fetchSingleHost.pending, (state) => {
        state.singleHostLoading = true;
        state.singleHostError = null;
      })
      .addCase(fetchSingleHost.fulfilled, (state, action) => {
        state.singleHostLoading = false;
        state.singleHostError = null;
        state.singleHost = action.payload.host;
        state.singleHostReceivedGifts = action.payload.receivedGifts;
      })
      .addCase(fetchSingleHost.rejected, (state, action) => {
        state.singleHostLoading = false;
        state.singleHostError =
          action.payload || action.error?.message || 'Failed to load profile';
      });
  },
});

export const { setActiveFilter, resetHostLists, clearSingleHost } = hostsSlice.actions;
export default hostsSlice.reducer;
