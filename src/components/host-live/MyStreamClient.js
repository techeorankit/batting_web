"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { buildImageUrl } from "@/lib/api";
import { resolveReceivedLiveGiftUrl } from "@/lib/liveGiftDisplay";
import { getSocketInstance, initSocket } from "@/lib/socketService";
import { SocketEvents, SocketParams } from "@/lib/socketLiveConstants";
import {
  createHostLiveTracks,
  destroyAgoraHostLiveClient,
  getHostLiveLocalTracks,
  joinAgoraHostLive,
  publishHostLiveTracks,
} from "@/lib/agoraService";
import {
  clearLiveSession,
  startHostLiveStream,
} from "@/store/slices/liveBroadcastSlice";
import { fetchHostInfo } from "@/store/slices/hostProfileSlice";
import { fetchUserProfile } from "@/store/slices/userProfileSlice";
import HostLiveCameraPreview from "./HostLiveCameraPreview";
import HostLiveBroadcastView from "./HostLiveBroadcastView";
import { generateChannelId } from "./generateChannel";
import useLiveStreamGifts from "@/hooks/useLiveStreamGifts";
import useStreamGiftAudioSuppression from "@/hooks/useStreamGiftAudioSuppression";

/**
 * /my-stream orchestrator.
 *
 * Phases:
 *   - "preview": camera preview before going live, with Start/Cancel buttons.
 *   - "live": live broadcast view + chat + listeners.
 *
 * On Start: hits /api/client/liveBroadcaster/HostStreaming via the redux thunk,
 * joins Agora as `host` with the returned token/channel, publishes the local
 * tracks, emits `liveRoomJoin`, then attaches socket listeners.
 *
 * On End/Back/Unload: emits `liveStreamEnd`, leaves Agora, destroys local tracks
 * and the host-live client, then navigates back.
 */
