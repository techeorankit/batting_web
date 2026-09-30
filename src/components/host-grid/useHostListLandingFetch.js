'use client';

import { useLayoutEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchHosts, resetHostLists } from '@/store/slices/hostsSlice';
import { getUserId } from '@/utils/commonFunctions';
import { usePathname } from 'next/navigation';

export const HOST_LIST_PAGE_LIMIT = 20;

// In dev (React StrictMode), effects can mount/unmount twice which can cause duplicate API calls.
// We keep a short-lived guard per-route to avoid firing the exact same list request twice.
const lastFetchByKey = new Map();
const inflightByKey = new Map();

/**
 * Refetch host list whenever a discover grid page mounts (/, /hosts, /following, /followers).
 * Each route uses its own grid component so this runs on every landing, not only full refresh.
 */
export function useHostListLandingFetch({ search } = {}) {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const isHost = useSelector((s) => s.userProfile.isHost);
  const authUser = useSelector((s) => s.auth.user);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const userId = getUserId();
  const hostIdForFetchList = profileUser?.hostId ?? authUser?.hostId ?? userId;
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  const searchKey = trimmedSearch || '';

  // If the component is still mounted briefly while navigation happens,
  // clear immediately on pathname changes to avoid showing stale rows.
  useLayoutEffect(() => {
    dispatch(resetHostLists());
  }, [dispatch, pathname]);

  useLayoutEffect(() => {
    // Clear immediately so we never show stale results while switching routes.
    dispatch(resetHostLists());

    // For guests we still want to fetch a public host list; only hosts require an id.
    const canFetch = isHost ? !!hostIdForFetchList : true;
    if (!canFetch) return;

    const fetchKey = [
      pathname,
      isHost ? 'host' : 'guest',
      isHost ? String(hostIdForFetchList) : 'anonymous',
      searchKey,
    ].join('|');

    const now = Date.now();
    const last = lastFetchByKey.get(fetchKey);
    // StrictMode remount happens almost instantly; skip duplicates within a short window.
    if (last && now - last < 2000) return;
    lastFetchByKey.set(fetchKey, now);

    if (inflightByKey.has(fetchKey)) return;

    if (isHost) {
      const p = dispatch(
        fetchHosts({
          page: 1,
          limit: HOST_LIST_PAGE_LIMIT,
          hostId: hostIdForFetchList,
          search: trimmedSearch || undefined,
        }),
      );
      inflightByKey.set(fetchKey, p);
      p.finally(() => inflightByKey.delete(fetchKey));
      return;
    }

    const p = dispatch(
      fetchHosts({
        page: 1,
        limit: HOST_LIST_PAGE_LIMIT,
        userId: userId || undefined,
        search: trimmedSearch || undefined,
      }),
    );
    inflightByKey.set(fetchKey, p);
    p.finally(() => inflightByKey.delete(fetchKey));

    return () => {
      // Also clear on unmount so old list state can't flash on next route.
      dispatch(resetHostLists());
    };
  }, [dispatch, isHost, hostIdForFetchList, userId, searchKey]);

  return {
    userId,
    isHost,
    hostIdForFetchList,
    search: trimmedSearch || undefined,
  };
}
