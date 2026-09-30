'use client';

import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchHosts } from '@/store/slices/hostsSlice';
import { HOST_LIST_PAGE_LIMIT } from './useHostListLandingFetch';

export function useHostListInfiniteScroll({ userId, isHost, hostIdForFetchList, search }) {
  const dispatch = useDispatch();
  const { hostsLoading, hasMore, currentPage } = useSelector((s) => s.hosts);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || !hasMore || hostsLoading) return;
        if (isHost) {
          dispatch(
            fetchHosts({
              page: currentPage + 1,
              limit: HOST_LIST_PAGE_LIMIT,
              hostId: hostIdForFetchList,
              search,
            }),
          );
          return;
        }
        dispatch(
          fetchHosts({
            page: currentPage + 1,
            limit: HOST_LIST_PAGE_LIMIT,
            userId: userId || undefined,
            search,
          }),
        );
      },
      { rootMargin: '100px' },
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, hostsLoading, currentPage, dispatch, userId, isHost, hostIdForFetchList, search]);

  return sentinelRef;
}
