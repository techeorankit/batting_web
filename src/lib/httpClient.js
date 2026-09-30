import axios from 'axios';
import { getBaseUrl, getApiKey } from './api';
import { auth } from './firebase';
import { getIdToken } from './firebaseAuthClient';
import { resolveAuthCredentials, hasAuthenticatedSession } from './authToken';

const httpClient = axios.create({
  baseURL: getBaseUrl(),
  headers: {
    key: getApiKey(),
  },
});

// Track if we're currently refreshing the token to avoid multiple simultaneous refresh attempts
let isRefreshing = false;
let failedQueue = [];

const USER_NOT_FOUND_MSG = 'User not found in the database.';

function isUserNotFoundError(error) {
  const msg =
    error?.response?.data?.message ??
    error?.response?.data?.error ??
    error?.message ??
    '';
  return String(msg).trim() === USER_NOT_FOUND_MSG;
}

/** Response body can be { status: false, message: "User not found in the database." } with 200/304. */
function isUserNotFoundResponse(data) {
  return data?.status === false && String(data?.message ?? '').trim() === USER_NOT_FOUND_MSG;
}

const INVALID_DETAILS_MSG = 'Oops! Invalid details!!';

/** Response body can be { status: false, message: "Oops! Invalid details!!" } with 200 (e.g. signInOrSignUpUser). */
function isInvalidDetailsResponse(data) {
  return data?.status === false && String(data?.message ?? '').trim() === INVALID_DETAILS_MSG;
}

async function logoutIfBrowser() {
  if (typeof window === 'undefined') return;
  try {
    const { store } = await import('@/store');
    const { logout } = await import('@/store/slices/authSlice');
    store.dispatch(logout());
  } catch (e) {
    console.warn('Failed to dispatch logout:', e);
  }
}

async function syncRefreshedTokenToRedux(currentUser, newToken) {
  if (typeof window === 'undefined') return;
  try {
    const { store } = await import('@/store');
    const { setFirebaseUser } = await import('@/store/slices/authSlice');
    store.dispatch(
      setFirebaseUser({
        uid: currentUser.uid,
        email: currentUser.email,
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL,
        idToken: newToken,
      }),
    );
  } catch (e) {
    console.warn('Failed to update Redux store with refreshed token:', e);
  }
}

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

httpClient.interceptors.request.use(
  async (config) => {
    if (typeof window !== 'undefined') {
      const { token, uid } = await resolveAuthCredentials();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      if (uid) {
        config.headers['x-user-uid'] = uid;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

httpClient.interceptors.response.use(
  async (response) => {
    const data = response?.data;
    if (isUserNotFoundResponse(data)) {
      await logoutIfBrowser();
      const err = new Error(USER_NOT_FOUND_MSG);
      err.status = response?.status;
      err.data = data;
      return Promise.reject(err);
    }
    if (isInvalidDetailsResponse(data)) {
      const err = new Error(INVALID_DETAILS_MSG);
      err.status = response?.status;
      err.data = data;
      return Promise.reject(err);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Any API error "User not found in the database." → logout
    if (isUserNotFoundError(error)) {
      await logoutIfBrowser();
    }

    // Check if error is 401 and we haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (!hasAuthenticatedSession()) {
        await logoutIfBrowser();
        const message =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          'Request failed';
        const normalised = new Error(message);
        normalised.status = error.response?.status;
        normalised.data = error.response?.data;
        return Promise.reject(normalised);
      }

      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            const uid = auth?.currentUser?.uid;
            if (uid) {
              originalRequest.headers['x-user-uid'] = uid;
            }
            return httpClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const currentUser = auth?.currentUser;
        if (!currentUser) {
          throw new Error('No authenticated user');
        }

        const newToken = await getIdToken(currentUser, true);
        const uid = currentUser.uid;

        if (newToken && uid) {
          await syncRefreshedTokenToRedux(currentUser, newToken);

          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          originalRequest.headers['x-user-uid'] = uid;

          processQueue(null, newToken);

          return httpClient(originalRequest);
        } else {
          throw new Error('Failed to refresh token');
        }
      } catch (refreshError) {
        processQueue(refreshError, null);
        await logoutIfBrowser();

        const message =
          refreshError.message ||
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          'Request failed';
        const normalised = new Error(message);
        normalised.status = error.response?.status;
        normalised.data = error.response?.data;
        return Promise.reject(normalised);
      } finally {
        isRefreshing = false;
      }
    }

    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Request failed';
    const normalised = new Error(message);
    normalised.status = error.response?.status;
    normalised.data = error.response?.data;
    return Promise.reject(normalised);
  },
);

export default httpClient;
