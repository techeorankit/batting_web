"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, Eye, Gift, Send, Users, VideoOff, MicOff } from "lucide-react";
import { initAgoraClient } from "@/lib/agoraService";
import { getSocketInstance } from "@/lib/socketService";
import LiveGiftDrawer from "./LiveGiftDrawer";
import LiveGiftReceivedOverlay from "./host-live/LiveGiftReceivedOverlay";
import { buildImageUrl } from "@/lib/api";
import {
  getGiftOverlayDurationMs,
  resolveReceivedLiveGiftUrl,
} from "@/lib/liveGiftDisplay";
import { fetchGiftCategories, fetchGiftsByCategory } from "@/store/slices/giftSlice";
import { fetchHostInfo } from "@/store/slices/hostProfileSlice";
import { SocketEvents, SocketParams } from "@/lib/socketLiveConstants";
import { useT } from "@/lib/translate";
import FeedbackSnackbar from "@/components/FeedbackSnackbar";
import { fetchUserProfile } from "@/store/slices/userProfileSlice";
import useLiveGiftOverlayQueue from "@/hooks/useLiveGiftOverlayQueue";
import useStreamGiftAudioWarmup from "@/hooks/useStreamGiftAudioWarmup";
import useStreamGiftAudioSuppression from "@/hooks/useStreamGiftAudioSuppression";
import StreamChatAnnouncement from "@/components/StreamChatAnnouncement";
import Link from "next/link";

/**
 * Live view client:
 * - Agora viewer video
 * - Socket joins + comments + gifts (send + listen)
 * - UI layout for /live route
 */

