'use client';

import { auth } from './firebase';
import { getIdToken } from './firebaseAuthClient';

/**
 * Resolve Firebase ID token and uid for API auth.
 * Firebase session is the source of truth; Redux is synced but never used without an active session.
 */
export async function resolveAuthCredentials() {
  if (typeof window === 'undefined') {
    return { token: null, uid: null };
  }

  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return { token: null, uid: null };
  }

  const token = await getIdToken(currentUser);
  if (!token) {
    return { token: null, uid: currentUser.uid ?? null };
  }

  const { store } = await import('@/store');
  const { setFirebaseUser } = await import('@/store/slices/authSlice');
  const state = store.getState().auth;

  if (token !== state.firebaseIdToken || currentUser.uid !== state.firebaseUser?.uid) {
    store.dispatch(
      setFirebaseUser({
        uid: currentUser.uid,
        email: currentUser.email,
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL,
        idToken: token,
      }),
    );
  }

  return { token, uid: currentUser.uid };
}

/**
 * Returns true when Firebase has an active session.
 */
export function hasAuthenticatedSession() {
  if (typeof window === 'undefined') return false;
  return !!auth?.currentUser;
}