const MyStreamClient = () => {
  const router = useRouter();
  const dispatch = useDispatch();

  const user = useSelector((s) => s.auth.user);
  const host = useSelector((s) => s.hostProfile.host);
  const isHost = useSelector(
    (s) => s.userProfile.isHost === true || s.auth.user?.isHost === true,
  );
  const appSettings = useSelector((s) => s.settings?.appSettings);
  const { starting, error: startError } = useSelector(
    (s) => s.liveBroadcast,
  );

  const [phase, setPhase] = useState("preview");
  const [videoTrack, setVideoTrack] = useState(null);
  const [hasMediaError, setHasMediaError] = useState(false);
  const [joinerCount, setJoinerCount] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentInput, setCommentInput] = useState("");
  const [videoMuted, setVideoMuted] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);

  const liveSessionRef = useRef({ liveHistoryId: null, hostId: null });

  /** Same ordering as LiveViewClient `resolveHostIdForRoom` / live cards (hostId first). */
  const getStreamHostId = useCallback(() => {
    return host?.hostId || host?._id || host?.id || null;
  }, [host?.hostId, host?._id, host?.id]);
  const {
    activeGiftOverlay,
    enqueueGiftFromPayload,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  } = useLiveStreamGifts({ enabled: phase === "live" });

  useStreamGiftAudioSuppression(audioMuted);

  /** True only after an intentional end (button/back) or real component unmount — never on effect dependency churn. */
  const hasEndedRef = useRef(false);
  const hostRef = useRef(host);
  const userRef = useRef(user);
  hostRef.current = host;
  userRef.current = user;
  const setCommentsRef = useRef(setComments);
  const setJoinerCountRef = useRef(setJoinerCount);
  setCommentsRef.current = setComments;
  setJoinerCountRef.current = setJoinerCount;
  const cleanupInFlightRef = useRef(null);
  const cleanupStreamResourcesRef = useRef(null);

  // Keep explicit-exit guard fresh across strict-mode dev remounts.
  useEffect(() => {
    hasEndedRef.current = false;
  }, []);

  const streamHostIdFromRefs = useCallback(() => {
    const h = hostRef.current;
    const u = userRef.current;
    return h?.hostId || h?._id || h?.id || u?._id || u?.uid || null;
  }, []);

  // Ensure host info is loaded; AuthHydrator usually has it but we fetch if missing.
  useEffect(() => {
    if (!host && user?.hostId) {
      dispatch(fetchHostInfo(user.hostId));
    }
  }, [host, user?.hostId, dispatch]);

  // Acquire mic + camera tracks for preview as soon as we have the AgoraRTC lib
  // available in the browser. The same tracks are reused for the broadcast.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { videoTrack: vTrack } = await createHostLiveTracks();
        if (cancelled) return;
        setVideoTrack(vTrack || null);
        if (!vTrack) setHasMediaError(true);
      } catch {
        if (cancelled) return;
        setHasMediaError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== "live") return;
    const onRefreshWarn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onRefreshWarn);
    return () => window.removeEventListener("beforeunload", onRefreshWarn);
  }, [phase]);

  const resolveAgoraAppId = useCallback(() => {
    const fromSettings =
      appSettings?.agoraAppId &&
      typeof appSettings.agoraAppId === "string" &&
      appSettings.agoraAppId.trim().length > 0
        ? appSettings.agoraAppId
        : "";
    const fromEnv =
      process.env.NEXT_PUBLIC_AGORA_APP_ID &&
      typeof process.env.NEXT_PUBLIC_AGORA_APP_ID === "string" &&
      process.env.NEXT_PUBLIC_AGORA_APP_ID.trim().length > 0
        ? process.env.NEXT_PUBLIC_AGORA_APP_ID
        : "";
    return fromSettings || fromEnv;
  }, [appSettings]);

  const ensureSocket = useCallback(async () => {
    let socket = getSocketInstance();
    // Match AuthHydrator: host socket room uses host profile document id when available.
    const hostSocketRoomId = host?._id || host?.id || null;
    if (!socket && user) {
      socket = initSocket(user, hostSocketRoomId);
    }
    if (!socket) return null;
    if (!socket.connected) {
      try {
        socket.connect();
      } catch {
        // ignore
      }
      await new Promise((resolve) => {
        const onConnect = () => {
          socket.off("connect_error", onError);
          resolve();
        };
        const onError = () => {
          socket.off("connect", onConnect);
          resolve();
        };
        socket.once("connect", onConnect);
        socket.once("connect_error", onError);
        setTimeout(() => {
          socket.off("connect", onConnect);
          socket.off("connect_error", onError);
          resolve();
        }, 8000);
      });
    }
    return socket;
  }, [user, host?._id, host?.id]);

  const detachLiveListeners = useCallback((socket) => {
    if (!socket) return;
    socket.off(SocketEvents.liveJoinerCount);
    socket.off(SocketEvents.removeLiveJoiner);
    socket.off(SocketEvents.liveCommentBroadcast);
    socket.off(SocketEvents.liveGiftReceived);
  }, []);

  const refreshCoinProfile = useCallback(() => {
    const hostIdForRefresh = user?.hostId || host?.hostId || host?._id || host?.id;
    if (isHost && hostIdForRefresh) {
      dispatch(fetchHostInfo(hostIdForRefresh));
      return;
    }
    dispatch(fetchUserProfile());
  }, [dispatch, isHost, user?.hostId, host?.hostId, host?._id, host?.id]);

  const attachLiveListeners = useCallback((socket, liveHistoryId) => {
    detachLiveListeners(socket);

    const parseCount = (payload) => {
      const parsed =
        typeof payload === "string"
          ? (() => {
              try {
                return JSON.parse(payload);
              } catch {
                return payload;
              }
            })()
          : payload;
      const count =
        typeof parsed === "number" ? parsed : parsed?.joinerCount ?? parsed;
      return count == null ? null : Number(count);
    };

    socket.on(SocketEvents.liveJoinerCount, (payload) => {
      const c = parseCount(payload);
      if (c != null && !Number.isNaN(c)) setJoinerCountRef.current?.(c);
    });

    socket.on(SocketEvents.removeLiveJoiner, (payload) => {
      const c = parseCount(payload);
      if (c != null && !Number.isNaN(c)) setJoinerCountRef.current?.(c);
    });

    socket.on(SocketEvents.liveCommentBroadcast, (payload) => {
      let data = payload;
      if (typeof payload === "string") {
        try {
          data = JSON.parse(payload);
        } catch {
          return;
        }
      } else if (payload && typeof payload.data === "string") {
        try {
          data = JSON.parse(payload.data);
        } catch {
          return;
        }
      } else if (payload && typeof payload.data === "object") {
        data = payload.data;
      }
      data = data || {};
      const userName =
        data[SocketParams.userName] ?? data.userName ?? data.user ?? "Guest";
      const message =
        data[SocketParams.commentText] ?? data.comment ?? data.message ?? "";
      if (!userName && !message) return;
      setCommentsRef.current?.((prev) => {
        const next = [
          ...prev,
          {
            id:
              data._id ||
              `comment-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 9)}`,
            user: userName,
            message: String(message),
          },
        ];
        return next.slice(-50);
      });
    });

    socket.on(SocketEvents.liveGiftReceived, (payload) => {
      if (payload == null) return;
      const parsed =
        typeof payload === "string"
          ? (() => {
              try {
                return JSON.parse(payload);
              } catch {
                return null;
              }
            })()
          : payload;
      const gift = parsed?.gift || parsed;
      if (!gift) return;
      const rawGiftUrl = gift[SocketParams.giftUrl] ?? gift.giftUrl ?? "";
      const giftUrl = resolveReceivedLiveGiftUrl(gift, rawGiftUrl);
      if (!giftUrl) return;
      const giftCount =
        Number(
          gift[SocketParams.giftCount] ??
            gift.giftCount ??
            parsed?.[SocketParams.giftCount] ??
            parsed?.giftCount ??
            1,
        ) || 1;

      const senderName =
        parsed?.[SocketParams.callerName] ??
        parsed?.callerName ??
        parsed?.userName ??
        gift?.[SocketParams.callerName] ??
        gift?.callerName ??
        gift?.userName ??
        "";
      const senderImageRaw =
        parsed?.[SocketParams.userImage] ??
        parsed?.userImage ??
        parsed?.senderImage ??
        gift?.[SocketParams.userImage] ??
        gift?.userImage ??
        gift?.senderImage ??
        "";
      const senderAvatar = senderImageRaw ? buildImageUrl(senderImageRaw) : "";
      const sender = senderName
        ? { name: String(senderName), avatarUrl: senderAvatar }
        : null;

      enqueueGiftFromPayload({ gift, giftUrl, sender, giftCount });
      refreshCoinProfile();
    });
  }, [detachLiveListeners, enqueueGiftFromPayload, refreshCoinProfile]);

  const cleanupStreamResources = useCallback(
    async ({ emitLiveEnd = false, waitForSocketFlushMs = 0 } = {}) => {
      if (cleanupInFlightRef.current) {
        return cleanupInFlightRef.current;
      }
      const cleanupPromise = (async () => {
        const socket = getSocketInstance();
        const { liveHistoryId, hostId } = liveSessionRef.current;
        const streamHostId =
          hostId ||
          getStreamHostId() ||
          host?._id ||
          host?.id ||
          user?._id ||
          user?.uid;
        const endPayload =
          emitLiveEnd && liveHistoryId
            ? JSON.stringify({
                [SocketParams.liveHistoryId]: liveHistoryId,
                [SocketParams.hostId]: streamHostId,
              })
            : null;
        const emitLiveEndEvent = (targetSocket) => {
          if (!targetSocket || !endPayload) return;
          try {
            targetSocket.emit(SocketEvents.liveStreamEnd, endPayload);
            // Second emit helps if the first packet races with reconnect/flush timing.
            setTimeout(() => {
              try {
                if (targetSocket.connected) {
                  targetSocket.emit(SocketEvents.liveStreamEnd, endPayload);
                }
              } catch {
                // ignore
              }
            }, 250);
          } catch {
            // ignore emit errors
          }
        };

        if (socket) {
          emitLiveEndEvent(socket);
          detachLiveListeners(socket);
        } else if (emitLiveEnd) {
          // Try reconnect + emit in background, but never block camera/mic teardown.
          ensureSocket()
            .then((reconnectedSocket) => {
              emitLiveEndEvent(reconnectedSocket);
              detachLiveListeners(reconnectedSocket);
            })
            .catch(() => {});
        }

        if (waitForSocketFlushMs > 0) {
          try {
            await new Promise((r) => setTimeout(r, waitForSocketFlushMs));
          } catch {}
        }

        try {
          await destroyAgoraHostLiveClient();
        } catch {
          // ignore cleanup errors
        }
        setVideoTrack(null);
        liveSessionRef.current = { liveHistoryId: null, hostId: null };
        clearGiftOverlayQueue();
        dispatch(clearLiveSession());
      })();

      cleanupInFlightRef.current = cleanupPromise;
      try {
        await cleanupPromise;
      } finally {
        cleanupInFlightRef.current = null;
      }
    },
    [
      dispatch,
      getStreamHostId,
      host?._id,
      host?.id,
      user?._id,
      user?.uid,
      detachLiveListeners,
      clearGiftOverlayQueue,
      ensureSocket,
    ],
  );
  cleanupStreamResourcesRef.current = cleanupStreamResources;

  const handleStart = useCallback(async () => {
    const apiHostId = host?._id || host?.id || host?.hostId;
    if (!apiHostId) return;
    setHasMediaError(false);
    const channel = generateChannelId();
    try {
      const session = await dispatch(
        startHostLiveStream({
          hostId: apiHostId,
          channel,
          agoraUID: 0,
        }),
      ).unwrap();

      const liveHistoryId = session?.liveHistoryId || session?._id;
      const sessionChannel = String(session?.channel || channel);
      const token = session?.token || null;
      liveSessionRef.current = {
        liveHistoryId,
        hostId: getStreamHostId() || apiHostId,
      };

      const appId = resolveAgoraAppId();
      if (!appId) {
        throw new Error("Agora app id not configured");
      }

      await joinAgoraHostLive({
        appId,
        channel: sessionChannel,
        token,
        uid: session?.agoraUid ?? 0,
      });
      await publishHostLiveTracks();

      const socket = await ensureSocket();
      if (socket && liveHistoryId) {
        socket.emit(
          SocketEvents.liveRoomJoin,
          JSON.stringify({ [SocketParams.liveHistoryId]: liveHistoryId }),
        );
        attachLiveListeners(socket, liveHistoryId);
      }

      setPhase("live");
      hasEndedRef.current = false;
    } catch {
      try {
        await destroyAgoraHostLiveClient();
      } catch {
        // ignore rollback cleanup errors
      }
      liveSessionRef.current = { liveHistoryId: null, hostId: null };
      setVideoTrack(null);
      try {
        const { videoTrack: vTrack } = await createHostLiveTracks();
        setVideoTrack(vTrack || null);
        setHasMediaError(!vTrack);
      } catch {
        setHasMediaError(true);
      }
      // The thunk surfaces the error via redux state; nothing else to do here.
    }
  }, [
    dispatch,
    host?._id,
    host?.id,
    host?.hostId,
    getStreamHostId,
    resolveAgoraAppId,
    ensureSocket,
    attachLiveListeners,
  ]);

  const handleToggleVideo = useCallback(async () => {
    const { hostLiveVideoTrack } = getHostLiveLocalTracks();
    if (!hostLiveVideoTrack) return;
    const next = !videoMuted;
    try {
      await hostLiveVideoTrack.setMuted(next);
    } catch {
      // ignore mute errors – UI still reflects intended state
    }
    setVideoMuted(next);
  }, [videoMuted]);

  const handleToggleAudio = useCallback(async () => {
    const { hostLiveAudioTrack } = getHostLiveLocalTracks();
    if (!hostLiveAudioTrack) return;
    const next = !audioMuted;
    try {
      await hostLiveAudioTrack.setMuted(next);
    } catch {
      // ignore mute errors
    }
    setAudioMuted(next);
  }, [audioMuted]);

  const handleSendComment = useCallback(() => {
    const text = commentInput.trim();
    if (!text) return;
    const socket = getSocketInstance();
    const { liveHistoryId, hostId } = liveSessionRef.current;
    if (socket && liveHistoryId) {
      const userName =
        host?.name || user?.name || user?.username || "Host";
      const userImage =
        host?.image ||
        host?.profileImage ||
        user?.profileImage ||
        user?.image ||
        "";
      const payload = {
        [SocketParams.liveHistoryId]: liveHistoryId,
        [SocketParams.userId]: host?._id || user?._id || user?.uid,
        [SocketParams.userName]: userName,
        [SocketParams.userImage]: userImage,
        [SocketParams.commentText]: text,
        [SocketParams.hostId]: hostId,
      };
      socket.emit(
        SocketEvents.liveCommentBroadcast,
        JSON.stringify(payload),
      );
    }
    setCommentInput("");
  }, [commentInput, host, user]);

  const handleEnd = useCallback(async () => {
    if (hasEndedRef.current) {
      router.back();
      return;
    }
    hasEndedRef.current = true;
    await cleanupStreamResources({ emitLiveEnd: true, waitForSocketFlushMs: 450 });
    router.back();
  }, [router, cleanupStreamResources]);

  const handlePreviewBack = useCallback(async () => {
    if (hasEndedRef.current) {
      router.back();
      return;
    }
    hasEndedRef.current = true;
    await cleanupStreamResources();
    router.back();
  }, [router, cleanupStreamResources]);

  // beforeunload + *true* unmount only. Empty deps: cleanup must NOT run when host/user
  // load from Redux (that retriggered the old effect and set hasEndedRef early).
  useEffect(() => {
    const onBeforeUnload = () => {
      if (hasEndedRef.current) return;
      const socket = getSocketInstance();
      const { liveHistoryId, hostId } = liveSessionRef.current;
      const streamHostId = hostId || streamHostIdFromRefs();
      if (socket && liveHistoryId) {
        try {
          socket.emit(
            SocketEvents.liveStreamEnd,
            JSON.stringify({
              [SocketParams.liveHistoryId]: liveHistoryId,
              [SocketParams.hostId]: streamHostId,
            }),
          );
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (!hasEndedRef.current) {
        hasEndedRef.current = true;
        cleanupStreamResourcesRef
          .current?.({
            emitLiveEnd: Boolean(liveSessionRef.current.liveHistoryId),
          })
          .catch(() => {});
      }
    };
  }, []);

  const giftOverlayEnd = useCallback(() => {
    finishCurrentGiftOverlay();
  }, [finishCurrentGiftOverlay]);

  if (phase === "preview") {
    return (
      <HostLiveCameraPreview
        host={host || user}
        videoTrack={videoTrack}
        hasMediaError={hasMediaError}
        starting={starting}
        startError={startError}
        onStart={handleStart}
        onBack={handlePreviewBack}
      />
    );
  }

  return (
    <HostLiveBroadcastView
      host={host || user}
      videoTrack={videoTrack}
      joinerCount={joinerCount}
      comments={comments}
      commentInput={commentInput}
      onCommentInputChange={setCommentInput}
      onSendComment={handleSendComment}
      activeGiftOverlay={activeGiftOverlay}
      onGiftOverlayEnd={giftOverlayEnd}
      videoMuted={videoMuted}
      audioMuted={audioMuted}
      onToggleVideo={handleToggleVideo}
      onToggleAudio={handleToggleAudio}
      onEnd={handleEnd}
    />
  );
};

export default MyStreamClient;
