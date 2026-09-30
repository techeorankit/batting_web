'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter } from 'next/navigation';
import * as Popover from '@radix-ui/react-popover';
import * as Dialog from '@radix-ui/react-dialog';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { fetchChatHistory, pushChatMessageImage } from '@/lib/chatApi';
import { emitChatMessage, emitMessageSeen, emitChatGiftSent, formatDateForEmit, CHAT_MESSAGE_TYPE } from '@/lib/chatSocket';
import { buildImageUrl } from '@/lib/api';
import ImageWithFallback from '@/components/ImageWithFallback';
import ChatMessageImage, { getChatMessageImageSrc } from '@/components/chat/ChatMessageImage';
import ChatMessageAudio, { getChatMessageAudioSrc } from '@/components/chat/ChatMessageAudio';
import {
  ChatAreaHistorySkeleton,
  ChatOlderMessagesSkeleton,
} from '@/components/chat/ChatSkeletons';
import { useChatList } from '@/contexts/ChatListContext';
import { useSocket } from '@/contexts/SocketContext';
import { Send, Video, Phone, MoreVertical, Paperclip, Gift, Smile, ArrowLeft, Ban, Flag, X, MessageCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import LiveGiftDrawer from '@/components/LiveGiftDrawer';
import SvgaPlayer from '@/components/SvgaPlayer';
import ChatSvgaPreviewPlayer from '@/components/ChatSvgaPreviewPlayer';
import FeedbackSnackbar from '@/components/FeedbackSnackbar';
import { useT } from '@/lib/translate';
import httpClient from '@/lib/httpClient';
import { useCall } from '@/contexts/CallContext';
import { blockHostFromChat, blockUserFromChat } from '@/store/slices/blockListSlice';
import { fetchReportReasons, submitReport, resetReportState } from '@/store/slices/reportSlice';
import { fetchHostInfo } from '@/store/slices/hostProfileSlice';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import ReportDrawer from '@/components/chat/ReportDrawer';
import BlockConfirmDialog from '@/components/chat/BlockConfirmDialog';
import { ChatSocketEvents } from '@/lib/socketChatConstants';
import { isUnknownDisplayName, resolveDisplayNameWithFallback } from '@/lib/chatDisplayName';

const CHAT_HISTORY_PAGE_SIZE = 10;

/** Normalize to Date (handles ISO string or already formatted time string). */
function parseTime(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Format for display: "06:00 PM" for today, or "Feb 14, 06:00 PM" for other days.
 * Accepts ISO date string or already formatted time/date string; if unparseable, returns as-is.
 */
function formatTime(dateStr) {
  if (dateStr == null || dateStr === '') return '';
  const d = parseTime(dateStr);
  if (!d) return String(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** Compare user/topic ids from API (string, ObjectId, or { _id }). */
function normalizeParticipantId(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'object' && value._id != null) return String(value._id);
  return String(value);
}

function normalizeMessageType(mt) {
  const n = Number(mt);
  return Number.isFinite(n) ? n : CHAT_MESSAGE_TYPE.TEXT;
}

export default function ChatArea({ chatTopicId: chatTopicIdProp, receiverId, receiverName, receiverImage, currentUserId }) {
  const t = useT();
  const router = useRouter();
  const dispatch = useDispatch();
  const { addChatItemOptimistic, getItemByTopic, getItemByReceiverId, markChatRead, refresh, updateChatItemMeta } = useChatList();
  const { socket, isConnected, subscribeToEvent, chatMessageSentEvent } = useSocket();
  const user = useSelector((s) => s.auth.user);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const { startCall, startFakeCall } = useCall();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [resolvedChatTopicId, setResolvedChatTopicId] = useState(null);
  const [inputText, setInputText] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [hostCallMeta, setHostCallMeta] = useState(null); // { audioCallCharge, videoCallCharge, chatRate, isFollow, isFake, video }
  const [callChargeDialog, setCallChargeDialog] = useState({ open: false, type: null });
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [chatImagePreviewSrc, setChatImagePreviewSrc] = useState(null);
  const [chatSvgaPreviewUrl, setChatSvgaPreviewUrl] = useState(null);
  const [quickMessageCooldowns, setQuickMessageCooldowns] = useState({});
  const [chatOptionsOpen, setChatOptionsOpen] = useState(false);
  const [blockFromChatLoading, setBlockFromChatLoading] = useState(false);
  const [blockFromChatError, setBlockFromChatError] = useState(null);
  const [reportDrawerOpen, setReportDrawerOpen] = useState(false);
  const [selectedReportReason, setSelectedReportReason] = useState(null);
  const [reportSubmitDone, setReportSubmitDone] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [insufficientCoinsToast, setInsufficientCoinsToast] = useState({ open: false, message: '' });
  const [imageSendErrorToast, setImageSendErrorToast] = useState({ open: false, message: '' });
  const reportState = useSelector((s) => s.report);
  const updateChatItemMetaRef = useRef(updateChatItemMeta);
  const listRef = useRef(null);
  const listEndRef = useRef(null);
  const inputRef = useRef(null);
  const messageInputRef = useRef(null);
  const loadingMoreRef = useRef(false);
  const topicIdRef = useRef(chatTopicIdProp ?? null);
  const receiverIdRef = useRef(receiverId);
  const currentUserIdRef = useRef(currentUserId);
  const chatTopicIdPropRef = useRef(chatTopicIdProp ?? null);
  const receiverNameRef = useRef(receiverName ?? null);
  const receiverImageRef = useRef(receiverImage ?? null);
  const addChatItemOptimisticRef = useRef(addChatItemOptimistic);
  const getItemByTopicRef = useRef(getItemByTopic);
  const getItemByReceiverIdRef = useRef(getItemByReceiverId);
  const hasMoreRef = useRef(hasMore);
  const pageRef = useRef(page);
  const initialLoadKeyRef = useRef(null);
  const scrollCooldownRef = useRef(0);
  const prevMessagesLengthRef = useRef(0);
  const lastSeenEmittedIdRef = useRef(null);
  /** Dedup socket replays (same server id delivered twice). Cleared when switching chats. */
  const processedSocketMessageIdsRef = useRef(new Set());
  /** Ensure we only redirect `/chat?receiverId=...` → `/chat/[chatTopicId]` once per receiver. */
  const topicRedirectedRef = useRef(new Set());
  /** Effective sender ID: host's own host-profile ID when logged in as host, otherwise the user ID. */
  const hostIdRef = useRef(null);
  const isHostRef = useRef(isHost);
  const coinRefreshTimerRef = useRef(null);
  const quickMessageCooldownTimerRef = useRef({});
  const quickMessageCooldownUntilRef = useRef({});
  currentUserIdRef.current = currentUserId;
  hostIdRef.current = isHost ? (profileUser?.hostId ?? user?.hostId ?? null) : null;
  isHostRef.current = isHost;
  chatTopicIdPropRef.current = chatTopicIdProp ?? null;
  receiverNameRef.current = receiverName ?? null;
  receiverImageRef.current = receiverImage ?? null;
  addChatItemOptimisticRef.current = addChatItemOptimistic;
  getItemByTopicRef.current = getItemByTopic;
  getItemByReceiverIdRef.current = getItemByReceiverId;
  updateChatItemMetaRef.current = updateChatItemMeta;
  hasMoreRef.current = hasMore;
  pageRef.current = page;

  const chatTopicId = chatTopicIdProp ?? resolvedChatTopicId;
  topicIdRef.current = chatTopicId;
  receiverIdRef.current = receiverId;

  // Patch the sidebar chat-list item with the correct name/image as soon as
  // we know both the chatTopicId and the receiver details. This prevents the
  // "Unknown" label that occurs when the socket echo arrives without name fields.
  useEffect(() => {
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    if (!topicId) return;
    if (!receiverName && !receiverImage) return;
    if (typeof updateChatItemMetaRef.current === 'function') {
      updateChatItemMetaRef.current(topicId, {
        name: receiverName || '',
        image: receiverImage || '',
        receiverId,
      });
    }
  }, [chatTopicIdProp, resolvedChatTopicId, receiverName, receiverImage, receiverId]);

  useEffect(() => {
    let cancelled = false;
    if (!receiverId) return;
    if (isHost) return;
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    (async () => {
      try {
        const response = await httpClient.get('/api/client/host/retrieveHostDetails', { params: { hostId: receiverId } });
        const data = response?.data || {};
        const host = data.host || data.data || data;
        if (cancelled) return;
        setHostCallMeta({
          audioCallCharge: host?.audioCallCharge ?? host?.audioCallRate ?? 0,
          videoCallCharge: host?.videoCallCharge ?? host?.privateCallRate ?? 0,
          chatRate: host?.chatRate ?? 0,
          isFollow: host?.isFollow ?? host?.isFollowing ?? false,
          isFake: host?.isFake === true,
          video: Array.isArray(host?.video) ? host.video : [],
        });
        const metaName = host?.name || host?.username || host?.displayName || '';
        const metaImage = host?.profileImage || host?.image || host?.photoURL || '';
        if (
          topicId
          && typeof updateChatItemMetaRef.current === 'function'
          && ((!receiverName && metaName) || (!receiverImage && metaImage))
        ) {
          updateChatItemMetaRef.current(topicId, {
            name: metaName,
            image: metaImage,
            receiverId,
          });
        }
      } catch {
        if (cancelled) return;
        setHostCallMeta(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [receiverId, isHost, chatTopicIdProp, resolvedChatTopicId, receiverName, receiverImage]);

  const closeInsufficientCoinsToast = useCallback(() => {
    setInsufficientCoinsToast((prev) => ({ ...prev, open: false }));
  }, []);
  const closeImageSendErrorToast = useCallback(() => {
    setImageSendErrorToast((prev) => ({ ...prev, open: false }));
  }, []);

  const openWalletFromToast = useCallback(() => {
    setInsufficientCoinsToast((prev) => ({ ...prev, open: false }));
    router.push('/wallet');
  }, [router]);

  const refreshCoinProfile = useCallback(() => {
    const hostIdForRefresh = profileUser?.hostId ?? user?.hostId ?? null;
    if (isHost && hostIdForRefresh) {
      dispatch(fetchHostInfo(hostIdForRefresh));
      return;
    }
    dispatch(fetchUserProfile());
  }, [dispatch, isHost, profileUser?.hostId, user?.hostId]);
  const refreshCoinProfileRef = useRef(refreshCoinProfile);
  refreshCoinProfileRef.current = refreshCoinProfile;
  const scheduleHostCoinRefresh = useCallback(() => {
    if (!isHostRef.current) return;
    if (coinRefreshTimerRef.current) clearTimeout(coinRefreshTimerRef.current);
    coinRefreshTimerRef.current = setTimeout(() => {
      coinRefreshTimerRef.current = null;
      if (typeof refreshCoinProfileRef.current === 'function') {
        refreshCoinProfileRef.current();
      }
    }, 250);
  }, []);

  useEffect(() => () => {
    if (coinRefreshTimerRef.current) clearTimeout(coinRefreshTimerRef.current);
  }, []);
  useEffect(
    () => () => {
      Object.values(quickMessageCooldownTimerRef.current).forEach((timerId) => clearTimeout(timerId));
      quickMessageCooldownTimerRef.current = {};
      quickMessageCooldownUntilRef.current = {};
    },
    [],
  );

  const handleStartVideoCall = useCallback(() => {
    if (isHost) return;
    if (!receiverId) return;
    if (hostCallMeta?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'video',
        fakeVideos: hostCallMeta?.video || [],
      });
      return;
    }
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'video',
      hostCharges: hostCallMeta || undefined,
      isFollow: hostCallMeta?.isFollow,
    });
  }, [hostCallMeta, isHost, receiverId, receiverImage, receiverName, startCall, startFakeCall]);

  const handleStartAudioCall = useCallback(() => {
    if (isHost) return;
    if (!receiverId) return;
    if (hostCallMeta?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'audio',
        fakeVideos: hostCallMeta?.video || [],
      });
      return;
    }
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'audio',
      hostCharges: hostCallMeta || undefined,
      isFollow: hostCallMeta?.isFollow,
    });
  }, [hostCallMeta, isHost, receiverId, receiverImage, receiverName, startCall, startFakeCall]);

  const formatCallCharge = useCallback((value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : '—';
  }, []);

  const openCallChargeDialog = useCallback((type) => {
    setCallChargeDialog({ open: true, type });
  }, []);

  const closeCallChargeDialog = useCallback(() => {
    setCallChargeDialog({ open: false, type: null });
  }, []);

  const confirmOutgoingCall = useCallback(() => {
    const type = callChargeDialog.type;
    closeCallChargeDialog();
    if (type === 'video') {
      handleStartVideoCall();
    } else if (type === 'audio') {
      handleStartAudioCall();
    }
  }, [callChargeDialog.type, closeCallChargeDialog, handleStartAudioCall, handleStartVideoCall]);

  const isOwn = useCallback(
    (msg) => {
      const sid = normalizeParticipantId(msg.senderId?._id ?? msg.senderId ?? msg.senderUserId);
      if (sid === normalizeParticipantId(currentUserId)) return true;
      if (isHost && hostIdRef.current && sid === normalizeParticipantId(hostIdRef.current)) return true;
      return false;
    },
    [currentUserId, isHost],
  );

  const loadHistory = useCallback(
    async (pageNum = 1, append = false) => {
      const rid = receiverIdRef.current;
      if (!rid) return;
      const scrollEl = listRef.current;
      let prevScrollHeight = 0;
      let prevScrollTop = 0;
      if (append && scrollEl) {
        prevScrollHeight = scrollEl.scrollHeight;
        prevScrollTop = scrollEl.scrollTop;
      }
      if (pageNum === 1) {
        setLoading(true);
      } else {
        if (loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
      }
      try {
        const useHostHistory = isHostRef.current === true;
        const hostId = hostIdRef.current;
        const res = await fetchChatHistory(
          useHostHistory
            ? {
              isHost: true,
              hostId,
              senderId: rid,
              start: pageNum,
              limit: CHAT_HISTORY_PAGE_SIZE,
            }
            : {
              receiverId: rid,
              start: pageNum,
              limit: CHAT_HISTORY_PAGE_SIZE,
            },
        );
        const list = res.messages || [];
        const ordered = [...list].reverse();
        setMessages((prev) => (append ? [...ordered, ...prev] : ordered));

        const hasMoreFromApi = res.hasMoreProvided === true && typeof res.hasMore === 'boolean';
        let more;
        if (append && list.length === 0) {
          more = false;
        } else if (hasMoreFromApi) {
          more = res.hasMore;
        } else {
          more = list.length >= CHAT_HISTORY_PAGE_SIZE;
        }
        setHasMore(more);
        setPage(pageNum);

        if (append && scrollEl && ordered.length > 0) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const el = listRef.current;
              if (!el) return;
              const delta = el.scrollHeight - prevScrollHeight;
              el.scrollTop = prevScrollTop + delta;
            });
          });
        }

        // When opening a chat by receiverId (e.g. from profile), the backend
        // may return a new chatTopicId for this conversation. Persist that in
        // local state and ensure the sidebar chat list knows about it so the
        // conversation appears and can be reused next time.
        if (res.chatTopicId && !chatTopicIdPropRef.current) {
          setResolvedChatTopicId(res.chatTopicId);

          // Upgrade the URL to the canonical topic route so mobile layout + send UI stay consistent.
          // This matters when the backend creates a new conversation and returns a chatTopicId.
          if (rid) {
            const redirectKey = `${String(rid)}|${String(res.chatTopicId)}`;
            if (!topicRedirectedRef.current.has(redirectKey)) {
              topicRedirectedRef.current.add(redirectKey);
              const q = new URLSearchParams();
              q.set('receiverId', String(rid));
              const qReceiverName = receiverNameRef.current;
              const qReceiverImage = receiverImageRef.current;
              if (qReceiverName) q.set('receiverName', String(qReceiverName));
              if (qReceiverImage) q.set('receiverImage', String(qReceiverImage));

              router.replace(`/chat/${res.chatTopicId}?${q.toString()}`);
            }
          }

          if (addChatItemOptimisticRef.current) {
            const existingByTopic = getItemByTopicRef.current?.(res.chatTopicId);
            const existingByReceiver = getItemByReceiverIdRef.current?.(rid);
            if (!existingByTopic && !existingByReceiver) {
              const lastMessage = list[list.length - 1] || null;
              const lastMsgTime =
                lastMessage?.createdAt || lastMessage?.updatedAt || lastMessage?.lastChatMessageTime || '';
              const lastMsgTimeOk = lastMsgTime && !Number.isNaN(new Date(lastMsgTime).getTime());
              addChatItemOptimisticRef.current({
                chatTopic: res.chatTopicId,
                _id: res.chatTopicId,
                receiverId: rid,
                name: receiverNameRef.current || lastMessage?.senderName || '',
                image: receiverImageRef.current || lastMessage?.image || null,
                message: lastMessage?.message ?? '',
                messageType: lastMessage?.messageType ?? CHAT_MESSAGE_TYPE.TEXT,
                lastChatMessageTime: lastMsgTimeOk ? lastMsgTime : new Date().toISOString(),
                unreadCount: 0,
              });
            }
          }
        }
      } catch (e) {
        console.error('fetchChatHistory failed', e);
        setHasMore(false);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    },
    [],
  );

  useEffect(() => {
    if (!receiverId) {
      setMessages([]);
      setResolvedChatTopicId(null);
      topicRedirectedRef.current.clear();
      setPage(1);
      setHasMore(true);
      setLoadingMore(false);
      setLoading(false);
      loadingMoreRef.current = false;
      scrollCooldownRef.current = 0;
      lastSeenEmittedIdRef.current = null;
      initialLoadKeyRef.current = null;
      processedSocketMessageIdsRef.current.clear();
      return;
    }
    if (chatTopicIdProp) setResolvedChatTopicId(null);
    const key = `${receiverId}|${chatTopicIdProp ?? ''}`;
    if (initialLoadKeyRef.current === key) return;
    initialLoadKeyRef.current = key;
    processedSocketMessageIdsRef.current.clear();
    setPage(1);
    setHasMore(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    scrollCooldownRef.current = 0;
    loadHistory(1);
  }, [receiverId, chatTopicIdProp, loadHistory]);

  // When a chat is opened (or its history loads), clear unread immediately and emit "seen"
  // for the latest inbound message id (if we have one).
  useEffect(() => {
    const topicId = topicIdRef.current;
    if (!receiverId || !topicId || loading) return;

    // Optimistically clear badge for the active chat as soon as it's open.
    if (typeof markChatRead === 'function') markChatRead(topicId);

    // Emit seen for the last inbound message we know about.
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (!m) continue;
      if (isOwn(m)) continue;
      const mid = m._id ?? m.id;
      if (!mid) continue;
      if (lastSeenEmittedIdRef.current === mid) break;
      emitMessageSeen(mid);
      lastSeenEmittedIdRef.current = mid;
      break;
    }
  }, [receiverId, loading, messages, markChatRead, isOwn]);

  useEffect(() => {
    const prevLen = prevMessagesLengthRef.current;
    const newLen = messages.length;
    const addedOne = newLen === prevLen + 1;
    const hadNone = prevLen === 0;
    if (listEndRef.current && newLen > 0 && (hadNone || addedOne)) {
      listEndRef.current.scrollIntoView({ behavior: hadNone ? 'auto' : 'smooth', block: 'end' });
    }
    prevMessagesLengthRef.current = newLen;
  }, [messages.length]);

  useEffect(() => {
    if (!socket || !isConnected || !subscribeToEvent) return () => { };
    const handleNewMessage = (raw) => {
      try {
        let msg = typeof raw === 'string'
          ? JSON.parse(raw)
          : (raw?.data != null ? (typeof raw.data === 'string' ? JSON.parse(raw.data) : raw.data) : raw);
        if (!msg) return;
        if (typeof raw === 'object' && raw != null && raw.messageId != null && msg._id == null && msg.id == null && msg.messageId == null) {
          msg = { ...msg, messageId: raw.messageId, _id: raw.messageId };
        }
        const msgWithTime =
          msg?.createdAt || msg?.date
            ? msg
            : { ...msg, createdAt: new Date().toISOString(), date: formatDateForEmit() };

        const topic = msg.chatTopicId ?? msg.chatTopic;
        const rid = normalizeParticipantId(msg.receiverId?._id ?? msg.receiverId);
        const sid = normalizeParticipantId(msg.senderId?._id ?? msg.senderId ?? msg.senderUserId);
        const currentTopic = topicIdRef.current;
        const currentReceiver = normalizeParticipantId(receiverIdRef.current);
        const topicStr = topic != null ? String(topic) : '';
        const currentTopicStr = currentTopic != null ? String(currentTopic) : '';
        const belongsToThisChat =
          (currentTopicStr && topicStr === currentTopicStr) ||
          (currentReceiver && (sid === currentReceiver || rid === currentReceiver));
        if (!belongsToThisChat) return;

        const msgIdRaw = msg._id ?? msg.id ?? msg.messageId;
        const msgId = msgIdRaw != null && msgIdRaw !== '' ? String(msgIdRaw) : null;
        if (msgId && processedSocketMessageIdsRef.current.has(msgId)) {
          return;
        }
        if (msgId) {
          processedSocketMessageIdsRef.current.add(msgId);
          if (processedSocketMessageIdsRef.current.size > 400) {
            processedSocketMessageIdsRef.current.clear();
          }
        }

        const uidForInbound = normalizeParticipantId(currentUserIdRef.current);
        const myHostId = hostIdRef.current ? normalizeParticipantId(hostIdRef.current) : '';
        const isOutgoing = !!sid && (
          (!!uidForInbound && sid === uidForInbound) ||
          (!!myHostId && sid === myHostId)
        );
        // If we are currently viewing this chat and an inbound message arrives, mark it seen immediately.
        const isInbound = !!sid && !isOutgoing;
        if (isInbound && msgId && lastSeenEmittedIdRef.current !== msgId) {
          emitMessageSeen(msgId);
          lastSeenEmittedIdRef.current = msgId;
          if (typeof markChatRead === 'function' && currentTopicStr) markChatRead(currentTopicStr);
        }
        if (isInbound && isHostRef.current) {
          scheduleHostCoinRefresh();
        }

        setMessages((prev) => {
          const uid = normalizeParticipantId(currentUserIdRef.current);
          const sidInner = normalizeParticipantId(msgWithTime.senderId?._id ?? msgWithTime.senderId ?? msgWithTime.senderUserId);
          const incomingText = String(msgWithTime.message ?? '');
          const incomingMt = normalizeMessageType(msgWithTime.messageType);
          const incomingImageSrc =
            incomingMt === CHAT_MESSAGE_TYPE.IMAGE ? getChatMessageImageSrc(msgWithTime) : null;
          const incomingAudioSrc =
            incomingMt === CHAT_MESSAGE_TYPE.AUDIO ? getChatMessageAudioSrc(msgWithTime) : null;
          const hasSamePayload = (m, allowTypeMismatch) => {
            if (normalizeParticipantId(m.senderId?._id ?? m.senderId ?? m.senderUserId) !== uid) {
              return false;
            }
            if (!allowTypeMismatch && normalizeMessageType(m.messageType) !== incomingMt) {
              return false;
            }

            if (incomingMt === CHAT_MESSAGE_TYPE.IMAGE) {
              if (!incomingImageSrc) return false;
              return getChatMessageImageSrc(m) === incomingImageSrc;
            }
            if (incomingMt === CHAT_MESSAGE_TYPE.AUDIO) {
              if (!incomingAudioSrc) return false;
              return getChatMessageAudioSrc(m) === incomingAudioSrc;
            }
            return String(m.message ?? '') === incomingText;
          };

          if (
            msgId
            && prev.some((m) => {
              const mid = m._id ?? m.id ?? m.messageId;
              return mid != null && String(mid) === msgId;
            })
          ) {
            return prev;
          }

          const isOutgoingEcho = !!uid && sidInner === uid;

          if (isOutgoingEcho) {
            const matchesOptimistic = (looseType) =>
              prev.findIndex((m) => {
                const localId = String(m._id ?? m.id ?? '');
                if (!localId.startsWith('client-')) return false;
                return hasSamePayload(m, looseType);
              });

            let optimisticIdx = matchesOptimistic(false);
            if (optimisticIdx === -1) optimisticIdx = matchesOptimistic(true);

            if (optimisticIdx !== -1) {
              const next = [...prev];
              next[optimisticIdx] = msgWithTime;
              return next;
            }
          }

          const fuzzyDup = msgId || isOutgoingEcho
            ? false
            : prev.some(
              (m) =>
                normalizeParticipantId(m.senderId?._id ?? m.senderId ?? m.senderUserId) === sidInner &&
                m.message === msgWithTime.message &&
                Math.abs(
                  (parseTime(m.createdAt || m.date)?.getTime() ?? 0) -
                  (parseTime(msgWithTime.createdAt || msgWithTime.date)?.getTime() ?? 0),
                ) < 5000,
            );
          if (fuzzyDup) return prev;

          return [...prev, msgWithTime];
        });
      } catch (e) {
        console.warn('Chat: parse incoming message failed', e);
      }
    };

    const handleGiftMessage = (raw) => {
      try {
        let msg = typeof raw === 'string'
          ? JSON.parse(raw)
          : (raw?.data != null ? (typeof raw.data === 'string' ? JSON.parse(raw.data) : raw.data) : raw);
        if (!msg) return;

        // The server wraps the payload as { data: "<json>", messageId: "..." }.
        // Merge the outer messageId into msg so dedup and ID tracking work correctly.
        if (typeof raw === 'object' && raw != null && raw.messageId != null && msg._id == null && msg.id == null && msg.messageId == null) {
          msg = { ...msg, messageId: raw.messageId, _id: raw.messageId };
        }
        const msgWithTime =
          msg?.createdAt || msg?.date
            ? msg
            : { ...msg, createdAt: new Date().toISOString(), date: formatDateForEmit() };

        const topic = msgWithTime.chatTopicId ?? msgWithTime.chatTopic;
        const rid = normalizeParticipantId(msgWithTime.receiverId?._id ?? msgWithTime.receiverId);
        const sid = normalizeParticipantId(msgWithTime.senderId?._id ?? msgWithTime.senderId ?? msgWithTime.senderUserId);
        const currentTopic = topicIdRef.current;
        const currentReceiver = normalizeParticipantId(receiverIdRef.current);
        const topicStr = topic != null ? String(topic) : '';
        const currentTopicStr = currentTopic != null ? String(currentTopic) : '';
        const belongsToThisChat =
          (currentTopicStr && topicStr === currentTopicStr) ||
          (currentReceiver && (sid === currentReceiver || rid === currentReceiver));
        if (!belongsToThisChat) return;

        const msgIdRaw = msgWithTime._id ?? msgWithTime.id ?? msgWithTime.messageId;
        const msgId = msgIdRaw != null && msgIdRaw !== '' ? String(msgIdRaw) : null;
        if (msgId && processedSocketMessageIdsRef.current.has(msgId)) return;
        if (msgId) {
          processedSocketMessageIdsRef.current.add(msgId);
          if (processedSocketMessageIdsRef.current.size > 400) processedSocketMessageIdsRef.current.clear();
        }

        const uidForInbound = normalizeParticipantId(currentUserIdRef.current);
        const myHostId = hostIdRef.current ? normalizeParticipantId(hostIdRef.current) : '';
        // A message is outgoing if it was sent by the current user (or their host account).
        const isOutgoing = !!sid && (
          (!!uidForInbound && sid === uidForInbound) ||
          (!!myHostId && sid === myHostId)
        );
        const isInbound = !!sid && !isOutgoing;
        if (isInbound && isHostRef.current) {
          scheduleHostCoinRefresh();
        }

        setMessages((prev) => {
          if (msgId && prev.some((m) => {
            const mid = m._id ?? m.id ?? m.messageId;
            return mid != null && String(mid) === msgId;
          })) return prev;

          // Replace matching optimistic gift (client-gift-*) if this is an outgoing echo.
          if (isOutgoing) {
            const optimisticIdx = prev.findIndex((m) => {
              const localId = String(m._id ?? m.id ?? '');
              if (!localId.startsWith('client-gift-')) return false;
              const mSid = normalizeParticipantId(m.senderId?._id ?? m.senderId ?? m.senderUserId);
              return mSid === uidForInbound || (!!myHostId && mSid === myHostId);
            });
            if (optimisticIdx !== -1) {
              const optimistic = prev[optimisticIdx];
              const next = [...prev];
              // Preserve image paths from the optimistic message if the echo omits them.
              next[optimisticIdx] = {
                ...msg,
                ...msgWithTime,
                messageType: CHAT_MESSAGE_TYPE.GIFT,
                giftImage:
                  msgWithTime.giftImage ||
                  (msgWithTime.giftsvgaImage && /\.svga(?:\?|#|$)/i.test(String(msgWithTime.giftsvgaImage)) ? msgWithTime.giftsvgaImage : '') ||
                  optimistic.giftImage ||
                  (optimistic.giftsvgaImage && /\.svga(?:\?|#|$)/i.test(String(optimistic.giftsvgaImage)) ? optimistic.giftsvgaImage : '') ||
                  '',
                giftsvgaImage: msgWithTime.giftsvgaImage || optimistic.giftsvgaImage || '',
              };
              return next;
            }

            const outgoingGiftMessage = msgWithTime.message || (msgWithTime.userName ? `🎁 ${msgWithTime.userName} sent a gift` : '🎁 Gift sent');
            return [
              ...prev,
              {
                ...msgWithTime,
                messageType: CHAT_MESSAGE_TYPE.GIFT,
                message: outgoingGiftMessage,
                giftImage:
                  msgWithTime.giftImage ||
                  (msgWithTime.giftsvgaImage && /\.svga(?:\?|#|$)/i.test(String(msgWithTime.giftsvgaImage)) ? msgWithTime.giftsvgaImage : '') ||
                  '',
                giftsvgaImage: msgWithTime.giftsvgaImage || '',
              },
            ];
          }

          if (isInbound) {
            const giftMessage = msgWithTime.message || (msgWithTime.userName ? `🎁 ${msgWithTime.userName} sent a gift` : '🎁 Gift sent');
            return [...prev, { ...msgWithTime, messageType: CHAT_MESSAGE_TYPE.GIFT, message: giftMessage }];
          }
          return prev;
        });
      } catch (e) {
        console.warn('Chat: parse incoming gift failed', e);
      }
    };

    const handleInsufficientCoins = (raw) => {
      let parsed = raw;
      if (typeof raw === 'string') {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = raw;
        }
      } else if (raw && typeof raw.data === 'string') {
        try {
          parsed = JSON.parse(raw.data);
        } catch {
          parsed = raw.data;
        }
      } else if (raw && typeof raw.data === 'object') {
        parsed = raw.data;
      }
      const message = typeof parsed === 'object' && parsed?.message
        ? String(parsed.message)
        : 'Insufficient coins. Please recharge from wallet to continue.';
      setInsufficientCoinsToast({ open: true, message });
    };

    const unsub = subscribeToEvent(chatMessageSentEvent, handleNewMessage);
    const unsubGift = subscribeToEvent(ChatSocketEvents.chatGiftSent, handleGiftMessage);
    const unsubInsufficientCoins = subscribeToEvent(ChatSocketEvents.insufficientCoins, handleInsufficientCoins);
    return () => {
      if (typeof unsub === 'function') unsub();
      if (typeof unsubGift === 'function') unsubGift();
      if (typeof unsubInsufficientCoins === 'function') unsubInsufficientCoins();
    };
  }, [socket, isConnected, subscribeToEvent, chatMessageSentEvent, markChatRead, scheduleHostCoinRefresh]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el || !hasMoreRef.current || loadingMoreRef.current) return;
    const now = Date.now();
    if (now - scrollCooldownRef.current < 400) return;
    if (el.scrollTop <= 100) {
      scrollCooldownRef.current = now;
      loadHistory((pageRef.current || 1) + 1, true);
    }
  }, [loadHistory]);

  const sendText = useCallback(() => {
    const text = inputText.trim();
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    if (!text || !topicId || !receiverId || !currentUserId) return;
    const senderRole = isHost ? 'host' : 'user';
    const receiverRole = isHost ? 'user' : 'host';
    const effectiveSenderId = isHost ? (profileUser?.hostId ?? user?.hostId ?? currentUserId) : currentUserId;
    const userName = user?.name || user?.username || user?.displayName || 'Guest';
    const userImage = user?.profileImage || user?.image || user?.photoURL || '';
    setSending(true);
    setInputText('');
    emitChatMessage({
      chatTopicId: topicId,
      senderId: effectiveSenderId,
      receiverId,
      message: text,
      messageType: CHAT_MESSAGE_TYPE.TEXT,
      senderRole,
      receiverRole,
      userName,
      userImage,
      date: formatDateForEmit(),
    });
    refreshCoinProfile();
    setSending(false);
  }, [inputText, chatTopicIdProp, resolvedChatTopicId, receiverId, currentUserId, isHost, profileUser?.hostId, user, refreshCoinProfile]);

  const sendTextValue = useCallback((textValue) => {
    const text = String(textValue ?? '').trim();
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    const cooldownUntil = quickMessageCooldownUntilRef.current[text] ?? 0;
    if (cooldownUntil > Date.now()) return;
    if (!text || !topicId || !receiverId || !currentUserId) return;
    const senderRole = isHost ? 'host' : 'user';
    const receiverRole = isHost ? 'user' : 'host';
    const effectiveSenderId = isHost ? (profileUser?.hostId ?? user?.hostId ?? currentUserId) : currentUserId;
    const userName = user?.name || user?.username || user?.displayName || 'Guest';
    const userImage = user?.profileImage || user?.image || user?.photoURL || '';
    const nextCooldownUntil = Date.now() + 2000;
    quickMessageCooldownUntilRef.current[text] = nextCooldownUntil;
    setQuickMessageCooldowns((prev) => ({ ...prev, [text]: true }));
    if (quickMessageCooldownTimerRef.current[text]) {
      clearTimeout(quickMessageCooldownTimerRef.current[text]);
    }
    quickMessageCooldownTimerRef.current[text] = setTimeout(() => {
      setQuickMessageCooldowns((prev) => {
        const existing = quickMessageCooldownUntilRef.current[text] ?? 0;
        if (existing > Date.now()) return prev;
        const next = { ...prev };
        delete next[text];
        return next;
      });
      delete quickMessageCooldownUntilRef.current[text];
      delete quickMessageCooldownTimerRef.current[text];
    }, 2100);
    setSending(true);
    setInputText('');
    emitChatMessage({
      chatTopicId: topicId,
      senderId: effectiveSenderId,
      receiverId,
      message: text,
      messageType: CHAT_MESSAGE_TYPE.TEXT,
      senderRole,
      receiverRole,
      userName,
      userImage,
      date: formatDateForEmit(),
    });
    refreshCoinProfile();
    setSending(false);
  }, [chatTopicIdProp, resolvedChatTopicId, receiverId, currentUserId, isHost, profileUser?.hostId, user, refreshCoinProfile]);

  const handleSendGift = useCallback((payload) => {
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    if (!topicId || !receiverId || !currentUserId) return;

    const gift = payload?.gift ?? payload;
    const giftCount = Number(payload?.giftCount ?? 1) || 1;
    if (!gift?._id) return;

    const giftImagePath = gift.image || gift.giftImage || gift.giftUrl || '';
    const svgaThumbPath = gift.svgaImage || gift.svgaThumbUrl || '';
    const isSvga = gift.type === 3 || (giftImagePath && /\.svga(?:\?|#|$)/i.test(String(giftImagePath)));
    const canonicalGiftImage = giftImagePath || '';

    const userName = user?.name || user?.username || user?.displayName || 'Guest';
    const userImage = user?.profileImage || user?.image || user?.photoURL || '';

    const senderRole = isHost ? 'host' : 'user';
    const receiverRole = isHost ? 'user' : 'host';
    // When logged in as host, the backend expects the host-profile ID as senderId.
    const effectiveSenderId = isHost ? (profileUser?.hostId ?? user?.hostId ?? currentUserId) : currentUserId;
    const svgaImagePath = isSvga ? (svgaThumbPath || '') : '';

    emitChatGiftSent({
      chatTopicId: topicId,
      senderId: effectiveSenderId,
      receiverId,
      senderRole,
      receiverRole,
      giftId: gift._id,
      giftCount,
      giftImage: canonicalGiftImage,
      giftType: gift.type ?? 0,
      giftsvgaImage: svgaImagePath,
      userName,
      userImage,
      isOnline: !!isConnected,
    });
    refreshCoinProfile();
    setGiftDrawerOpen(false);
  }, [chatTopicIdProp, resolvedChatTopicId, receiverId, currentUserId, user, isConnected, isHost, profileUser?.hostId, refreshCoinProfile]);

  const sendImage = useCallback(async () => {
    const topicId = chatTopicIdProp ?? resolvedChatTopicId;
    if (!imageFile || !topicId || !receiverId || !currentUserId) return;
    const senderRole = isHost ? 'host' : 'user';
    const receiverRole = isHost ? 'user' : 'host';
    const effectiveSenderId = isHost ? (profileUser?.hostId ?? user?.hostId ?? currentUserId) : currentUserId;
    const userName = user?.name || user?.username || user?.displayName || 'Guest';
    const userImage = user?.profileImage || user?.image || user?.photoURL || '';
    setSending(true);
    try {
      const { url } = await pushChatMessageImage({
        chatTopicId: topicId,
        receiverId,
        image: imageFile,
        isHost,
        senderId: effectiveSenderId,
      });
      emitChatMessage({
        chatTopicId: topicId,
        senderId: effectiveSenderId,
        receiverId,
        message: url,
        messageType: CHAT_MESSAGE_TYPE.IMAGE,
        senderRole,
        receiverRole,
        userName,
        userImage,
        date: formatDateForEmit(),
      });
      refreshCoinProfile();
      setImagePreview(null);
      setImageFile(null);
      setImageDialogOpen(false);
    } catch (e) {
      const apiMessage =
        e && typeof e === 'object' && e?.response?.data?.message != null
          ? String(e.response.data.message)
          : null;
      const errorMessage =
        apiMessage ||
        (e && typeof e === 'object' && e.message != null
          ? String(e.message)
          : 'Failed to send image.');
      setImageSendErrorToast({ open: true, message: errorMessage });
      console.error('sendImage failed', e);
    } finally {
      setSending(false);
    }
  }, [imageFile, chatTopicIdProp, resolvedChatTopicId, receiverId, currentUserId, isHost, profileUser?.hostId, user, refreshCoinProfile]);

  const onImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
      setImageDialogOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const removeImagePreview = () => {
    setImagePreview(null);
    setImageFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };
  const openChatImagePreview = useCallback((src) => {
    if (!src) return;
    setChatSvgaPreviewUrl(null);
    setChatImagePreviewSrc(src);
  }, []);
  const openChatSvgaPreview = useCallback((url) => {
    if (!url) return;
    setChatImagePreviewSrc(null);
    setChatSvgaPreviewUrl(url);
  }, []);
  const closeChatImagePreview = useCallback(() => {
    setChatImagePreviewSrc(null);
    setChatSvgaPreviewUrl(null);
  }, []);

  const chatSvgaPreviewSize = useMemo(() => {
    if (!chatSvgaPreviewUrl) return 520;
    if (typeof window === 'undefined') return 520;
    return Math.min(560, Math.floor(Math.min(window.innerWidth, window.innerHeight) * 0.82));
  }, [chatSvgaPreviewUrl]);

  const insertEmoji = useCallback((nativeEmoji) => {
    const input = messageInputRef.current;
    if (!input) {
      setInputText((prev) => `${prev}${nativeEmoji}`);
      return;
    }
    const start = input.selectionStart ?? inputText.length;
    const end = input.selectionEnd ?? inputText.length;
    setInputText((prev) => `${prev.slice(0, start)}${nativeEmoji}${prev.slice(end)}`);
    // Restore caret after React updates state.
    requestAnimationFrame(() => {
      try {
        input.focus();
        const pos = start + nativeEmoji.length;
        input.setSelectionRange(pos, pos);
      } catch {
        // ignore
      }
    });
  }, [inputText.length]);

  const handleChatBlock = useCallback(async () => {
    setBlockFromChatError(null);
    if (!receiverId) return;
    setBlockFromChatLoading(true);
    try {
      if (isHost) {
        const myHostId = profileUser?.hostId ?? user?.hostId;
        if (!myHostId) {
          setBlockFromChatError('Could not resolve host account. Try again after your profile loads.');
          return;
        }
        await dispatch(blockUserFromChat({ hostId: myHostId, userId: receiverId })).unwrap();
      } else {
        await dispatch(blockHostFromChat({ hostId: receiverId })).unwrap();
      }
      if (typeof refresh === 'function') refresh();
      setBlockConfirmOpen(false);
      setChatOptionsOpen(false);
      router.replace('/chat');
    } catch (e) {
      const payload = e && typeof e === 'object' && 'payload' in e ? e.payload : null;
      const msg =
        typeof e === 'string'
          ? e
          : typeof payload === 'string'
            ? payload
            : e && typeof e === 'object' && e.message != null
              ? String(e.message)
              : 'Failed to block.';
      setBlockFromChatError(msg);
    } finally {
      setBlockFromChatLoading(false);
    }
  }, [receiverId, isHost, profileUser?.hostId, user?.hostId, dispatch, refresh, router]);

  const handleOpenReport = useCallback(() => {
    setChatOptionsOpen(false);
    setSelectedReportReason(null);
    setReportSubmitDone(false);
    dispatch(resetReportState());
    dispatch(fetchReportReasons());
    setReportDrawerOpen(true);
  }, [dispatch]);

  const handleSubmitReport = useCallback(async () => {
    if (!selectedReportReason || !currentUserId || !receiverId) return;
    try {
      await dispatch(submitReport({
        reporterId: currentUserId,
        reporterRole: isHost ? 'host' : 'user',
        targetId: receiverId,
        targetRole: isHost ? 'user' : 'host',
        reason: selectedReportReason.title,
      })).unwrap();
      setReportSubmitDone(true);
      setTimeout(() => {
        setReportDrawerOpen(false);
        setReportSubmitDone(false);
        dispatch(resetReportState());
      }, 1500);
    } catch {
      // error shown via reportState.submitError
    }
  }, [selectedReportReason, currentUserId, receiverId, isHost, dispatch]);

  const chatRateHeaderLabel = useMemo(() => {
    if (isHost || !hostCallMeta) return null;
    const rate = hostCallMeta.chatRate;
    if (rate == null || rate === '') return null;
    const n = Number(rate);
    if (!Number.isFinite(n)) return null;
    return `${n} ${t('coins')}/${t('message')}`;
  }, [hostCallMeta, isHost, t]);

  const pendingCallChargeLabel = useMemo(() => {
    if (!callChargeDialog.type || !hostCallMeta) return '';
    if (callChargeDialog.type === 'video') {
      return `${formatCallCharge(hostCallMeta.videoCallCharge)} ${t('coins')}/${t('min')}`;
    }
    return `${formatCallCharge(hostCallMeta.audioCallCharge)} ${t('coins')}/${t('min')}`;
  }, [callChargeDialog.type, hostCallMeta, formatCallCharge, t]);

  const pendingCallTitle =
    callChargeDialog.type === 'video' ? t('video_call') : t('audio_call');

  if (!receiverId) {
    return (
      <div className="relative flex-1 overflow-hidden bg-gradient-to-b from-[#210847] via-[#180634] to-[#120228]">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-[14%] top-[18%] h-14 w-14 rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm animate-pulse" />
          <div className="absolute right-[16%] top-[24%] h-11 w-11 rounded-full border border-violet-300/20 bg-violet-300/10 animate-[pulse_4s_ease-in-out_infinite]" />
          <div className="absolute left-[20%] bottom-[22%] h-12 w-12 rounded-full border border-fuchsia-300/20 bg-fuchsia-300/10 animate-[pulse_5s_ease-in-out_infinite]" />
          <div className="absolute right-[12%] bottom-[26%] h-16 w-16 rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-sm animate-pulse" />
          <div className="absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/20 blur-3xl" />
        </div>

        <div className="relative z-10 flex h-full items-center justify-center px-6">
          <div className="mx-auto flex max-w-[560px] flex-col items-center text-center">
            <div className="relative mb-8 flex h-32 w-32 items-center justify-center rounded-[2rem] border border-white/15 bg-gradient-to-b from-violet-500/40 to-fuchsia-500/35 shadow-[0_20px_60px_rgba(138,43,226,0.45)]">
              <div className="absolute inset-[1px] rounded-[1.9rem] bg-black/10 backdrop-blur-xl" />
              <MessageCircle className="relative z-10 h-14 w-14 text-white" />
              <span className="absolute -right-1 -top-1 rounded-full border border-amber-200/60 bg-amber-300/25 p-1.5 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.5)] animate-bounce">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
            </div>

            <h2 className="text-4xl font-semibold tracking-tight text-white/95 md:text-5xl">
              Your messages
            </h2>
            <p className="mt-4 max-w-[440px] text-base text-white/70 md:text-lg leading-relaxed">
              Pick a conversation from the list to jump back in, or discover new people to start chatting with.
            </p>

            <div className="mt-12 flex w-full items-center gap-4 text-white/40">
              <span className="h-px flex-1 bg-white/12" />
              <span className="text-sm tracking-wide">End-to-end private</span>
              <span className="h-px flex-1 bg-white/12" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const quickMessages = ['Hello', 'How are you?', "What’s up?", 'Good morning'];
  const resolvedReceiverName = resolveDisplayNameWithFallback(receiverName);
  const headerReceiverName = isUnknownDisplayName(resolvedReceiverName) ? t('unknown') : resolvedReceiverName;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <FeedbackSnackbar
        open={insufficientCoinsToast.open}
        type="error"
        message={insufficientCoinsToast.message}
        actionLabel="Recharge"
        onAction={openWalletFromToast}
        onClose={closeInsufficientCoinsToast}
      />
      <FeedbackSnackbar
        open={imageSendErrorToast.open}
        type="error"
        message={imageSendErrorToast.message}
        onClose={closeImageSendErrorToast}
      />
      <header className="glass border-b border-card-border p-3 md:p-4 flex items-center justify-between flex-shrink-0 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/chat"
            className="lg:hidden glass-2 p-2 rounded-xl hover:bg-white/10 transition-colors flex-shrink-0"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          {isHost ? (
            <div className="flex items-center gap-3 min-w-0">
              <ImageWithFallback
                src={buildImageUrl(receiverImage)}
                alt=""
                width={40}
                height={40}
                className="rounded-full object-cover w-10 h-10"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">{headerReceiverName}</p>
                {chatRateHeaderLabel ? (
                  <p className="text-xs text-accent-gold truncate">{chatRateHeaderLabel}</p>
                ) : null}
              </div>
            </div>
          ) : (
            <Link
              href={`/profile/${receiverId}`}
              className="flex items-center gap-3 min-w-0"
            >
              <img
                src={buildImageUrl(receiverImage)}
                alt=""
                width={40}
                height={40}
                className="rounded-full object-cover w-10 h-10"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">{headerReceiverName}</p>
                {chatRateHeaderLabel ? (
                  <p className="text-xs text-accent-gold truncate">{chatRateHeaderLabel}</p>
                ) : null}
              </div>
            </Link>
          )}
        </div>


        <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
          {!isHost && (
            <>
              <button
                type="button"
                onClick={() => openCallChargeDialog('video')}
                className="glass-2 p-2 md:p-2.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={t('video_call')}
              >
                <Video className="w-4 h-4 md:w-5 md:h-5" />
              </button>

              <button
                type="button"
                onClick={() => openCallChargeDialog('audio')}
                className="glass-2 p-2 md:p-2.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={t('audio_call')}
              >
                <Phone className="w-4 h-4 md:w-5 md:h-5" />
              </button>
            </>
          )}

          <Popover.Root open={chatOptionsOpen} onOpenChange={setChatOptionsOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                className="glass-2 p-2 md:p-2.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={t('chat_options')}
              >
                <MoreVertical className="w-4 h-4 md:w-5 md:h-5" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                side="bottom"
                sideOffset={8}
                collisionPadding={12}
                className="z-[300] min-w-[180px] rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl overflow-hidden p-1.5"
              >
                <button
                  type="button"
                  onClick={() => { setChatOptionsOpen(false); setBlockFromChatError(null); setBlockConfirmOpen(true); }}
                  disabled={blockFromChatLoading}
                  className="flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Ban className="w-4 h-4 text-white/70 shrink-0" aria-hidden />
                  <span>{t('block')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenReport}
                  className="flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Flag className="w-4 h-4 text-white/70 shrink-0" aria-hidden />
                  <span>{t('report')}</span>
                </button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>


      </header>

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 md:p-6 space-y-4"
      >
        {loadingMore && <ChatOlderMessagesSkeleton />}
        {loading && messages.length === 0 ? (
          <ChatAreaHistorySkeleton />
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-slate-500 text-sm">
            No messages yet. Say hi!
          </div>
        ) : (
          <ul className=" space-y-2">
            {messages.map((msg, index) => {
              const own = isOwn(msg);
              const isImage = msg.messageType === CHAT_MESSAGE_TYPE.IMAGE || msg.messageType === 2;
              const isAudio = msg.messageType === CHAT_MESSAGE_TYPE.AUDIO || msg.messageType === 3;
              const isGift = msg.messageType === CHAT_MESSAGE_TYPE.GIFT || msg.messageType === 4;
              const imageHref = isImage ? getChatMessageImageSrc(msg) : null;
              const audioSrc = isAudio ? getChatMessageAudioSrc(msg) : null;
              const messageKey = String(
                msg._id ||
                msg.id ||
                msg.messageId ||
                `${msg.createdAt || msg.date || ''}-${msg.messageType || ''}-${normalizeParticipantId(msg.senderId?._id ?? msg.senderId ?? msg.senderUserId)}-${imageHref || audioSrc || msg.message || ''}-${index}`,
              );
              const imageBody = isImage ? (
                <ChatMessageImage
                  key={imageHref ?? `pending-${msg._id ?? msg.id ?? ''}-${msg.message ?? ''}`}
                  msg={msg}
                />
              ) : null;
              const audioBody = isAudio ? (
                <ChatMessageAudio
                  key={audioSrc ?? `pending-audio-${msg._id ?? msg.id ?? ''}-${msg.message ?? ''}`}
                  msg={msg}
                />
              ) : null;

              if (isGift) {
                const svgaPath = msg.giftImage || '';
                const isSvga =
                  msg.giftType === 3 ||
                  (svgaPath.length > 0 && /\.svga(?:\?|#|$)/i.test(svgaPath));
                const svgaSrc = isSvga && svgaPath ? buildImageUrl(svgaPath) : null;
                const staticImagePath = msg.giftImage || msg.giftUrl || '';
                const staticSrc = !isSvga && staticImagePath ? buildImageUrl(staticImagePath) : null;
                const giftSenderText = msg.userName ? `${msg.userName} sent a gift` : 'sent a gift';
                const giftTitle = msg.giftName || msg.name || msg.giftTitle || 'Gift';
                const giftSubtitle = msg.giftDescription || msg.description || '';
                const rawGiftPrice = msg.giftCoin ?? msg.giftPrice ?? msg.price ?? msg.coin ?? null;
                const giftPrice = rawGiftPrice != null && rawGiftPrice !== ''
                  ? Number(rawGiftPrice)
                  : null;
                return (
                  <li
                    key={messageKey}
                    className={`flex ${own ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex flex-col gap-1 w-full ${own ? 'items-end' : 'items-start'}`}>
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] text-white/80">
                        <Gift className="h-3.5 w-3.5 text-fuchsia-200" />
                        <span className="font-medium">{giftSenderText}</span>
                      </div>
                      <div className={`relative w-[220px] md:w-[240px] rounded-[28px] border border-fuchsia-400/55 bg-[#1f0f48]/85 p-3.5 md:p-4 shadow-[0_0_24px_rgba(192,38,211,0.35)] ${own ? 'rounded-br-[8px]' : 'rounded-bl-[8px]'}`}>
                        {msg.giftCount > 1 && (
                          <span className="absolute right-3 top-3 rounded-full bg-pink-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow-[0_8px_18px_rgba(236,72,153,0.45)]">
                            x{msg.giftCount}
                          </span>
                        )}
                          {(svgaSrc || staticSrc) && (
                            <div className="mx-auto flex h-28 w-28 items-center justify-center">
                              {svgaSrc ? (
                                <button
                                  type="button"
                                  onClick={() => openChatSvgaPreview(svgaSrc)}
                                  className="flex h-28 w-28 items-center justify-center rounded-2xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/80"
                                  aria-label="Open gift animation preview"
                                >
                                  <SvgaPlayer url={svgaSrc} width={112} height={112} onError={() => { }} />
                                </button>
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={staticSrc}
                                  alt="gift"
                                  className="h-28 w-28 object-contain"
                                />
                              )}
                            </div>
                          )}
                      </div>
                      <p className={`text-xs text-white/50 px-1 ${own ? 'text-right' : 'text-left'}`}>
                        {formatTime(msg.createdAt || msg.date)}
                      </p>
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={messageKey}
                  className={`flex ${own ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex flex-col gap-1 w-full ${own ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`glass text-white rounded-2xl ${isImage
                          ? 'p-0 overflow-hidden border border-white/10'
                          : 'w-fit max-w-[75%]'
                        } ${isAudio ? 'px-3 md:px-4 py-2.5 md:py-3' : !isImage ? 'px-3 md:px-4 py-2.5 md:py-3' : ''
                        } ${!isImage ? (own ? 'gradient-purple rounded-br-[3px]' : 'border border-card-border rounded-bl-[3px]') : ''}`}
                    >
                      {isImage ? (
                        imageHref ? (
                          <button
                            type="button"
                            onClick={() => openChatImagePreview(imageHref)}
                            className="block"
                            aria-label="Open image preview"
                          >
                            {imageBody}
                          </button>
                        ) : (
                          imageBody
                        )
                      ) : isAudio ? (
                        audioSrc ? (
                          <a
                            href={audioSrc}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block"
                          >
                            {audioBody}
                          </a>
                        ) : (
                          audioBody
                        )
                      ) : (
                        <p className="text-md whitespace-pre-wrap break-words font-medium">{msg.message}</p>
                      )}
                    </div>
                    <p className={`text-xs text-white/50 px-1 ${own ? 'text-right' : 'text-left'}`}>
                      {formatTime(msg.createdAt || msg.date)}
                    </p>
                  </div>
                </li>
              );
            })}
            <li ref={listEndRef} aria-hidden="true" className="h-0 overflow-hidden" />
          </ul>
        )}
      </div>

      <div className="glass border-t border-card-border p-3 md:p-4 flex-shrink-0 focus-within:pb-3 pb-3">
        {/* Quick messages */}
        {!imagePreview && !imageDialogOpen && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-2 scrollbar-hide">
            {quickMessages.map((m) => {
                const onCooldown = Boolean(quickMessageCooldowns[m]);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => sendTextValue(m)}
                    disabled={sending || onCooldown || !(chatTopicIdProp ?? resolvedChatTopicId)}
                    className="shrink-0 glass-2 px-3 py-1.5 rounded-full text-xs text-white/90 hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {m}
                  </button>
                );
              })}
          </div>
        )}

        <div className="flex gap-2 items-end">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onImageSelect}
            aria-label="Attach image"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="glass-2 p-2.5 rounded-2xl hover:bg-white/10 transition-colors flex-shrink-0 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Attach image"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          {!isHost && (
            <button
              type="button"
              onClick={() => setGiftDrawerOpen(true)}
              className="glass-2 p-2.5 rounded-2xl hover:bg-white/10 transition-colors flex-shrink-0 text-orange-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Send gift"
            >
              <Gift className="w-5 h-5" />
            </button>
          )}

          <div className="relative flex-1">
            <input
              ref={messageInputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (imagePreview || imageDialogOpen) return;
                  sendText();
                }
              }}
              disabled={!!imagePreview || imageDialogOpen}
              placeholder={imagePreview || imageDialogOpen ? t('image_selected') : t('type_a_message')}
              className="w-full glass-2 rounded-2xl px-4 py-3 pr-11 text-sm text-white placeholder:text-foreground-muted focus:outline-none focus:ring-none focus:ring-offset-0 focus-within:ring-none focus-within:ring-offset-0 focus-within:border-none focus-within:shadow-none disabled:opacity-60 disabled:cursor-not-allowed"
            />
            <Popover.Root open={emojiOpen} onOpenChange={setEmojiOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Emoji picker"
                  disabled={!!imagePreview || imageDialogOpen}
                >
                  <Smile className="w-5 h-5" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  side="top"
                  sideOffset={10}
                  collisionPadding={12}
                  className="z-[300] rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl overflow-hidden"
                >
                  <EmojiPicker
                    theme={Theme.DARK}
                    previewConfig={{ showPreview: false }}
                    onEmojiClick={(emojiData) => {
                      const native = emojiData?.emoji || '';
                      if (!native) return;
                      insertEmoji(native);
                    }}
                  />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>

          <button
            type="button"
            onClick={sendText}
            disabled={sending || !inputText.trim() || !!imagePreview || imageDialogOpen || !(chatTopicIdProp ?? resolvedChatTopicId)}
            className="shrink-0 px-4 py-2.5 rounded-2xl gradient-purple text-white text-sm font-medium hover:shadow-lg hover:shadow-purple-primary-from/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>

      </div>

      <Dialog.Root
        open={imageDialogOpen}
        onOpenChange={(open) => {
          setImageDialogOpen(open);
          if (!open) removeImagePreview();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[410] w-[min(92vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl p-4 md:p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="text-base font-semibold">{t('send_image')}</Dialog.Title>
                <Dialog.Description className="text-xs text-white/60 mt-1">
                  {t('confirm_before_sending_this_image')}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="text-sm text-white/60 hover:text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Close"
                >
                  {t('close')}
                </button>
              </Dialog.Close>
            </div>

            <div className="mt-4 rounded-2xl overflow-hidden border border-white/10 bg-black/20">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreview}
                  alt=""
                  className="w-full max-h-[60vh] object-contain bg-black/30"
                />
              ) : (
                <div className="p-8 text-center text-white/60 text-sm">{t('no_image_selected')}</div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setImageDialogOpen(false);
                  removeImagePreview();
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-sm cursor-pointer"
                disabled={sending}
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={sendImage}
                disabled={sending || !imageFile}
                className="px-4 py-2 rounded-xl gradient-purple text-white text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {sending ? t('sending') : t('send')}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={Boolean(chatImagePreviewSrc || chatSvgaPreviewUrl)} onOpenChange={(open) => { if (!open) closeChatImagePreview(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[420] bg-black/80 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[430] w-[min(96vw,1100px)] -translate-x-1/2 -translate-y-1/2 p-2 focus:outline-none">
            <div className="relative w-full flex items-center justify-center rounded-2xl bg-black/35 p-1.5 md:p-2 min-h-[min(70vh,520px)]">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="absolute right-2 top-2 z-[440] h-10 w-10 rounded-full bg-black/55 text-white hover:bg-black/75 transition-colors cursor-pointer flex items-center justify-center"
                  aria-label={t('close')}
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
              {chatSvgaPreviewUrl ? (
                <ChatSvgaPreviewPlayer
                  key={chatSvgaPreviewUrl}
                  url={chatSvgaPreviewUrl}
                  width={chatSvgaPreviewSize}
                  height={chatSvgaPreviewSize}
                  playbackKey={`chat-svga-preview:${chatSvgaPreviewUrl}`}
                />
              ) : chatImagePreviewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={chatImagePreviewSrc}
                  alt=""
                  className="w-full max-h-[calc(100vh-4rem)] object-contain rounded-2xl transition-all duration-300 ease-out"
                />
              ) : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={callChargeDialog.open}
        onOpenChange={(open) => {
          if (!open) closeCallChargeDialog();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[410] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl p-4 md:p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="text-base font-semibold">{pendingCallTitle}</Dialog.Title>
                <Dialog.Description className="text-xs text-white/60 mt-1">
                  {t('call')}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="text-sm text-white/60 hover:text-white cursor-pointer"
                  aria-label={t('close')}
                >
                  {t('close')}
                </button>
              </Dialog.Close>
            </div>
            <p className="mt-4 text-sm text-white/80">
              <span className="text-accent-gold font-semibold">{pendingCallChargeLabel}</span>
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeCallChargeDialog}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-sm cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={confirmOutgoingCall}
                className="px-4 py-2 rounded-xl gradient-purple text-white text-sm font-semibold cursor-pointer"
              >
                {t('call')}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <LiveGiftDrawer
        open={giftDrawerOpen}
        onClose={() => setGiftDrawerOpen(false)}
        onSendGift={handleSendGift}
      />

      <BlockConfirmDialog
        open={blockConfirmOpen}
        onClose={() => { setBlockConfirmOpen(false); setBlockFromChatError(null); }}
        onConfirm={handleChatBlock}
        loading={blockFromChatLoading}
        error={blockFromChatError}
        receiverName={receiverName}
      />

      <ReportDrawer
        open={reportDrawerOpen}
        onClose={() => setReportDrawerOpen(false)}
        receiverName={receiverName}
        reasons={reportState.reasons}
        reasonsLoading={reportState.reasonsLoading}
        reasonsError={reportState.reasonsError}
        selectedReason={selectedReportReason}
        onSelectReason={setSelectedReportReason}
        submitting={reportState.submitting}
        submitError={reportState.submitError}
        submitDone={reportSubmitDone}
        onSubmit={handleSubmitReport}
      />
    </div>
  );
}
