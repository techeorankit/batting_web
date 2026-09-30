'use client';

import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { fetchChatList } from '@/lib/chatApi';
import { useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { useSocket } from '@/contexts/SocketContext';
import { ChatSocketParams } from '@/lib/socketChatConstants';
import { isUnknownDisplayName, resolveDisplayNameWithFallback } from '@/lib/chatDisplayName';

const ChatListContext = createContext(null);

const PAGE_SIZE = 20;

/** First parseable timestamp from message fields (avoids display-only `date` like "10:30 AM"). */
function resolveLastChatMessageTime(msg, existingTime) {
  const candidates = [
    msg.lastChatMessageTime,
    msg.createdAt,
    msg.updatedAt,
    msg.time,
    msg.date,
  ];
  for (const c of candidates) {
    if (c == null || c === '') continue;
    const ts = new Date(c).getTime();
    if (!Number.isNaN(ts)) {
      return c;
    }
  }
  if (existingTime != null && existingTime !== '') {
    const ts = new Date(existingTime).getTime();
    if (!Number.isNaN(ts)) {
      return existingTime;
    }
  }
  return new Date().toISOString();
}

function resolveEntityId(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value._id ?? value.id ?? value.userId ?? null;
  return value;
}

function resolveCounterpartyUserId(item, hostIdentity) {
  if (!item) return null;
  const hostIdNorm = hostIdentity != null ? String(hostIdentity) : null;
  const candidates = [
    item.receiverId,
    item.receiverUserId,
    item.userId,
    item.otherUserId,
    item.participantId,
    item.senderId,
  ];
  for (const c of candidates) {
    const id = resolveEntityId(c);
    if (id == null) continue;
    const idNorm = String(id);
    if (!hostIdNorm || idNorm !== hostIdNorm) return id;
  }
  return null;
}

function ensureMessageCreatedAt(msg) {
  if (!msg) return msg;
  if (msg.createdAt != null && msg.createdAt !== '') return msg;
  const fallback = resolveLastChatMessageTime(msg);
  return { ...msg, createdAt: fallback };
}

export function ChatListProvider({ children }) {
  const user = useSelector((s) => s.auth.user);
  const currentUserId = user?._id || user?.uid;
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const pathname = usePathname();
  const { socket, isConnected, subscribeToEvent, chatMessageSentEvent } = useSocket();

  const [chatList, setChatList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const activeChatTopicId = pathname?.match(/\/chat\/([^/]+)/)?.[1] ?? null;
  const activeChatTopicIdRef = useRef(activeChatTopicId);
  activeChatTopicIdRef.current = activeChatTopicId;

  const loadList = useCallback(async (pageNum = 1, append = false) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const hostId = profileUser?.hostId ?? user?.hostId ?? currentUserId;
      const { chatList: list } = await fetchChatList({ start: pageNum, limit: PAGE_SIZE, isHost, hostId });
      const normalizedList = Array.isArray(list)
        ? list.map((item) => {
          if (!isHost) return item;
          const counterpartId = resolveCounterpartyUserId(item, hostId);
          if (!counterpartId || item?.receiverId) return item;
          return { ...item, receiverId: counterpartId };
        })
        : [];
      setChatList((prev) => (append ? [...prev, ...normalizedList] : normalizedList));
      setHasMore(normalizedList.length >= PAGE_SIZE);
      setPage(pageNum);
    } catch (e) {
      console.error('fetchChatList failed', e);
      setHasMore(false);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [isHost, profileUser?.hostId, user?.hostId, currentUserId, user]);

  useEffect(() => {
    loadList(1);
  }, [loadList]);

  const refresh = useCallback(() => loadList(1), [loadList]);
  const getItemByTopic = useCallback(
    (chatTopic) => chatList.find((c) => (c.chatTopic || c._id) === chatTopic),
    [chatList],
  );
  const getItemByReceiverId = useCallback(
    (receiverId) =>
      chatList.find(
        (c) =>
          c.receiverId === receiverId ||
          (c.receiverId && (c.receiverId._id ?? c.receiverId) === receiverId),
      ),
    [chatList],
  );

  const markChatRead = useCallback((chatTopicId) => {
    if (!chatTopicId) return;
    setChatList((prev) =>
      prev.map((c) => {
        const tid = c.chatTopic || c._id;
        if (tid !== chatTopicId) return c;
        if (!c.unreadCount) return c;
        return { ...c, unreadCount: 0 };
      }),
    );
  }, []);

  const incrementUnread = useCallback((chatTopicId, by = 1) => {
    if (!chatTopicId) return;
    setChatList((prev) =>
      prev.map((c) => {
        const tid = c.chatTopic || c._id;
        if (tid !== chatTopicId) return c;
        const next = (Number(c.unreadCount) || 0) + (Number(by) || 1);
        return { ...c, unreadCount: next };
      }),
    );
  }, []);

  /**
   * Ensure a conversation row exists and is updated for a new socket message.
   * Moves the row to the top.
   */
  const upsertChatFromIncomingMessage = useCallback(
    (msg) => {
      if (!msg) return;
      const normalizedMsg = ensureMessageCreatedAt(msg);
      const topicId = normalizedMsg.chatTopicId ?? normalizedMsg.chatTopic;
      if (!topicId) return;

      const sid = normalizedMsg.senderId?._id ?? normalizedMsg.senderId ?? normalizedMsg.senderUserId;
      const rid = normalizedMsg.receiverId?._id ?? normalizedMsg.receiverId;
      const isInbound = currentUserId && sid && sid !== currentUserId;
      const otherUserId = isInbound ? sid : rid;
      const senderPreferredName = resolveDisplayNameWithFallback(
        normalizedMsg.senderName,
        normalizedMsg.userName,
        normalizedMsg.name,
      );
      const receiverPreferredName = resolveDisplayNameWithFallback(
        normalizedMsg.receiverName,
        normalizedMsg.name,
        normalizedMsg.senderName,
      );

      setChatList((prev) => {
        const idx = prev.findIndex((c) => (c.chatTopic || c._id) === topicId);
        const existing = idx >= 0 ? prev[idx] : null;

        const lastTime = resolveLastChatMessageTime(normalizedMsg, existing?.lastChatMessageTime);

        const updated = {
          ...(existing || {}),
          chatTopic: existing?.chatTopic || topicId,
          _id: existing?._id || topicId,
          receiverId: existing?.receiverId || otherUserId || existing?.receiverId,
          name: isInbound
            ? resolveDisplayNameWithFallback(senderPreferredName, existing?.name, receiverPreferredName)
            : resolveDisplayNameWithFallback(existing?.name, receiverPreferredName, senderPreferredName),
          image:
            existing?.image
            || normalizedMsg.receiverImage
            || normalizedMsg.userImage
            || normalizedMsg.senderImage
            || normalizedMsg.image
            || existing?.image
            || null,
          message: normalizedMsg.message ?? existing?.message ?? '',
          messageType: normalizedMsg.messageType ?? existing?.messageType,
          createdAt: normalizedMsg.createdAt ?? existing?.createdAt ?? lastTime,
          lastChatMessageTime: lastTime,
        };

        if (!existing) return [updated, ...prev];
        return [updated, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
      });
    },
    [currentUserId],
  );

  /**
   * Patch name/image/receiverId on an existing chat item without overwriting
   * valid values that are already set.
   */
  const updateChatItemMeta = useCallback((topicId, { name, image, receiverId: rid } = {}) => {
    if (!topicId) return;
    setChatList((prev) => {
      const idx = prev.findIndex((c) => (c.chatTopic || c._id) === topicId);
      if (idx === -1) return prev;
      const existing = prev[idx];
      const existingNameUnknown = isUnknownDisplayName(existing.name);
      const nextName = resolveDisplayNameWithFallback(name, existingNameUnknown ? '' : existing.name);
      const needsUpdate =
        (nextName && nextName !== existing.name) ||
        (image && !existing.image) ||
        (rid && !existing.receiverId);
      if (!needsUpdate) return prev;
      const next = [...prev];
      next[idx] = {
        ...existing,
        name: nextName || existing.name,
        image: existing.image || image || existing.image,
        receiverId: existing.receiverId || rid || existing.receiverId,
      };
      return next;
    });
  }, []);

  /** Add a conversation to the list optimistically (e.g. when opening from profile). */
  const addChatItemOptimistic = useCallback((item) => {
    if (!item || !(item.chatTopic || item._id)) return;
    setChatList((prev) => {
      const topicId = item.chatTopic || item._id;
      if (prev.some((c) => (c.chatTopic || c._id) === topicId)) return prev;
      return [item, ...prev];
    });
  }, []);

  useEffect(() => {
    if (!socket || !isConnected || !subscribeToEvent) return () => {};

    const parseIncoming = (raw) => {
      try {
        if (raw == null) return null;
        if (typeof raw === 'string') return JSON.parse(raw);
        if (raw?.data != null) {
          const d = raw.data;
          return typeof d === 'string' ? JSON.parse(d) : d;
        }
        if (raw && typeof raw === 'object') {
          // Server might send { data: "<json>", messageId?: ... } or already the message object.
          if (typeof raw[ChatSocketParams.data] !== 'undefined') {
            const d = raw[ChatSocketParams.data];
            return typeof d === 'string' ? JSON.parse(d) : d;
          }
          return raw;
        }
        return null;
      } catch (e) {
        console.warn('ChatList: parse incoming failed', e);
        return null;
      }
    };

    const handleIncomingMessage = (raw) => {
      const msg = parseIncoming(raw);
      if (!msg) return;
      const topicId = msg.chatTopicId ?? msg.chatTopic;
      if (!topicId) return;

      const sid = msg.senderId?._id ?? msg.senderId ?? msg.senderUserId;
      const isInbound = currentUserId && sid && sid !== currentUserId;

      upsertChatFromIncomingMessage(msg);

      const activeId = activeChatTopicIdRef.current;
      if (isInbound) {
        if (activeId && activeId === topicId) markChatRead(topicId);
        else incrementUnread(topicId, 1);
      }
    };

    const unsub1 = subscribeToEvent(chatMessageSentEvent, handleIncomingMessage);
    const unsub2 = subscribeToEvent('message', handleIncomingMessage);
    return () => {
      if (typeof unsub1 === 'function') unsub1();
      if (typeof unsub2 === 'function') unsub2();
    };
  }, [
    socket,
    isConnected,
    subscribeToEvent,
    chatMessageSentEvent,
    currentUserId,
    incrementUnread,
    markChatRead,
    upsertChatFromIncomingMessage,
  ]);

  const value = {
    chatList,
    loading,
    loadingMore,
    hasMore,
    page,
    loadMore: () => hasMore && !loadingMore && loadList(page + 1, true),
    refresh,
    getItemByTopic,
    getItemByReceiverId,
    addChatItemOptimistic,
    updateChatItemMeta,
    markChatRead,
    incrementUnread,
    upsertChatFromIncomingMessage,
  };

  return <ChatListContext.Provider value={value}>{children}</ChatListContext.Provider>;
}

export function useChatList() {
  const ctx = useContext(ChatListContext);
  if (!ctx) throw new Error('useChatList must be used inside ChatListProvider');
  return ctx;
}
