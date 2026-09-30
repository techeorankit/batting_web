'use client';

import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { usePathname, useRouter } from 'next/navigation';
import { openLoginModal } from '@/store/slices/uiSlice';
import { hasAuthenticatedSession } from '@/lib/authToken';

/**
 * Layout-level guard for protected routes.
 * - After auth hydration, unauthenticated users are sent to `/` with the login modal
 *   and `loginRedirectPath` set so they return here after login (see GlobalLoginBoundary).
 * - Does not run until authHydrationDone (avoids wrong redirect on refresh).
 * - Requires Firebase session confirmation, not redux-persist alone.
 * - Hides protected content completely until the user logs in.
 */
export default function ProtectedRoute({ children }) {
  const dispatch = useDispatch();
  const router = useRouter();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const firebaseUser = useSelector((s) => s.auth.firebaseUser);
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);
  const pathname = usePathname();

  const sessionConfirmed =
    isAuthenticated && (!!firebaseUser || hasAuthenticatedSession());

  useEffect(() => {
    if (!authHydrationDone || sessionConfirmed) return;
    dispatch(openLoginModal({ redirectPath: pathname }));
    router.replace('/');
  }, [authHydrationDone, sessionConfirmed, pathname, dispatch, router]);

  if (authHydrationDone && !sessionConfirmed) {
    return null;
  }

  return children;
}