// Must stay in sync with HOST_STORAGE_KEY in hostRedirect.
const HOST_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_current_host`;
const CAMERA_OFF_HINT_DELAY_MS = 320;
const CAMERA_OFF_STARTUP_GRACE_MS = 4500;

// Use same event names as Flutter app (see socketLiveConstants.js)

const LiveViewClient = ({ hostId, type }) => {
  const t = useT();
  const router = useRouter();
  const dispatch = useDispatch();
  const remoteVideoRef = useRef(null);
  const audioTrackRef = useRef(null);
  const [comments, setComments] = useState([]);
  const [joinerCount, setJoinerCount] = useState(0);
  const [commentInput, setCommentInput] = useState('');
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [hostBannerUrl, setHostBannerUrl] = useState('');
  const [hostInfo, setHostInfo] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [remoteVideoAvailable, setRemoteVideoAvailable] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [cameraOffHintReady, setCameraOffHintReady] = useState(false);
  const [allowCameraOffHint, setAllowCameraOffHint] = useState(false);
  const [showUI, setShowUI] = useState(true); // Controls visibility of comments and gifts
  const [isConnecting, setIsConnecting] = useState(true);
  const [streamEnded, setStreamEnded] = useState(false);
  const [redirectSeconds, setRedirectSeconds] = useState(3);
  const [insufficientCoinsToast, setInsufficientCoinsToast] = useState({ open: false, message: '' });

  // Refs for live room id and host id so socket handlers/cleanup can use current values
  const liveRoomRef = useRef({ liveHistoryId: null, hostId: null });
  const didJoinLiveRoomRef = useRef(false);
  const commentsListRef = useRef(null);
  const commentsListMobileRef = useRef(null);
  // Refs for setters so socket listeners always use latest setState after refresh
  const setCommentsRef = useRef(setComments);
  const setJoinerCountRef = useRef(setJoinerCount);
  const {
    activeGiftOverlay,
    enqueueGiftOverlay,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  } = useLiveGiftOverlayQueue();
  useStreamGiftAudioWarmup();
  useStreamGiftAudioSuppression(isMuted || remoteAudioMuted);

  // Get gift categories and first category gifts from Redux
  const { categories, giftsByCategory } = useSelector((s) => s.gifts);
  const user = useSelector((s) => s.auth.user);
  const isHost = useSelector(
    (s) => s.userProfile.isHost === true || s.auth.user?.isHost === true,
  );
  const hostProfile = useSelector((s) => s.hostProfile.host);
  const userRef = useRef(user);
  const appSettings = useSelector((s) => s.settings?.appSettings);
  const firstCategory = categories?.[0];

  useEffect(() => {
    setCommentsRef.current = setComments;
    setJoinerCountRef.current = setJoinerCount;
  }, [setComments, setJoinerCount]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const resolveHostIdForRoom = (storedHost, fallbackId) => {
    if (!storedHost) return fallbackId;
    return storedHost.hostId || storedHost._id || storedHost.id || fallbackId;
  };

  const closeInsufficientCoinsToast = () => {
    setInsufficientCoinsToast((prev) => ({ ...prev, open: false }));
  };

  const openWalletFromToast = () => {
    setInsufficientCoinsToast((prev) => ({ ...prev, open: false }));
    router.push('/wallet');
  };

  const refreshCoinProfile = useCallback(() => {
    const hostIdForRefresh =
      user?.hostId || hostProfile?.hostId || hostProfile?._id || hostProfile?.id;
    if (isHost && hostIdForRefresh) {
      dispatch(fetchHostInfo(hostIdForRefresh));
      return;
    }
    dispatch(fetchUserProfile());
  }, [
    dispatch,
    isHost,
    user?.hostId,
    hostProfile?.hostId,
    hostProfile?._id,
    hostProfile?.id,
  ]);

  // Real live: attach to global Agora + socket
  useEffect(() => {
    if (type !== "real") return;
    const mountedRef = { current: true };

    const setup = async () => {
      setAllowCameraOffHint(false);
      setCameraOffHintReady(false);
      // 1) Read host + live meta from localStorage.
      let storedHost = null;
      if (typeof window !== "undefined") {
        try {
          const raw = window.localStorage.getItem(HOST_STORAGE_KEY);
          if (raw) storedHost = JSON.parse(raw);
          setHostBannerUrl(buildImageUrl(storedHost?.image));
          setHostInfo(storedHost);
        } catch {
          // ignore parse errors
        }
      }

      // Load gift categories and first category gifts
      if (mountedRef.current) {
        dispatch(fetchGiftCategories());
      }

      const liveHistoryId = storedHost?.liveHistoryId || hostId;
      const hostIdForRoom = resolveHostIdForRoom(storedHost, hostId);
      liveRoomRef.current = { liveHistoryId, hostId: hostIdForRoom };
      const channel = storedHost?.channel;
      const token = storedHost?.token;

      didJoinLiveRoomRef.current = false;

      // 2) Socket first: status check before Agora (host may have ended the stream).
      const { initSocket } = await import('@/lib/socketService');

      let socket = getSocketInstance();
      if (!socket && userRef.current) {
        socket = initSocket(userRef.current);
      }

      if (socket) {
        if (!socket.connected) {
          await new Promise((resolve) => {
            if (socket.connected) {
              resolve();
            } else {
              const onConnect = () => {
                socket.off('connect_error', onError);
                resolve();
              };
              const onError = () => {
                socket.off('connect', onConnect);
                console.error('Socket connection failed');
                resolve();
              };
              socket.once('connect', onConnect);
              socket.once('connect_error', onError);
              setTimeout(() => {
                socket.off('connect', onConnect);
                socket.off('connect_error', onError);
                resolve();
              }, 5000);
            }
          });
        }

        if (mountedRef.current && liveHistoryId && hostIdForRoom) {
          const stillLive = await new Promise((resolve) => {
            let settled = false;
            let statusTimeoutId;
            const curHostStr =
              hostIdForRoom != null && hostIdForRoom !== '' ? String(hostIdForRoom) : '';

            const finish = (live) => {
              if (settled) return;
              settled = true;
              socket.off(SocketEvents.liveStreamStatusCheck, onStatus);
              if (statusTimeoutId != null) clearTimeout(statusTimeoutId);
              resolve(live);
            };

            const onStatus = (payload) => {
              if (!mountedRef.current) return;
              let data = {};
              if (payload != null && payload !== '') {
                if (typeof payload === 'string') {
                  try {
                    data = JSON.parse(payload);
                  } catch {
                    return;
                  }
                } else if (typeof payload === 'object') {
                  data = payload;
                }
              }
              const evtHost = data[SocketParams.hostId] ?? data.hostId;
              const evtHostStr = evtHost != null && evtHost !== '' ? String(evtHost) : '';
              if (evtHostStr && curHostStr && evtHostStr !== curHostStr) return;

              const raw = data[SocketParams.liveStatus] ?? data.liveStatus;
              if (raw === true || raw === 'true' || raw === 1) finish(true);
              else if (raw === false || raw === 'false' || raw === 0) finish(false);
            };

            socket.off(SocketEvents.liveStreamStatusCheck, onStatus);
            socket.on(SocketEvents.liveStreamStatusCheck, onStatus);

            const statusPayload = {
              [SocketParams.liveHistoryId]: liveHistoryId,
              [SocketParams.hostId]: hostIdForRoom,
            };
            socket.emit(SocketEvents.liveStreamStatusCheck, JSON.stringify(statusPayload));

            statusTimeoutId = setTimeout(() => finish(true), 8000);
          });

          if (!mountedRef.current) return;
          if (!stillLive) {
            setIsConnecting(false);
            setStreamEnded(true);
            return;
          }
        }
      }

      // 3) Get Agora App ID from global app settings (fallback to env if present).
      let appId =
        (appSettings?.agoraAppId &&
          typeof appSettings.agoraAppId === "string" &&
          appSettings.agoraAppId.trim().length > 0 &&
          appSettings.agoraAppId) ||
        (process.env.NEXT_PUBLIC_AGORA_APP_ID &&
        typeof process.env.NEXT_PUBLIC_AGORA_APP_ID === "string" &&
        process.env.NEXT_PUBLIC_AGORA_APP_ID.trim().length > 0
          ? process.env.NEXT_PUBLIC_AGORA_APP_ID
          : "");

      if (!mountedRef.current || !channel) {
        // Cannot join without channel.
        setIsConnecting(false);
        return;
      }

      if (!appId) {
        // If settings haven't loaded yet, keep UI in "connecting" state and retry
        // when appSettings arrives (effect dependency includes appSettings).
        if (!appSettings) return;
        setIsConnecting(false);
        return;
      }

      // 4) Ensure Agora client exists and set up listeners.
      const client = await initAgoraClient();
      if (!client || !mountedRef.current || !remoteVideoRef.current) return;

      client.removeAllListeners('user-published');
      client.removeAllListeners('user-unpublished');
      client.removeAllListeners('user-left');
      client.on('user-published', async (user, mediaType) => {
        await client.subscribe(user, mediaType);
        if (mediaType === 'video') {
          if (!remoteVideoRef.current) return;
          remoteVideoRef.current.innerHTML = '';
          user.videoTrack.play(remoteVideoRef.current, { mirror: true });
          setRemoteVideoAvailable(true);
          setAllowCameraOffHint(true);
          setCameraOffHintReady(false);
          setIsConnecting(false);
        }
        if (mediaType === 'audio') {
          audioTrackRef.current = user.audioTrack;
          user.audioTrack.play();
          setRemoteAudioMuted(false);
          // Apply mute state if already muted
          if (isMuted) {
            if (user.audioTrack.setVolume) {
              user.audioTrack.setVolume(0);
            } else if (user.audioTrack.setMuted) {
              user.audioTrack.setMuted(true);
            }
          }
        }
      });
      client.on('user-unpublished', (user, mediaType) => {
        if (mediaType === 'video') {
          // Keep the video surface mounted so UI stays visually stable (last frame/frozen surface),
          // then show camera-off hint on top instead of flashing to an empty block.
          setRemoteVideoAvailable(false);
          setAllowCameraOffHint(true);
          setCameraOffHintReady(false);
          return;
        }
        if (mediaType === 'audio') {
          setRemoteAudioMuted(true);
        }
      });
      client.on('user-left', () => {
        // Keep surface for smoother transition to camera-off/message state.
        setRemoteVideoAvailable(false);
        setAllowCameraOffHint(true);
        setRemoteAudioMuted(false);
        setCameraOffHintReady(false);
      });
      client.on('user-info-updated', (uid, msg) => {
        if (!msg) return;
        if (msg === 'mute-audio') setRemoteAudioMuted(true);
        if (msg === 'unmute-audio') setRemoteAudioMuted(false);
      });

      // 5) Join live as audience using host's channel + token.
      try {
        await client.join(appId, String(channel), token || null, null);
      } catch (e) {
        // Join failed – don't break UI, just stop here.
        setIsConnecting(false);
        return;
      }

      if (!socket) {
        console.warn('Socket not available, cannot join live room');
        return;
      }

      // Remove any previous listeners so we always use fresh refs (fixes comments after refresh)
      socket.off(SocketEvents.liveStreamStatusCheck);
      socket.off(SocketEvents.liveRoomJoin);
      socket.off(SocketEvents.liveJoinerCount);
      socket.off(SocketEvents.liveCommentBroadcast);
      socket.off(SocketEvents.liveGiftReceived);
      socket.off(SocketEvents.insufficientCoins);
      socket.off(SocketEvents.liveStreamEnd);

      const onLiveStreamEnd = (payload) => {
        if (!mountedRef.current) return;
        let data = {};
        if (payload != null && payload !== "") {
          if (typeof payload === "string") {
            try {
              data = JSON.parse(payload);
            } catch {
              data = {};
            }
          } else if (typeof payload === "object") {
            data = payload;
          }
        }
        const evtLid = data[SocketParams.liveHistoryId] ?? data.liveHistoryId;
        const evtHost = data[SocketParams.hostId] ?? data.hostId;
        const curLid = liveRoomRef.current.liveHistoryId || hostId;
        const curHost = liveRoomRef.current.hostId || hostId;

        const evtLidStr = evtLid != null && evtLid !== '' ? String(evtLid) : '';
        const evtHostStr = evtHost != null && evtHost !== '' ? String(evtHost) : '';
        const curLidStr = curLid != null && curLid !== '' ? String(curLid) : '';
        const curHostStr = curHost != null && curHost !== '' ? String(curHost) : '';

        const hasRoomHints = evtLidStr !== '' || evtHostStr !== '';
        if (hasRoomHints) {
          // Prefer matching the broadcaster id — cards / URLs often use `host.hostId`
          // while payloads may use `host._id`, so liveHistoryId alone can mismatch early.
          const hostMatches =
            evtHostStr !== '' && curHostStr !== '' && evtHostStr === curHostStr;
          const lidMatches =
            evtLidStr !== '' && curLidStr !== '' && evtLidStr === curLidStr;
          if (hostMatches || lidMatches) {
            setStreamEnded(true);
          }
          return;
        }
        setStreamEnded(true);
      };
      socket.on(SocketEvents.liveStreamEnd, onLiveStreamEnd);

      // Emit payloads must be stringified to match Dart jsonEncode() (socket_services.dart)
      const liveRoomJoinData = { [SocketParams.liveHistoryId]: liveHistoryId };
      socket.emit(SocketEvents.liveRoomJoin, JSON.stringify(liveRoomJoinData));

      const userId = user?._id || user?.uid;
      if (userId) {
        const liveJoinerCountData = { [SocketParams.userId]: userId, [SocketParams.liveHistoryId]: liveHistoryId };
        socket.emit(SocketEvents.liveJoinerCount, JSON.stringify(liveJoinerCountData));
      }

      didJoinLiveRoomRef.current = true;

      // Listen: use refs so state updates work after page refresh
      socket.on(SocketEvents.liveRoomJoin, (payload) => {
        if (!mountedRef.current) return;
        const data = typeof payload === 'string' ? (() => { try { return JSON.parse(payload); } catch { return {}; } })() : payload || {};
        if (data[SocketParams.liveHistoryId]) liveRoomRef.current.liveHistoryId = data[SocketParams.liveHistoryId];
        if (data.joinerCount != null) setJoinerCountRef.current?.(data.joinerCount);
      });

      socket.on(SocketEvents.liveJoinerCount, (payload) => {
        if (!mountedRef.current) return;
        const parsed = typeof payload === 'string' ? (() => { try { return JSON.parse(payload); } catch { return payload; } })() : payload;
        const count = typeof parsed === 'number' ? parsed : (parsed?.joinerCount ?? parsed);
        if (count != null) setJoinerCountRef.current?.(Number(count));
      });

      socket.on(SocketEvents.liveCommentBroadcast, (payload) => {
        if (!mountedRef.current) return;
        // Server may send stringified JSON, or object; some backends wrap in .data
        let data = payload;
        if (typeof payload === 'string') {
          try {
            data = JSON.parse(payload);
          } catch {
            return;
          }
        } else if (payload && typeof payload.data === 'string') {
          try {
            data = JSON.parse(payload.data);
          } catch {
            return;
          }
        } else if (payload && typeof payload.data === 'object') {
          data = payload.data;
        }
        data = data || {};
        const userName = data[SocketParams.userName] ?? data.userName ?? data.user ?? 'Guest';
        const message = data[SocketParams.commentText] ?? data.comment ?? data.message ?? '';
        if (!userName && !message) return;
        setCommentsRef.current?.((prev) => {
          const next = [
            ...prev,
            {
              id: data._id || `comment-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
              user: userName,
              message: String(message),
            },
          ];
          return next.slice(-50);
        });
      });

      socket.on(SocketEvents.liveGiftReceived, (payload) => {
        if (!mountedRef.current || payload == null) return;
        const parsed = typeof payload === 'string' ? (() => { try { return JSON.parse(payload); } catch { return null; } })() : payload;
        const gift = parsed?.gift || parsed;
        if (!gift) return;
        const rawGiftUrl = gift[SocketParams.giftUrl] ?? gift.giftUrl ?? '';
        const giftUrl = resolveReceivedLiveGiftUrl(gift, rawGiftUrl);
        if (!giftUrl) return;
        const giftCount = Number(gift[SocketParams.giftCount] ?? gift.giftCount ?? parsed?.[SocketParams.giftCount] ?? parsed?.giftCount ?? 1) || 1;

        const senderName =
          parsed?.[SocketParams.callerName] ??
          parsed?.callerName ??
          parsed?.userName ??
          gift?.[SocketParams.callerName] ??
          gift?.callerName ??
          gift?.userName ??
          '';
        const senderImageRaw =
          parsed?.[SocketParams.userImage] ??
          parsed?.userImage ??
          parsed?.senderImage ??
          gift?.[SocketParams.userImage] ??
          gift?.userImage ??
          gift?.senderImage ??
          '';
        const senderAvatar = senderImageRaw ? buildImageUrl(senderImageRaw) : '';
        const sender = senderName ? { name: String(senderName), avatarUrl: senderAvatar } : null;

        const overlayMs = getGiftOverlayDurationMs(gift, giftUrl);
        enqueueGiftOverlay({ giftUrl, sender, giftCount }, overlayMs);
        refreshCoinProfile();
      });

      socket.on(SocketEvents.insufficientCoins, (payload) => {
        if (!mountedRef.current) return;
        let data = payload;
        if (typeof payload === 'string') {
          try {
            data = JSON.parse(payload);
          } catch {
            data = payload;
          }
        } else if (payload && typeof payload.data === 'string') {
          try {
            data = JSON.parse(payload.data);
          } catch {
            data = payload.data;
          }
        } else if (payload && typeof payload.data === 'object') {
          data = payload.data;
        }
        const message = typeof data === 'object' && data?.message
          ? String(data.message)
          : 'Insufficient coins. Please recharge from wallet to continue.';
        setInsufficientCoinsToast({ open: true, message });
      });
    };

    setup();

    const fallbackTimer = setTimeout(() => {
      setIsConnecting(false);
    }, 10000);

    return () => {
      mountedRef.current = false;
      clearTimeout(fallbackTimer);
      clearGiftOverlayQueue();
      const socket = getSocketInstance();
      if (socket) {
        const { liveHistoryId: id, hostId: hId } = liveRoomRef.current;
        const liveHistoryId = id || hostId;
        const userId = userRef.current?._id || userRef.current?.uid;
        if (didJoinLiveRoomRef.current && userId && liveHistoryId) {
          socket.emit(SocketEvents.removeLiveJoiner, JSON.stringify({
            [SocketParams.userId]: userId,
            [SocketParams.liveHistoryId]: liveHistoryId,
          }));
        }
        didJoinLiveRoomRef.current = false;
        socket.off(SocketEvents.liveStreamStatusCheck);
        socket.off(SocketEvents.liveRoomJoin);
        socket.off(SocketEvents.liveJoinerCount);
        socket.off(SocketEvents.liveCommentBroadcast);
        socket.off(SocketEvents.liveGiftReceived);
        socket.off(SocketEvents.insufficientCoins);
        socket.off(SocketEvents.liveStreamEnd);
      }

      // Clean up Agora client so re-entering the live room works reliably
      (async () => {
        try {
          const client = await initAgoraClient();
          await client.leave();
        } catch {
          // ignore leave errors
        }
        if (remoteVideoRef.current) {
          remoteVideoRef.current.innerHTML = '';
        }
        setRemoteVideoAvailable(false);
        setAllowCameraOffHint(false);
        setRemoteAudioMuted(false);
        setCameraOffHintReady(false);
        if (audioTrackRef.current) {
          try {
            audioTrackRef.current.stop?.();
            audioTrackRef.current.close?.();
          } catch {
            // ignore track cleanup errors
          }
          audioTrackRef.current = null;
        }
      })();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostId, type, appSettings, clearGiftOverlayQueue, enqueueGiftOverlay]);

  // After stream end overlay: 3s countdown then go back
  useEffect(() => {
    if (!streamEnded) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRedirectSeconds(3);
    let sec = 3;
    const id = setInterval(() => {
      sec -= 1;
      setRedirectSeconds(sec);
      if (sec <= 0) {
        clearInterval(id);
        router.back();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [streamEnded, router]);

  // Avoid camera-off flicker: only show the camera-off hint after a short stable delay
  // once we're out of connecting state and still have no remote video.
  useEffect(() => {
    if (isConnecting || streamEnded) return;
    const id = setTimeout(() => {
      setAllowCameraOffHint(true);
    }, CAMERA_OFF_STARTUP_GRACE_MS);
    return () => clearTimeout(id);
  }, [isConnecting, streamEnded]);

  useEffect(() => {
    if (isConnecting || streamEnded || remoteVideoAvailable) return;
    if (!allowCameraOffHint) return;
    const id = setTimeout(() => {
      setCameraOffHintReady(true);
    }, CAMERA_OFF_HINT_DELAY_MS);
    return () => clearTimeout(id);
  }, [allowCameraOffHint, isConnecting, remoteVideoAvailable, streamEnded]);

  // Scroll comments to bottom when new comment arrives
  useEffect(() => {
    const shouldStickToBottom = (el) => {
      if (!el) return false;
      const distanceFromBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight;
      return distanceFromBottom <= 48;
    };
    const list = commentsListRef.current;
    const listMobile = commentsListMobileRef.current;
    if (shouldStickToBottom(list)) list.scrollTop = list.scrollHeight;
    if (shouldStickToBottom(listMobile))
      listMobile.scrollTop = listMobile.scrollHeight;
  }, [comments]);

  // Load first category gifts when categories are loaded
  useEffect(() => {
    if (firstCategory && !giftsByCategory[firstCategory._id]) {
      dispatch(fetchGiftsByCategory(firstCategory._id));
    }
  }, [firstCategory, giftsByCategory, dispatch]);

  const handleMuteToggle = () => {
    const newMutedState = !isMuted;
    setIsMuted(newMutedState);
    if (audioTrackRef.current) {
      if (audioTrackRef.current.setVolume) {
        audioTrackRef.current.setVolume(newMutedState ? 0 : 100);
      } else if (audioTrackRef.current.setMuted) {
        audioTrackRef.current.setMuted(newMutedState);
      }
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleToggleUI = () => {
    setShowUI(!showUI);
  };
  const safeTopPadding = { paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" };
  const safeTopOffset = { top: "calc(env(safe-area-inset-top, 0px) + 5rem)" };
  const safeTopMutedOffset = { top: "calc(env(safe-area-inset-top, 0px) + 5.5rem)" };
  const safeBottomPadding = { paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)" };
  const hostName =
    hostInfo?.name ||
    hostInfo?.username ||
    hostInfo?.hostName ||
    "";
  const hostImage = buildImageUrl(hostInfo?.profileImage || hostInfo?.image);
  const hostProfileId = hostInfo?._id || hostInfo?.hostId || hostInfo?.id || null;

  const handleSendComment = () => {
    const text = commentInput.trim();
    if (!text) return;
    const socket = getSocketInstance();
    const { liveHistoryId, hostId: hostIdForRoom } = liveRoomRef.current;
    const lid = liveHistoryId || hostId;
    const hid = hostIdForRoom || hostId;
    if (socket && user && lid) {
      const liveCommentBroadcastData = {
        [SocketParams.liveHistoryId]: lid,
        [SocketParams.userId]: user._id || user.uid,
        [SocketParams.userName]: user.name || user.username || user.displayName || 'Guest',
        [SocketParams.userImage]: user.profileImage || user.image || user.photoURL || '',
        [SocketParams.commentText]: text,
        [SocketParams.hostId]: hid,
      };
      socket.emit(SocketEvents.liveCommentBroadcast, JSON.stringify(liveCommentBroadcastData));
      refreshCoinProfile();
    }
    setCommentInput('');
  };

  const handleSendGift = (payload) => {
    const gift = payload?.gift ?? payload;
    const giftCount = Number(payload?.giftCount ?? 1) || 1;
    const socket = getSocketInstance();
    const { liveHistoryId, hostId: hostIdForRoom } = liveRoomRef.current;
    const lid = liveHistoryId || hostId;
    const hid = hostIdForRoom || hostId;
    if (socket && user && lid) {
      const giftImagePath = gift.image || gift.giftImage;
      const svgaPath = gift.giftImage || gift.svgaThumbUrl;
      const liveGiftSentData = {
        [SocketParams.liveHistoryId]: lid,
        [SocketParams.senderId]: user._id || user.uid,
        [SocketParams.receiverId]: hid,
        [SocketParams.giftId]: gift._id,
        [SocketParams.giftCount]: giftCount,
        [SocketParams.giftUrl]: giftImagePath || '',
        [SocketParams.giftType]: gift.type ?? 0,
        [SocketParams.callerName]: user.name || user.username || user.displayName || 'Guest',
        [SocketParams.svgaThumbUrl]: svgaPath || '',
        [SocketParams.giftImage]: svgaPath || giftImagePath || '',
      };
      socket.emit(SocketEvents.liveGiftSent, JSON.stringify(liveGiftSentData));
      refreshCoinProfile();
    }
    setGiftDrawerOpen(false);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] bg-background z-50 flex flex-col lg:flex-row overflow-hidden">
      <FeedbackSnackbar
        open={insufficientCoinsToast.open}
        type="error"
        message={insufficientCoinsToast.message}
        actionLabel="Recharge"
        onAction={openWalletFromToast}
        onClose={closeInsufficientCoinsToast}
      />
      {/* Main video / profile area (≈70%) */}
      <div className="flex-1 relative">
        {/* Background host image with gradient overlay */}
        <div className="absolute inset-0 backdrop-blur-2xl">
          <img
            src={hostBannerUrl || "/images/place_holder.webp"}
            alt={t('host')}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 backdrop-blur-xl bg-linear-to-b from-black/60 via-transparent to-black/80" />
        </div>

        {isConnecting && (
          <div className="absolute inset-0 bg-linear-to-br from-[#1A0033] via-purple-900/95 to-[#1A0033] z-20 flex items-center justify-center">
            <div className="text-center px-4">
              <div className="relative inline-block mb-8">
                <div className="w-32 h-32 md:w-40 md:h-40 rounded-full overflow-hidden ring-4 ring-accent-error/50 animate-pulse">
                  <img
                    src={buildImageUrl(hostInfo?.profileImage || hostInfo?.image) || hostBannerUrl || "/images/place_holder.webp"}
                    alt={hostInfo?.name || hostInfo?.username || hostInfo?.hostName || ""}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute inset-0 rounded-full border-4 border-accent-error/30 animate-ping" />
                <div className="absolute -top-2 -right-2 bg-accent-error px-3 py-1 rounded-full flex items-center gap-1.5 shadow-lg">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  <span className="text-xs font-bold uppercase">{t('live')}</span>
                </div>
              </div>

              <h2 className="text-2xl md:text-3xl font-bold mb-2">
                {hostInfo?.name || hostInfo?.username || hostInfo?.hostName || ""}
              </h2>
              <p className="text-sm md:text-base text-foreground-secondary mb-8">
              {t('connecting_to_live')}
              </p>

              <div className="flex items-center justify-center gap-2 mb-8">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <p className="text-lg md:text-xl text-foreground-secondary ml-2">
                  {t('connecting_to_live')}
                </p>
              </div>

              <button
                type="button"
                onClick={handleBack}
                className="px-8 py-3 rounded-xl glass hover:bg-white/10 transition-all font-semibold text-white cursor-pointer"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}

        {/* Top Bar */}
        {showUI && (
          <div style={safeTopPadding} className="absolute top-0 left-0 right-0 z-10 p-4 max-[360px]:px-2.5 max-[360px]:py-3 flex items-center justify-between">
            <div className="flex items-center gap-3 max-[360px]:gap-2 min-w-0">
              <button
                type="button"
                onClick={handleBack}
                className="glass p-2.5 max-[360px]:p-2 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 max-[360px]:w-4 max-[360px]:h-4" />
              </button>
              {hostName && (
                <div className="md:flex items-center gap-3 max-[360px]:gap-2 min-w-0 hidden">
                  <div className="w-12 h-12 max-[360px]:w-9 max-[360px]:h-9 rounded-full overflow-hidden border-2 border-purple-primary-from shrink-0">
                    {hostProfileId ? (
                      <Link href={`/profile/${hostProfileId}`}>
                        <img
                          src={hostImage || "/images/default-avatar.png"}
                          alt={hostName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = "/images/default-avatar.png";
                          }}
                        />
                      </Link>
                    ) : (
                      <img
                        src={hostImage || "/images/default-avatar.png"}
                        alt={hostName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = "/images/default-avatar.png";
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    {hostProfileId ? (
                      <Link href={`/profile/${hostProfileId}`}>
                        <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">
                          {hostName}
                        </h2>
                      </Link>
                    ) : (
                      <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">
                        {hostName}
                      </h2>
                    )}
                    <p className="text-sm max-[360px]:text-xs text-foreground-secondary">
                      {t('live_now')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 max-[360px]:gap-1.5 shrink-0">
              {remoteAudioMuted && (
                <div
                  className="glass p-2.5 max-[360px]:p-2 rounded-full text-red-400"
                  aria-label={t("live_host_muted") || "Host muted"}
                  title={t("live_host_muted") || "Host muted"}
                >
                  <MicOff className="w-5 h-5 max-[360px]:w-4 max-[360px]:h-4" />
                </div>
              )}
              <div className="glass px-4 py-2 max-[360px]:px-2 max-[360px]:py-1 rounded-full flex items-center gap-2 max-[360px]:gap-1 text-white">
                <Eye className="w-4 h-4 max-[360px]:w-3 max-[360px]:h-3" />
                <span className="font-semibold max-[360px]:text-[10px]">
                  {joinerCount ?? 0}
                </span>
              </div>
              {/* <button
                type="button"
                onClick={handleToggleUI}
                className="glass p-2.5 rounded-lg hover:bg-white/10 transition-colors text-white cursor-pointer"
                aria-label={showUI ? "Hide UI" : "Show UI"}
              >
                {showUI ? (
                  <Eye className="w-5 h-5" />
                ) : (
                  <EyeOff className="w-5 h-5" />
                )}
              </button> */}
              <button
                type="button"
                onClick={handleMuteToggle}
                className="glass p-2.5 max-[360px]:p-2 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2V15H6L11 19V5Z" />
                    <path d="M19.07 4.93C20.9447 6.80759 21.9979 9.34823 21.9979 12C21.9979 14.6518 20.9447 17.1924 19.07 19.07M15.54 8.46C16.4774 9.39764 17.0039 10.6692 17.0039 12C17.0039 13.3308 16.4774 14.6024 15.54 15.54" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2V15H6L11 19V5Z" />
                    <path d="M19.07 4.93C20.9447 6.80759 21.9979 9.34823 21.9979 12C21.9979 14.6518 20.9447 17.1924 19.07 19.07M15.54 8.46C16.4774 9.39764 17.0039 10.6692 17.0039 12C17.0039 13.3308 16.4774 14.6024 15.54 15.54" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Host info */}
        {showUI && hostInfo && (
          <div style={safeTopOffset} className="absolute left-4 md:left-6 max-[360px]:left-2.5 flex md:hidden items-center gap-3 max-[360px]:gap-2 z-10 max-w-[calc(100%-1.25rem)]">
            <div className="w-12 h-12 max-[360px]:w-9 max-[360px]:h-9 rounded-full overflow-hidden border-2 border-purple-primary-from shrink-0">
              {hostProfileId ? (
                <Link href={`/profile/${hostProfileId}`}>
                  <img
                    src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                    alt={hostInfo.name || hostInfo.username || ""}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = "/images/default-avatar.png";
                    }}
                  />
                </Link>
              ) : (
                <img
                  src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                  alt={hostInfo.name || hostInfo.username || ""}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.target.src = "/images/default-avatar.png";
                  }}
                />
              )}
            </div>
            <div className="min-w-0">
              {hostProfileId ? (
                <Link href={`/profile/${hostProfileId}`}>
                  <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">{hostName}</h2>
                </Link>
              ) : (
                <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">{hostName}</h2>
              )}
              <p className="text-sm max-[360px]:text-xs text-foreground-secondary">
                {t('live_now')}
              </p>
            </div>
          </div>
        )}

        {/* Centered Agora video inside the main (profile) area */}
        <div className="relative z-0 flex items-center justify-center h-full md:px-8">
          <div className="relative h-[100dvh] overflow-hidden z-10">
            <div className="relative w-screen md:w-[500px] h-[100dvh] bg-black">
              <div
                ref={remoteVideoRef}
                className="absolute inset-0"
              />
              {activeGiftOverlay && (
                <LiveGiftReceivedOverlay
                  key={activeGiftOverlay.instanceId}
                  instanceId={activeGiftOverlay.instanceId}
                  giftUrl={activeGiftOverlay.giftUrl}
                  sender={activeGiftOverlay.sender}
                  giftCount={activeGiftOverlay.giftCount}
                  onEnd={finishCurrentGiftOverlay}
                />
              )}
            </div>
            {!isConnecting && !streamEnded && !remoteVideoAvailable && allowCameraOffHint && (
              <div
                className={`absolute inset-0 flex items-center justify-center bg-black/70 transition-opacity duration-300 ${
                  cameraOffHintReady ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              >
                <div className="mx-4 w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 p-6 text-center text-white backdrop-blur-md">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/10">
                    <VideoOff className="h-8 w-8 text-white" />
                  </div>
                  <p className="mt-4 text-lg font-semibold">
                    {t("live_camera_off_host_title") || "Host camera is turned off"}
                  </p>
                </div>
              </div>
            )}
            {/* {!isConnecting && !streamEnded && remoteVideoAvailable && remoteAudioMuted && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-white backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <MicOff className="h-4 w-4" />
                  <span className="text-xs font-medium">
                    {t("live_host_muted") || "Host muted"}
                  </span>
                </div>
              </div>
            )} */}
          </div>
        </div>

        {/* Mobile comments overlay + input / gift controls */}
        {showUI && (
          <div style={safeBottomPadding} className="bg-linear-to-t from-black/80 to-transparent absolute bottom-0 left-0 right-0 z-10">
            <div
              className="lg:hidden space-y-2 max-h-64 overflow-y-auto overflow-x-hidden py-2 px-4 min-w-0"
              ref={commentsListMobileRef}
            >
              <StreamChatAnnouncement variant="mobile" />
              {comments.length === 0 ? (
                <p className="text-white/70 text-xs py-1">{t('no_comments_yet')}</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="rounded-xl px-4 py-2 text-xs wrap-break-word min-w-0">
                    <span className="font-semibold text-white mr-1">{c.user}:</span>
                    <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                  </div>
                ))
              )}
            </div>

            <div className="lg:hidden backdrop-blur-[2px] p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGiftDrawerOpen(true)}
                  className="glass p-3 rounded-xl hover:bg-white/10 transition-colors"
                  aria-label="Open gifts"
                >
                  <Gift className="w-5 h-5 text-accent-gold" />
                </button>
                <input
                  type="text"
                  placeholder={t('say_something')}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSendComment();
                    }
                  }}
                  className="flex-1 glass rounded-xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
                />
                <button
                  type="button"
                  onClick={handleSendComment}
                  className="gradient-purple p-3 rounded-xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all text-white"
                  aria-label="Send"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right sidebar - chat & gift button (≈30%) */}
      {showUI && (
        <div className="hidden lg:flex flex-col w-96 glass border-l border-card-border">
          <div className="flex flex-col h-full">
            <div className="p-4 border-b border-card-border flex items-center gap-2 text-white">
              <Users className="w-5 h-5" />
              <h3 className="font-semibold">{t('live_chat')}</h3>
            </div>

            <div ref={commentsListRef} className="overflow-y-auto overflow-x-hidden p-4 space-y-3 h-full min-w-0">
              <StreamChatAnnouncement />
              {comments.length === 0 ? (
                <p className="text-foreground-muted text-sm">{t('no_comments_yet_say_something')}</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="text-sm wrap-break-word min-w-0">
                    <span className="font-semibold mr-1 text-white">{c.user}:</span>
                    <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-card-border space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGiftDrawerOpen(true)}
                  className="glass p-3 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Open gifts"
                >
                  <Gift className="w-5 h-5 text-accent-gold" />
                </button>
                <input
                  type="text"
                  placeholder={t('say_something')}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSendComment();
                    }
                  }}
                  className="flex-1 glass rounded-xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
                />
                <button
                  type="button"
                  onClick={handleSendComment}
                  className="gradient-purple p-3 rounded-xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all text-white cursor-pointer"
                  aria-label="Send"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <LiveGiftDrawer
        open={giftDrawerOpen}
        onClose={() => setGiftDrawerOpen(false)}
        onSendGift={handleSendGift}
      />

      {type === "real" && streamEnded && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-md flex flex-col items-center text-center text-white">
            <div className="w-16 h-16 rounded-full overflow-hidden ring-2 ring-white/20 mb-6">
              <img
                src={
                  buildImageUrl(hostInfo?.profileImage || hostInfo?.image) ||
                  hostBannerUrl ||
                  "/images/place_holder.webp"
                }
                alt=""
                className="w-full h-full object-cover"
              />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold mb-2">{t('stream_ended')}</h2>
            <p className="text-sm md:text-base text-white/90 mb-1">
              {t('the_streamer_has_ended_their_live_stream')}
            </p>
            <p className="text-xs md:text-sm text-white/60 mb-8">{t('thank_you_for_watching')}</p>

            <div className="flex flex-col items-center gap-2">
              <div
                className="w-16 h-16 rounded-full border-2 border-white/30 flex items-center justify-center text-2xl font-bold bg-white/10"
                aria-live="polite"
              >
                {Math.max(redirectSeconds, 0)}
              </div>
              <p className="text-sm text-white/70">
                Redirecting in {Math.max(redirectSeconds, 0)} second
                {Math.max(redirectSeconds, 0) === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveViewClient;
