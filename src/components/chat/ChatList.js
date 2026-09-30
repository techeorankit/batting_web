'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useChatList } from '@/contexts/ChatListContext';
import { buildImageUrl, DEFAULT_IMAGE_URL } from '@/lib/api';
import ImageWithFallback from '@/components/ImageWithFallback';
import { formatTimeAgo } from '@/utils/commonFunctions';
import { Search } from "lucide-react";
import { ChatListSkeleton, ChatListLoadMoreSkeleton } from '@/components/chat/ChatSkeletons';
import { useT } from '@/lib/translate';
import { isUnknownDisplayName, resolveDisplayNameWithFallback } from '@/lib/chatDisplayName';

function isImageLikeMessage(value) {
  const text = String(value ?? '').trim();
  if (!text) return false;
  if (/^https?:\/\//i.test(text) || /^\/?(storage|uploads?)\//i.test(text)) {
    return /\.(png|jpe?g|gif|webp|bmp|svg)(?:\?|#|$)/i.test(text);
  }
  return false;
}

export default function ChatList({ activeChatTopic, onSelect, className = '' }) {
  const pathname = usePathname();
  const activeId = activeChatTopic ?? (pathname?.match(/\/chat\/([^/]+)/)?.[1] ?? null);
  const { chatList: list, loading, loadingMore, hasMore, loadMore } = useChatList();
  const t = useT();
  const listScrollRef = useRef(null);
  const loadMoreRef = useRef(null);

  useEffect(() => {
    if (!hasMore || loading || loadingMore) return undefined;
    const root = listScrollRef.current;
    const target = loadMoreRef.current;
    if (!root || !target) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { root, rootMargin: '0px 0px 120px 0px', threshold: 0.1 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, loadMore, list.length]);

  return (
    <div className={`glass flex flex-col h-full w-full md:w-96 border-r border-card-border ${className}`}>
      <div className="p-4 lg:p-6 border-b border-card-border flex-shrink-0">
        <h2 className="font-semibold text-white">{t('messages')}</h2>
        {/* <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground-muted w-5 h-5 flex items-center justify-center" />
          <input
            type="text"
            placeholder={t('search_messages')}
            className="w-full glass-2 rounded-2xl h-[44px] pl-12 pr-4 text-sm text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50 transition-all"
          />
        </div> */}
      </div>

      <div ref={listScrollRef} className="flex-1 overflow-y-auto pb-20 lg:pb-0">
        {loading && list.length === 0 ? (
          <ChatListSkeleton />
        ) : list.length === 0 ? (
          <div className="p-4 text-slate-500 text-sm text-center">{t('no_conversations_yet')}</div>
        ) : (
          <ul>
            {list.map((item) => {
              const topicId = item.chatTopic || item._id;
              const isActive = activeId && (topicId === activeId || item._id === activeId);
              const href = `/chat/${topicId}`;
              const resolvedName = resolveDisplayNameWithFallback(item.senderName, item.name);
              const displayName = isUnknownDisplayName(resolvedName) ? t('unknown') : resolvedName;
              const content = (
                <>
                  <div className="relative shrink-0">
                    <img
                      src={buildImageUrl(item.image)}
                      alt=""
                      width={48}
                      height={48}
                      className="w-12 h-12 md:w-14 md:h-14 rounded-full object-cover"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = DEFAULT_IMAGE_URL;
                      }}
                    />
                    {item.isOnline && (
                      <span
                        className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-white"
                        title={t('online')}
                      />
                    )}
                  </div>
                  <div className=' flex-1 text-left min-w-0'>
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-medium truncate">{displayName}</p>
                      <span className="text-xs text-foreground-muted">{formatTimeAgo(item.lastChatMessageTime) || ''}</span>
                    </div>
                    <div className="flex items-center justify-between">

                      <p className="text-sm truncate text-foreground-secondary">
                        {Number(item.messageType) === 2 || isImageLikeMessage(item.message)
                          ? (t('image') || 'Image')
                          : item.message}
                      </p>
                      {item.unreadCount > 0 && (
                        <span className="ml-2 bg-purple-primary-from rounded-full px-2 py-0.5 text-xs font-semibold flex-shrink-0">
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </>
              );
              return (
                <li key={item._id}>
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className={`w-full flex gap-3 md:gap-4 items-center p-3 text-left transition-colors hover:bg-white/10 ${isActive ? 'bg-white/10' : ''
                        } text-white`}
                    >
                      {content}
                    </button>
                  ) : (
                    <Link
                      href={href}
                      className={`w-full p-4 flex items-center gap-3 md:gap-4 hover:bg-white/5 transition-colors border-b border-card-border ${isActive ? 'bg-white/5' : ''
                        } text-white`}
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div ref={loadMoreRef} className="h-1 w-full" aria-hidden />
        {loadingMore && <ChatListLoadMoreSkeleton />}
      </div>
    </div>
  );
}
