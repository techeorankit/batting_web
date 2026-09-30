import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { initSocket, destroySocket } from '@/lib/socketService';
import {
  initAgoraClient,
  destroyAllAgoraMediaClients,
} from '@/lib/agoraService';
import httpClient from '@/lib/httpClient';
import { clearLegacyAuthStorage } from '@/lib/legacyAuthCleanup';

/** Pull a user-facing message from axios / thrown API errors. */
function getErrorMessage(err) {
  const data = err?.response?.data;
  if (data && typeof data === 'object') {
    if (data.message != null && String(data.message).trim()) return String(data.message).trim();
    if (data.error != null && String(data.error).trim()) return String(data.error).trim();
  }
  if (err?.message && typeof err.message === 'string') return err.message;
  return 'Request failed';
}

/**
 * After initial sign-in, complete profile (no second signInOrSignUpUser).
 * Body: { name, dob, country, countryFlag, bio, profileImageUrl? } — countryFlag → countryFlagImage; image via FormData when profileImageUrl is set.
 */
export const completeSignupProfile = createAsyncThunk(
  'auth/completeSignupProfile',
  async (body, { rejectWithValue }) => {
    try {
      const appendCommonFields = (fd) => {
        fd.append('name', String(body.name ?? ''));
        fd.append('country', String(body.country ?? ''));
        fd.append('countryFlagImage', String(body.countryFlag ?? ''));
        fd.append('bio', String(body.bio ?? ''));
        fd.append('dob', String(body.dob ?? ''));
      };

      const profileImageUrl = body.profileImageUrl;
      if (profileImageUrl && typeof profileImageUrl === 'string' && profileImageUrl.trim()) {
        try {
          const imgRes = await fetch(profileImageUrl);
          if (imgRes.ok) {
            const blob = await imgRes.blob();
            const form = new FormData();
            appendCommonFields(form);
            const mime = blob.type || 'image/jpeg';
            const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
            form.append('image', blob, `profile.${ext}`);
            const response = await httpClient.patch('/api/client/user/modifyUserProfile', form);
            return response.data;
          }
        } catch {
          // fall through to JSON without image
        }
      }

      const updatePayload = {
        name: body.name,
        dob: body.dob,
        country: body.country,
        countryFlagImage: body.countryFlag,
        bio: body.bio,
      };

      const response = await httpClient.patch('/api/client/user/modifyUserProfile', updatePayload);
      return response.data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

export const submitLogin = createAsyncThunk(
  'auth/submitLogin',
  async (body, { rejectWithValue }) => {
    try {
      // Backend expects fcmToken as string; send fallback instead of null.
      // Keep login payload minimal to avoid leaking client-only/random fields.
      const payload = {
        loginType: body.loginType,
        identity: body.identity,
        fcmToken: body.fcmToken != null ? String(body.fcmToken) : 'not_token',
      };
      if (body.email != null) payload.email = body.email;
      if (body.name != null) payload.name = body.name;

      const response = await httpClient.post('/api/client/user/signInOrSignUpUser', payload);

      const metaForPatch = {
        name: body.name,
        countryFlagImage: body.countryFlag,
        country: body.country,
        age: body.age,
        bio: body.bio,
      };

      // After successful login, also persist extended profile details (name, country, age, bio).
      try {
        const updatePayload = {
          name: metaForPatch.name,
          countryFlagImage: metaForPatch.countryFlagImage,
          country: metaForPatch.country,
          age: metaForPatch.age,
          bio: metaForPatch.bio,
        };

        const hasExtendedProfileFields =
          updatePayload.countryFlagImage != null ||
          updatePayload.country != null ||
          updatePayload.age != null ||
          updatePayload.bio != null;

        if (hasExtendedProfileFields) {
          await httpClient.patch('/api/client/user/modifyUserProfile', updatePayload);
        }
      } catch {
        // Do not block login flow if profile update fails.
      }

      return response.data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

const initialState = {
  user: null,
  firebaseUser: null,
  firebaseIdToken: null,
  fcmToken: null,
  token: null,
  loginType: null,
  isAuthenticated: false,
  /**
   * True when the last signInOrSignUpUser response had signUp: true (profile step still required).
   * Used so GlobalLoginBoundary does not close the login modal / redirect until DetailsForm is done.
   */
  signupNeedsDetails: false,
  /** True once we've finished checking auth (Firebase + profile fetch). Prevents login modal flash on protected routes. */
  authHydrationDone: false,
  loginLoading: false,
  loginError: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setFirebaseUser(state, action) {
      state.firebaseUser = action.payload;
      state.firebaseIdToken = action.payload?.idToken || null;
    },
    setFcmToken(state, action) {
      state.fcmToken = action.payload || null;
    },
    setLoginType(state, action) {
      state.loginType = action.payload ?? null;
    },
    setUser(state, action) {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
      // Only initialize socket if we have a full user object (_id),
      // and only for non-host users (hosts will init socket after host info resolves).
      if (state.user && state.user._id) {
        // Initialize global realtime infrastructure after login.
        if (state.user.isHost !== true) {
          initSocket(state.user);
        }
        initAgoraClient();
      }
    },
    logout(state) {
      state.user = null;
      state.firebaseUser = null;
      state.firebaseIdToken = null;
      state.fcmToken = null;
      state.token = null;
      state.loginType = null;
      state.isAuthenticated = false;
      state.signupNeedsDetails = false;
      state.authHydrationDone = true;
      state.loginError = null;
      destroySocket();
      destroyAllAgoraMediaClients();
      if (typeof window !== 'undefined') {
        clearLegacyAuthStorage();
      }
    },
    setAuthHydrationDone(state, action) {
      state.authHydrationDone = action.payload !== false;
    },
    clearLoginError(state) {
      state.loginError = null;
    },
    /**
     * Clears stale redux-persist auth before Firebase confirms session.
     * Does not tear down socket/Agora (unlike logout).
     */
    invalidateStalePersistedSession(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.signupNeedsDetails = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitLogin.pending, (state) => {
        state.loginLoading = true;
        state.loginError = null;
      })
      .addCase(submitLogin.fulfilled, (state, action) => {
        state.loginLoading = false;
        state.loginError = null;
        state.authHydrationDone = true;
        const user = action.payload?.user ?? state.user;
        state.user = user;
        state.token = action.payload?.token ?? null;
        state.isAuthenticated = true;
        state.signupNeedsDetails = action.payload?.signUp === true;
        state.loginType = action.meta.arg?.loginType ?? state.loginType;

        if (state.user) {
          if (state.user.isHost !== true) {
            initSocket(state.user);
          }
          initAgoraClient();
        }
      })
      .addCase(submitLogin.rejected, (state, action) => {
        state.loginLoading = false;
        state.loginError = action.payload || action.error?.message || 'Login failed';
      })
      .addCase(completeSignupProfile.pending, (state) => {
        state.loginLoading = true;
        state.loginError = null;
      })
      .addCase(completeSignupProfile.fulfilled, (state) => {
        state.loginLoading = false;
        state.loginError = null;
        state.signupNeedsDetails = false;
      })
      .addCase(completeSignupProfile.rejected, (state, action) => {
        state.loginLoading = false;
        state.loginError = action.payload || action.error?.message || 'Update failed';
      });
  },
});

export const {
  setFirebaseUser,
  setUser,
  logout,
  setFcmToken,
  setLoginType,
  setAuthHydrationDone,
  clearLoginError,
  invalidateStalePersistedSession,
} = authSlice.actions;
export default authSlice.reducer;
