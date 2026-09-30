import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const initiateHostRequest = createAsyncThunk(
  'hostRequest/initiateHostRequest',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await httpClient.post('/api/client/host/initiateHostRequest', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = response?.data ?? response;

      if (data?.status === false) {
        return rejectWithValue({
          status: false,
          message: data?.message || 'Submission failed',
          raw: data,
        });
      }

      return { raw: data };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to submit host request',
      });
    }
  },
);

export const verifyHostRequestStatus = createAsyncThunk(
  'hostRequest/verifyHostRequestStatus',
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpClient.get('/api/client/host/verifyHostRequestStatus');
      const data = response?.data ?? response;

      // ✅ Directly use status
      if (typeof data?.status !== 'boolean') {
        throw new Error('Invalid response format');
      }

      const requestCodeRaw = data?.data;
      const requestCode =
        typeof requestCodeRaw === 'number'
          ? requestCodeRaw
          : typeof requestCodeRaw === 'string' && requestCodeRaw.trim() !== ''
            ? Number(requestCodeRaw)
            : null;

      const details =
        data && typeof data === 'object'
          ? {
              appliedDate: data?.appliedDate ?? null,
              photoGallery: Array.isArray(data?.photoGallery) ? data.photoGallery : [],
              image: data?.image ?? null,
              name: data?.name ?? null,
              dob: data?.dob ?? null,
              gender: data?.gender ?? null,
              country: data?.country ?? null,
              countryFlagImage: data?.countryFlagImage ?? null,
              bio: data?.bio ?? null,
            }
          : null;

      return {
        raw: data,
        status: data.status,
        requestCode: Number.isFinite(requestCode) ? requestCode : null,
        details,
      };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to verify host request status',
      });
    }
  },
);

export const fetchPersonalityImpressions = createAsyncThunk(
  'hostRequest/fetchPersonalityImpressions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpClient.get('/api/client/host/getPersonalityImpressions');
      const data = response?.data ?? response;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to load personality impressions');
      }

      const items = Array.isArray(data?.personalityImpressions)
        ? data.personalityImpressions
        : Array.isArray(data?.data)
          ? data.data
          : [];

      const options = (Array.isArray(items) ? items : [])
        .map((x) => {
          if (typeof x === 'string') return { value: x, label: x };
          const label = x?.name || x?.title || x?.label || x?.value;
          return label ? { value: String(label), label: String(label) } : null;
        })
        .filter(Boolean);

      return { raw: data, options };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load personality impressions',
      });
    }
  },
);

export const fetchIdentityDocuments = createAsyncThunk(
  'hostRequest/fetchIdentityDocuments',
  async (_, { rejectWithValue }) => {
    try {
      const response = await httpClient.get('/api/client/identityProof/fetchIdentityDocuments');
      const data = response?.data ?? response;
      if (data?.status === false) {
        throw new Error(data?.message || 'Failed to load identity documents');
      }

      const items = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      return { raw: data, items: Array.isArray(items) ? items : [] };
    } catch (err) {
      return rejectWithValue({
        status: err?.response?.status,
        message:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load identity documents',
      });
    }
  },
);

const initialState = {
  status: null,
  requestCode: null,
  details: null,
  raw: null,
  loading: false,
  error: null,
  submitLoading: false,
  submitError: null,
  submitRaw: null,
  personalityImpressions: [],
  personalityImpressionsLoading: false,
  personalityImpressionsError: null,
  identityDocuments: [],
  identityDocumentsLoading: false,
  identityDocumentsError: null,
};

const hostRequestSlice = createSlice({
  name: 'hostRequest',
  initialState,
  reducers: {
    clearHostRequestStatus(state) {
      state.status = null;
      state.requestCode = null;
      state.details = null;
      state.raw = null;
      state.loading = false;
      state.error = null;
      state.submitLoading = false;
      state.submitError = null;
      state.submitRaw = null;
    },
    startHostRequestResubmission(state) {
      state.status = false;
      state.requestCode = null;
      state.details = null;
      state.raw = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initiateHostRequest.pending, (state) => {
        state.submitLoading = true;
        state.submitError = null;
        state.submitRaw = null;
      })
      .addCase(initiateHostRequest.fulfilled, (state, action) => {
        state.submitLoading = false;
        state.submitError = null;
        state.submitRaw = action.payload?.raw ?? null;
      })
      .addCase(initiateHostRequest.rejected, (state, action) => {
        state.submitLoading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.submitError = payload.message || 'Failed to submit host request';
          state.submitRaw = payload.raw ?? null;
        } else {
          state.submitError = payload || 'Failed to submit host request';
          state.submitRaw = null;
        }
      });

    builder
      .addCase(verifyHostRequestStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyHostRequestStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.status =
          typeof action.payload.status === 'boolean' ? action.payload.status : null;
        state.requestCode =
          typeof action.payload.requestCode === 'number' ? action.payload.requestCode : null;
        state.details = action.payload.details ?? null;
        state.raw = action.payload.raw ?? null;
      })
      .addCase(verifyHostRequestStatus.rejected, (state, action) => {
        state.loading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.error = payload.message || 'Failed to verify host request status';
        } else {
          state.error = payload || 'Failed to verify host request status';
        }
      });

    builder
      .addCase(fetchPersonalityImpressions.pending, (state) => {
        state.personalityImpressionsLoading = true;
        state.personalityImpressionsError = null;
      })
      .addCase(fetchPersonalityImpressions.fulfilled, (state, action) => {
        state.personalityImpressionsLoading = false;
        state.personalityImpressionsError = null;
        state.personalityImpressions = Array.isArray(action.payload?.options)
          ? action.payload.options
          : [];
      })
      .addCase(fetchPersonalityImpressions.rejected, (state, action) => {
        state.personalityImpressionsLoading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.personalityImpressionsError =
            payload.message || 'Failed to load personality impressions';
        } else {
          state.personalityImpressionsError =
            payload || 'Failed to load personality impressions';
        }
        state.personalityImpressions = [];
      });

    builder
      .addCase(fetchIdentityDocuments.pending, (state) => {
        state.identityDocumentsLoading = true;
        state.identityDocumentsError = null;
      })
      .addCase(fetchIdentityDocuments.fulfilled, (state, action) => {
        state.identityDocumentsLoading = false;
        state.identityDocumentsError = null;
        state.identityDocuments = Array.isArray(action.payload?.items)
          ? action.payload.items
          : [];
      })
      .addCase(fetchIdentityDocuments.rejected, (state, action) => {
        state.identityDocumentsLoading = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.identityDocumentsError = payload.message || 'Failed to load identity documents';
        } else {
          state.identityDocumentsError = payload || 'Failed to load identity documents';
        }
        state.identityDocuments = [];
      });
  },
});

export const { clearHostRequestStatus, startHostRequestResubmission } =
  hostRequestSlice.actions;
export default hostRequestSlice.reducer;

