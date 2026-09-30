'use client';

import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ban, X } from 'lucide-react';
import { buildImageUrl } from '@/lib/api';
import {
  closeBlockList,
  fetchBlockedHosts,
  unblockHost,
  unblockUser,
} from '@/store/slices/blockListSlice';
import { useT } from '@/lib/translate';

export default function BlockListDialog() {
  const t = useT();
  const dispatch = useDispatch();
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const user = useSelector((s) => s.auth.user);
  const myHostId = profileUser?.hostId ?? user?.hostId ?? null;
  const { open, items, page, hasMore, loading, loadingMore, error } =
    useSelector((s) => s.blockList);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!open || !hasMore || items.length > 0 || loading || loadingMore) {
      return;
    }
    if (isHost && !myHostId) {
      return;
    }
    dispatch(fetchBlockedHosts(1));
  }, [
    open,
    hasMore,
    items.length,
    loading,
    loadingMore,
    isHost,
    myHostId,
    dispatch,
  ]);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    dispatch(closeBlockList());
  };

  const handleScroll = (e) => {
    if (!hasMore || loadingMore || loading || (isHost && !myHostId)) return;
    const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 80) {
      dispatch(fetchBlockedHosts(page + 1));
    }
  };

  const handleUnblockClick = (item) => {
    if (isHost) {
      const blockedUserId = item?.userId?._id ?? item?.userId;
      if (!myHostId || !blockedUserId) return;
      dispatch(
        unblockUser({
          blockedId: item._id,
          hostId: myHostId,
          userId: blockedUserId,
        }),
      );
      return;
    }
    const hostId = item?.hostId?._id;
    if (!hostId) return;
    dispatch(unblockHost({ blockedId: item._id, hostId }));
  };

  const titleKey = isHost ? 'blocked_users' : 'blocked_hosts';
  const emptyKey = isHost
    ? 'you_have_not_blocked_any_users_yet'
    : 'you_have_not_blocked_any_hosts_yet';
  const endKey = isHost
    ? 'end_of_blocked_users_list'
    : 'end_of_blocked_hosts_list';

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className="glass rounded-2xl border border-card-border w-full max-w-md max-h-[80vh] flex flex-col"
        style={{ background: '#1A0033' }}
      >
        <div className="p-6 border-b border-card-border">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Ban className="w-6 h-6 text-foreground-muted" />
              <h2 className="text-white font-semibold">{t(titleKey)}</h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="text-foreground-muted hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 pt-4 flex-1 flex flex-col">
          {error && (
            <div className="mb-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto space-y-3 pr-1"
          >
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-8 h-8 border-4 border-white/10 border-t-white rounded-full animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-foreground-secondary py-4 text-center">
                {t(emptyKey)}
              </p>
            ) : (
              items.map((item) => {
                const person = isHost
                  ? item.userId || {}
                  : item.hostId || {};
                const personImage = buildImageUrl(
                  person.image ||
                    person.profileImage ||
                    person.avatar,
                  '/images/noData.png',
                );
                const defaultName = isHost ? 'User' : 'Host';
                const unknownName = isHost ? 'Unknown User' : 'Unknown Host';
                return (
                  <div
                    key={item._id}
                    className="flex items-center gap-3 rounded-xl border border-card-border glass px-3 py-2.5 text-white"
                  >
                    <img
                      src={personImage}
                      alt={person.name || defaultName}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {person.name || unknownName}
                      </p>
                      <p className="text-xs text-foreground-muted truncate">
                        {person.country || ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblockClick(item)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                    >
                      {t('unblock')}
                    </button>
                  </div>
                );
              })
            )}

            {loadingMore && items.length > 0 && (
              <div className="flex items-center justify-center py-3">
                <div className="w-6 h-6 border-4 border-white/10 border-t-white rounded-full animate-spin" />
              </div>
            )}

            {!hasMore && items.length > 0 && !loadingMore && (
              <p className="text-[11px] text-foreground-muted text-center py-2">
                {t(endKey)}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
