'use client';

import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { clearLegacyAuthStorage } from '@/lib/legacyAuthCleanup';
import {
  setFirebaseUser,
  setUser,
  setAuthHydrationDone,
  logout,
  invalidateStalePersistedSession,
} from '@/store/slices/authSlice';
import { onAuthStateChanged, onIdTokenChanged, getIdToken } from '@/lib/firebaseAuthClient';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import { verifyHostRequestStatus } from '@/store/slices/hostRequestSlice';
import { fetchHostInfo } from '@/store/slices/hostProfileSlice';

const HYDRATION_FALLBACK_MS = 5000;

/**
 * Firebase-first auth bootstrap:
 * - Clears legacy token storage on mount
 * - Restores session from Firebase onAuthStateChanged
 * - Keeps Redux token in sync via onIdTokenChanged
 * - Fetches user profile after Firebase session is confirmed
 */
export default function AuthHydrator({ children }) {
  const dispatch = useDispatch();
  const firebaseAuthResolvedRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    clearLegacyAuthStorage();

    const markHydrationDone = () => {
      if (mounted) dispatch(setAuthHydrationDone(true));
    };

    const mapFirebaseUser = (firebaseUser, idToken) => ({
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      photoURL: firebaseUser.photoURL,
      idToken,
    });

    const initSocketForUser = async (userData, hostSocketId) => {
      try {
        const { initSocket } = await import('@/lib/socketService');
        initSocket(userData, hostSocketId);
      } catch {
        // ignore: socket init is non-blocking during hydration
      }
    };

    const fetchAndSetUserProfile = async (uid, onUserNotFound) => {
      if (!mounted) return;
      try {
        const result = await dispatch(fetchUserProfile()).unwrap();
        if (!mounted) return;
        const userData = result?.user;
        const isHost = result?.isHost === true;
        if (userData && userData._id) {
          dispatch(setUser(userData));
        } else {
          dispatch(setUser({ uid, _id: uid }));
        }

        if (isHost) {
          const hostId = userData?.hostId;
          if (hostId) {
            try {
              const hostResult = await dispatch(fetchHostInfo(hostId)).unwrap();
              const host = hostResult?.host || null;
              const hostSocketId = host?._id || host?.id || null;
              if (hostSocketId) {
                await initSocketForUser(userData, hostSocketId);
              } else {
                await initSocketForUser(userData);
              }
            } catch {
              await initSocketForUser(userData);
            }
          } else {
            await initSocketForUser(userData);
          }
        } else {
          try {
            await dispatch(verifyHostRequestStatus()).unwrap();
          } catch {
            // Host request status failures are non-blocking during hydration.
          }
        }
      } catch (error) {
        if (!mounted) return;
        const status = error?.status;
        const msg = (error?.message ?? '').toLowerCase();
        const isUserNotFound =
          status === 401 || status === 404 || msg.includes('user not found') || msg.includes('not found');
        if (isUserNotFound && typeof onUserNotFound === 'function') {
          onUserNotFound();
          return;
        }
        console.warn('Failed to fetch user profile on hydration, using uid as _id', error);
        dispatch(setUser({ uid, _id: uid }));
      }
    };

    const handleUserNotFound = () => {
      if (!mounted) return;
      clearLegacyAuthStorage();
      dispatch(logout());
    };

    let unsubscribeAuth = null;
    let unsubscribeToken = null;

    try {
      unsubscribeToken = onIdTokenChanged(async (firebaseUser) => {
        if (!mounted || !firebaseUser) return;
        try {
          const idToken = await getIdToken(firebaseUser);
          if (!mounted || !idToken) return;
          dispatch(setFirebaseUser(mapFirebaseUser(firebaseUser, idToken)));
        } catch (e) {
          console.warn('Token change sync failed:', e);
        }
      });

      unsubscribeAuth = onAuthStateChanged(async (firebaseUser) => {
        if (!mounted) return;

        firebaseAuthResolvedRef.current = true;

        if (!firebaseUser) {
          dispatch(logout());
          markHydrationDone();
          return;
        }

        const idToken = await getIdToken(firebaseUser, true);
        if (!mounted || !idToken) {
          markHydrationDone();
          return;
        }

        dispatch(setFirebaseUser(mapFirebaseUser(firebaseUser, idToken)));

        try {
          await fetchAndSetUserProfile(firebaseUser.uid, handleUserNotFound);
        } finally {
          markHydrationDone();
        }
      });
    } catch {
      markHydrationDone();
    }

    const fallbackTimer = setTimeout(() => {
      if (!mounted || firebaseAuthResolvedRef.current) return;
      dispatch(invalidateStalePersistedSession());
      markHydrationDone();
    }, HYDRATION_FALLBACK_MS);

    return () => {
      mounted = false;
      clearTimeout(fallbackTimer);
      if (typeof unsubscribeAuth === 'function') unsubscribeAuth();
      if (typeof unsubscribeToken === 'function') unsubscribeToken();
    };
  }, [dispatch]);

  return children;
}
