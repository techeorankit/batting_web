'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/contexts/SocketContext';
import { CallSocketEvents } from '@/lib/socketCallConstants';
import {
  emitCallCancelled,
  emitCallCoinChargedForFakeCall,
  emitCallDisconnected,
  emitCallResponseHandled,
  emitCallRinging,
} from '@/lib/callSocket';
import { ensurePermissions } from '@/lib/mediaPermissions';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import {
  createAgoraCallLocalTracks,
  destroyAgoraCallClient,
  getAgoraCallDeviceLists,
  getCallDevicePrefs,
  getAgoraCallLocalTracks,
  initAgoraCallClient,
  getAgoraCallClient,
  joinAgoraCall,
  publishAgoraCallTracks,
  ensureAgoraCallAudioPublished,
  setCallDevicePrefs,
  switchAgoraCallCamera,
  switchAgoraCallMicrophone,
} from '@/lib/agoraService';
import { resolveHostCallCharges, resolveHostDisplay, resolveMyHostId } from '@/lib/resolveMyHostId';
import { fetchHostInfo } from '@/store/slices/hostProfileSlice';
import { useT } from '@/lib/translate';

const CallContext = createContext(null);

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used within CallProvider');
  return ctx;
}

function safeJson(payload) {
  if (payload == null) return {};
  if (typeof payload === 'string') {
    try {
      return JSON.parse(payload);
    } catch {
      return {};
    }
  }
  if (typeof payload === 'object') return payload;
  return {};
}

function resolveUserDisplay(user) {
  if (!user) return { name: '', image: '' };
  const name = user.name || user.username || user.fullName || user.displayName || '';
  const image = user.profileImage || user.image || user.avatar || '';
  return { name, image };
}

function normalizeAgoraUid(uid) {
  if (uid == null) return null;
  if (typeof uid === 'number') return uid;
  if (typeof uid === 'string') {
    const s = uid.trim();
    if (s.length === 0) return null;
    if (/^\d+$/.test(s)) return Number(s);
    return s;
  }
  return uid;
}

/** Server error acks on callRinging often omit callerId; match our in-flight outgoing ring. */
function isCallRingingResponseForUs(data, selfCallPartyId, stateRef, callDataRef) {
  if (!selfCallPartyId) return false;
  if (data?.callerId && String(data.callerId) === String(selfCallPartyId)) return true;
  const activeCall = callDataRef.current;
  if (stateRef.current !== 'ringing_outgoing' || !activeCall?.callerId) return false;
  return String(activeCall.callerId) === String(selfCallPartyId);
}

/** Incoming call is for this client when we are the receiver (user id or host id). */
function isIncomingCallForMe(data, selfCallPartyId) {
  if (!data || !selfCallPartyId) return false;
  const receiverId = data.receiverId;
  if (!receiverId) return false;
  return String(receiverId) === String(selfCallPartyId);
}

function isActiveCallParty(activeCall, selfCallPartyId) {
  if (!activeCall || !selfCallPartyId) return false;
  if (activeCall.callerId && String(activeCall.callerId) === String(selfCallPartyId)) return true;
  if (activeCall.receiverId && String(activeCall.receiverId) === String(selfCallPartyId)) return true;
  return false;
}

function resolveCallPartyDisplay(callData, selfCallPartyId) {
  if (!callData || !selfCallPartyId) {
    return { senderName: '', senderImage: '', receiverName: '', receiverImage: '' };
  }
  const isMeCaller =
    callData.callerId && String(callData.callerId) === String(selfCallPartyId);
  if (isMeCaller) {
    return {
      senderName: callData.senderName || '',
      senderImage: callData.senderImage || '',
      receiverName: callData.receiverName || '',
      receiverImage: callData.receiverImage || '',
    };
  }
  return {
    senderName: callData.receiverName || '',
    senderImage: callData.receiverImage || '',
    receiverName: callData.senderName || '',
    receiverImage: callData.senderImage || '',
  };
}

function enrichSummaryCallData(data, selfCallPartyId) {
  const merged = { ...(data || {}) };
  if (merged.user || merged.host) return merged;

  const isMeCaller =
    selfCallPartyId && merged.callerId && String(merged.callerId) === String(selfCallPartyId);
  const opponentName = isMeCaller ? merged.receiverName : merged.senderName;
  const opponentImage = isMeCaller ? merged.receiverImage : merged.senderImage;
  if (!opponentName) return merged;

  const opponent = { name: opponentName, image: opponentImage || '' };
  if (merged.callerRole === 'host') {
    if (isMeCaller) merged.user = opponent;
    else merged.host = opponent;
  } else {
    if (isMeCaller) merged.host = opponent;
    else merged.user = opponent;
  }
  return merged;
}

export function CallProvider({ children }) {
  const { subscribeToEvent } = useSocket();
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const user = useSelector((s) => s.auth.user);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const hostProfile = useSelector((s) => s.hostProfile?.host);
  const appSettings = useSelector((s) => s.settings?.appSettings);

  const [state, setState] = useState('idle');
  const [callViewMode, setCallViewMode] = useState('fullscreen');
  const [callData, setCallData] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', type: 'info', actionLabel: '', onAction: null });

  const [localMicMuted, setLocalMicMuted] = useState(false);
  const [localCamMuted, setLocalCamMuted] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [remoteVideoMuted, setRemoteVideoMuted] = useState(false);

  const [devicePrefs, setDevicePrefs] = useState(() => getCallDevicePrefs());
  const [deviceLists, setDeviceLists] = useState({ microphones: [], cameras: [], speakers: [] });
  const [isApplyingDevices, setIsApplyingDevices] = useState(false);
  const [deviceApplyError, setDeviceApplyError] = useState('');

  const startedAtRef = useRef(null);
  const timerRef = useRef(null);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const fakeChargeIntervalRef = useRef(null);
  const fakeStartTimeoutRef = useRef(null);
  const hostAutoCallRingTimeoutRef = useRef(null);

  const pendingActionRef = useRef({ type: null, payload: null });
  const requestedOnLoadRef = useRef(false);
  const stateRef = useRef(state);
  const callDataRef = useRef(callData);
  const lastCallDataRef = useRef(null);

  const userId = user?._id || user?.uid || null;
  const hostId = useMemo(() => resolveMyHostId(profileUser, user), [profileUser, user]);
  const selfCallPartyId = isHost ? hostId : userId;

  const HOST_AUTO_CALL_RING_MS = 30 * 1000;

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    callDataRef.current = callData;
    if (callData) lastCallDataRef.current = callData;
  }, [callData]);

  const refreshDeviceLists = useCallback(async () => {
    try {
      const lists = await getAgoraCallDeviceLists();
      setDeviceLists(lists || { microphones: [], cameras: [], speakers: [] });
    } catch {
      setDeviceLists({ microphones: [], cameras: [], speakers: [] });
    }
  }, []);

  const updateCallDevicePrefs = useCallback((next) => {
    setDevicePrefs((prev) => {
      const merged = {
        micId: typeof next?.micId === 'string' ? next.micId : prev.micId,
        camId: typeof next?.camId === 'string' ? next.camId : prev.camId,
        speakerId: typeof next?.speakerId === 'string' ? next.speakerId : prev.speakerId,
      };
      setCallDevicePrefs(merged);
      return merged;
    });
  }, []);

  const resolveAgoraAppId = useCallback(() => {
    const fromSettings =
      appSettings?.agoraAppId &&
      typeof appSettings.agoraAppId === 'string' &&
      appSettings.agoraAppId.trim().length > 0
        ? appSettings.agoraAppId
        : '';
    const fromEnv =
      process.env.NEXT_PUBLIC_AGORA_APP_ID &&
      typeof process.env.NEXT_PUBLIC_AGORA_APP_ID === 'string' &&
      process.env.NEXT_PUBLIC_AGORA_APP_ID.trim().length > 0
        ? process.env.NEXT_PUBLIC_AGORA_APP_ID
        : '';
    return fromSettings || fromEnv || '';
  }, [appSettings]);

  const startTimer = useCallback(() => {
    startedAtRef.current = Date.now();
    setDurationSeconds(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!startedAtRef.current) return;
      const next = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
      setDurationSeconds(next);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    startedAtRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setDurationSeconds(0);
  }, []);

  const stopFakeChargeInterval = useCallback(() => {
    if (fakeChargeIntervalRef.current) clearInterval(fakeChargeIntervalRef.current);
    fakeChargeIntervalRef.current = null;
  }, []);

  const stopFakeStartTimeout = useCallback(() => {
    if (fakeStartTimeoutRef.current) clearTimeout(fakeStartTimeoutRef.current);
    fakeStartTimeoutRef.current = null;
  }, []);

  const stopHostAutoCallRingTimeout = useCallback(() => {
    if (hostAutoCallRingTimeoutRef.current) clearTimeout(hostAutoCallRingTimeoutRef.current);
    hostAutoCallRingTimeoutRef.current = null;
  }, []);

  const cleanupAgora = useCallback(async () => {
    try {
      await destroyAgoraCallClient();
    } catch {
      // ignore
    }
  }, []);

  const closeToast = useCallback(() => {
    setToast((prev) => ({ ...prev, open: false }));
  }, []);

  const showInsufficientCoinsToast = useCallback((rawPayload) => {
    const data = safeJson(rawPayload);
    const message = data?.message || 'Insufficient coins. Please recharge from wallet to continue.';
    setToast({
      open: true,
      message,
      type: 'error',
      actionLabel: 'Recharge',
      onAction: () => router.push('/wallet'),
    });
  }, [router]);

  const resetCallUi = useCallback(async () => {
    stopTimer();
    stopFakeChargeInterval();
    stopFakeStartTimeout();
    stopHostAutoCallRingTimeout();
    setError(null);
    setCallData(null);
    setCallViewMode('fullscreen');
    setLocalMicMuted(false);
    setLocalCamMuted(false);
    setRemoteAudioMuted(false);
    setRemoteVideoMuted(false);
    setState('idle');
    await cleanupAgora();
  }, [cleanupAgora, stopFakeChargeInterval, stopFakeStartTimeout, stopHostAutoCallRingTimeout, stopTimer]);

  const cancelHostAutoCallIfNoAnswer = useCallback(async () => {
    const currentState = stateRef.current;
    const data = callDataRef.current;
    if (currentState !== 'ringing_outgoing' || !data?.isHostAutoCall) return;

    const payload = {
      callerId: data.callerId,
      receiverId: data.receiverId,
      callId: data.callId,
      callType: data.callType || 'video',
      callMode: data.callMode || 'private',
      callerRole: data.callerRole,
      receiverRole: data.receiverRole,
    };
    emitCallCancelled(payload);
    await resetCallUi();
  }, [resetCallUi]);

  const startHostAutoCallRingTimeout = useCallback(() => {
    stopHostAutoCallRingTimeout();
    hostAutoCallRingTimeoutRef.current = setTimeout(() => {
      hostAutoCallRingTimeoutRef.current = null;
      cancelHostAutoCallIfNoAnswer();
    }, HOST_AUTO_CALL_RING_MS);
  }, [HOST_AUTO_CALL_RING_MS, cancelHostAutoCallIfNoAnswer, stopHostAutoCallRingTimeout]);

  const startCall = useCallback(
    async ({ receiverId, receiverName, receiverImage, callType, hostCharges, isFollow }) => {
      if (!userId || isHost) return;
      if (state !== 'idle') return;

      setError(null);

      const perm = await ensurePermissions(callType);
      if (!perm.ok) {
        pendingActionRef.current = {
          type: 'startCall',
          payload: { receiverId, receiverName, receiverImage, callType, hostCharges, isFollow },
        };
        setState('permission_prompt');
        setError(perm.reason || 'permission_denied');
        return;
      }
      pendingActionRef.current = { type: null, payload: null };

      const { name: senderName, image: senderImage } = resolveUserDisplay(user);
      const channel = `${Date.now()}_${Math.random().toString(16).slice(2)}`;

      const audioCallCharge = hostCharges?.audioCallCharge ?? hostCharges?.audio ?? hostCharges?.audioCallRate ?? 0;
      const videoCallCharge = hostCharges?.videoCallCharge ?? hostCharges?.video ?? hostCharges?.privateCallRate ?? 0;

      const payload = {
        audioCallCharge,
        videoCallCharge,
        callerId: userId,
        receiverId,
        agoraUID: 0,
        channel,
        callType,
        senderName,
        senderImage,
        receiverName,
        receiverImage,
        callerRole: 'user',
        receiverRole: 'host',
        isFollow: !!isFollow,
      };

      setCallData(payload);
      setCallViewMode('fullscreen');
      setState('ringing_outgoing');
      emitCallRinging(payload);
      dispatch(fetchUserProfile());
    },
    [dispatch, isHost, state, user, userId],
  );

  const startHostCall = useCallback(
    async ({ receiverId, receiverName, receiverImage, isFollow }) => {
      if (!hostId || !isHost) return;
      if (state !== 'idle') return;
      if (!receiverId) return;

      setError(null);

      const callType = 'video';
      const perm = await ensurePermissions(callType);
      if (!perm.ok) {
        pendingActionRef.current = {
          type: 'startHostCall',
          payload: { receiverId, receiverName, receiverImage, isFollow },
        };
        setState('permission_prompt');
        setError(perm.reason || 'permission_denied');
        return;
      }
      pendingActionRef.current = { type: null, payload: null };

      let host = hostProfile;
      if (!host && hostId) {
        try {
          const result = await dispatch(fetchHostInfo(hostId)).unwrap();
          host = result?.host ?? null;
        } catch {
          setError('host_profile_missing');
          return;
        }
      }
      if (!host) {
        setError('host_profile_missing');
        return;
      }

      const { name: senderName, image: senderImage } = resolveHostDisplay(host);
      const channel = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      const { audioCallCharge, videoCallCharge } = resolveHostCallCharges(host);

      const payload = {
        audioCallCharge,
        videoCallCharge,
        callerId: hostId,
        receiverId,
        agoraUID: 0,
        channel,
        callType,
        senderName,
        senderImage,
        receiverName,
        receiverImage,
        callerRole: 'host',
        receiverRole: 'user',
        isFollow: !!isFollow,
        isHostAutoCall: true,
      };

      setCallData(payload);
      setCallViewMode('fullscreen');
      setState('ringing_outgoing');
      emitCallRinging(payload);
      startHostAutoCallRingTimeout();
    },
    [dispatch, hostId, hostProfile, isHost, startHostAutoCallRingTimeout, state],
  );

  const startFakeCall = useCallback(
    async ({ receiverId, receiverName, receiverImage, callType, fakeVideos }) => {
      if (!userId || isHost) return;
      if (state !== 'idle') return;
      if (!receiverId) return;

      setError(null);
      stopFakeChargeInterval();

      if (callType === 'video') {
        const perm = await ensurePermissions('video');
        if (!perm.ok) {
          pendingActionRef.current = {
            type: 'startFakeCall',
            payload: { receiverId, receiverName, receiverImage, callType, fakeVideos },
          };
          setState('permission_prompt');
          setError(perm.reason || 'permission_denied');
          return;
        }
      }
      pendingActionRef.current = { type: null, payload: null };

      const { name: senderName, image: senderImage } = resolveUserDisplay(user);
      const list = Array.isArray(fakeVideos) ? fakeVideos.filter(Boolean) : [];
      const fakeMediaUrl = list.length > 0 ? list[Math.floor(Math.random() * list.length)] : '';

      const payload = {
        callerId: userId,
        receiverId,
        callType: callType || 'video',
        callMode: 'private',
        senderName,
        senderImage,
        receiverName,
        receiverImage,
        callerRole: 'user',
        receiverRole: 'host',
        isFake: true,
        fakeMediaUrl,
      };

      setCallData(payload);
      setCallViewMode('fullscreen');
      setState('ringing_outgoing');

      const charge = () => {
        emitCallCoinChargedForFakeCall({
          callerId: userId,
          receiverId,
          callType: callType || 'video',
          callMode: 'private',
        });
        dispatch(fetchUserProfile());
      };

      stopFakeStartTimeout();
      fakeStartTimeoutRef.current = setTimeout(() => {
        setState((prev) => (prev === 'ringing_outgoing' ? 'fake_in_call' : prev));
        startTimer();
        charge();
        fakeChargeIntervalRef.current = setInterval(charge, 60 * 1000);
      }, 1500);
    },
    [dispatch, isHost, startTimer, state, stopFakeChargeInterval, stopFakeStartTimeout, user, userId],
  );

  const declineIncomingCall = useCallback(async () => {
    if (state !== 'incoming' || !callData) return;
    const payload = {
      callerId: callData.callerId,
      receiverId: callData.receiverId,
      callId: callData.callId,
      isAccept: false,
      callType: callData.callType,
      callMode: callData.callMode,
      receiverImage: callData.receiverImage,
      receiverName: callData.receiverName,
      senderImage: callData.senderImage,
      senderName: callData.senderName,
      token: callData.token,
      channel: callData.channel,
      gender: callData.gender,
      callerUniqueId: callData.callerUniqueId,
      receiverUniqueId: callData.receiverUniqueId,
      callerRole: callData.callerRole,
      receiverRole: callData.receiverRole,
      audioCallCharge: callData.audioCallCharge,
      videoCallCharge: callData.videoCallCharge,
      isFollow: callData.isFollow,
    };
    emitCallResponseHandled(payload);
    await resetCallUi();
  }, [callData, resetCallUi, state]);

  const acceptIncomingCallInternal = useCallback(async (data) => {
    if (!data) return;

    const perm = await ensurePermissions(data.callType);
    if (!perm.ok) {
      pendingActionRef.current = { type: 'acceptIncoming', payload: data };
      setState('permission_prompt');
      setError(perm.reason || 'permission_denied');
      return;
    }
    pendingActionRef.current = { type: null, payload: null };

    const payload = {
      callerId: data.callerId,
      receiverId: data.receiverId,
      callId: data.callId,
      isAccept: true,
      callType: data.callType,
      callMode: data.callMode,
      receiverImage: data.receiverImage,
      receiverName: data.receiverName,
      senderImage: data.senderImage,
      senderName: data.senderName,
      token: data.token,
      channel: data.channel,
      gender: data.gender,
      callerUniqueId: data.callerUniqueId,
      receiverUniqueId: data.receiverUniqueId,
      callerRole: data.callerRole,
      receiverRole: data.receiverRole,
      audioCallCharge: data.audioCallCharge,
      videoCallCharge: data.videoCallCharge,
      isFollow: data.isFollow,
    };

    setCallViewMode('fullscreen');
    setState('connecting');
    emitCallResponseHandled(payload);
  }, []);

  const acceptIncomingCall = useCallback(async () => {
    if (state !== 'incoming' || !callData) return;
    await acceptIncomingCallInternal(callData);
  }, [acceptIncomingCallInternal, callData, state]);

  const endCall = useCallback(async () => {
    if (!callData) {
      await resetCallUi();
      return;
    }
    if (callData?.isFake) {
      await resetCallUi();
      return;
    }
    const { senderName, senderImage, receiverName, receiverImage } = resolveCallPartyDisplay(
      callData,
      selfCallPartyId,
    );
    const payload = {
      callerId: callData.callerId,
      receiverId: callData.receiverId,
      callId: callData.callId,
      callType: callData.callType || 'video',
      callMode: callData.callMode || 'private',
      callerRole: callData.callerRole,
      receiverRole: callData.receiverRole,
      senderName,
      senderImage,
      receiverName,
      receiverImage,
    };
    if (state === 'in_call') {
      emitCallDisconnected(payload);
    } else {
      emitCallCancelled(payload);
    }
    await resetCallUi();
  }, [callData, resetCallUi, selfCallPartyId, state]);

  const joinAndStartAgora = useCallback(
    async (data) => {
      const appId = resolveAgoraAppId();
      if (!appId || !data?.channel) {
        setError('missing_agora_config');
        setState('idle');
        return;
      }

      setError(null);
      setCallViewMode('fullscreen');
      setState('connecting');

      try {
        const isCaller =
          selfCallPartyId && data?.callerId && String(selfCallPartyId) === String(data.callerId);
        const isReceiver =
          selfCallPartyId && data?.receiverId && String(selfCallPartyId) === String(data.receiverId);
        const rawUid = isCaller ? data?.callerUniqueId : isReceiver ? data?.receiverUniqueId : (data?.receiverUniqueId ?? data?.callerUniqueId ?? null);
        const uid = normalizeAgoraUid(rawUid);
        await initAgoraCallClient();
        await joinAgoraCall({ appId, channel: data.channel, token: data.token, uid });

        const { audioTrack, videoTrack } = await createAgoraCallLocalTracks(data.callType, {
          micId: devicePrefs?.micId || '',
          camId: devicePrefs?.camId || '',
        });

        // Ensure local mic/video tracks are enabled when starting the call.
        try {
          if (audioTrack?.setEnabled) await audioTrack.setEnabled(true);
          if (data.callType === 'video' && videoTrack?.setEnabled) await videoTrack.setEnabled(true);
          setLocalMicMuted(false);
          setLocalCamMuted(false);
        } catch {
          // ignore
        }

        await publishAgoraCallTracks({ audioTrack, videoTrack });

        if (data.callType === 'audio') {
          try {
            const res = await ensureAgoraCallAudioPublished();
            if (!res?.ok) {
              console.warn('Call/Agora: audio publish verify failed', res);
            } else if (res?.didPublish) {
              console.log('Call/Agora: republished local audio track');
            }
          } catch (e2) {
            console.warn('Call/Agora: audio publish verify threw', e2);
          }
        }

        startTimer();
        setState('in_call');
      } catch (e) {
        // If we fail to start tracks (e.g. NOT_READABLE mic), keep overlay open so user can pick another device.
        setError('call_media_failed');
        setState('permission_prompt');
        await cleanupAgora();
      }
    },
    [cleanupAgora, devicePrefs, resolveAgoraAppId, selfCallPartyId, startTimer],
  );

  const applyDevicePrefsInCall = useCallback(async () => {
    if (state !== 'in_call') return false;
    if (isApplyingDevices) return false;
    setDeviceApplyError('');
    setIsApplyingDevices(true);

    const micId = devicePrefs?.micId || '';
    const camId = devicePrefs?.camId || '';
    let ok = true;
    let firstError = '';

    try {
      if (micId) {
        try {
          const res = await switchAgoraCallMicrophone(micId);
          if (!res?.ok) {
            ok = false;
            firstError = res?.userMessage || "Couldn't switch microphone. Please try again.";
          }
        } catch {
          ok = false;
          firstError = "Couldn't switch microphone. Please try again.";
        }
      }

      if (camId) {
        try {
          const res = await switchAgoraCallCamera(camId);
          if (!res?.ok) {
            ok = false;
            if (!firstError) firstError = res?.userMessage || "Couldn't switch camera. Please try again.";
          }
        } catch {
          ok = false;
          if (!firstError) firstError = "Couldn't switch camera. Please try again.";
        }
      }

      try {
        const { localAudioTrack: at, localVideoTrack: vt } = getAgoraCallLocalTracks();
        if (at && localMicMuted) await at.setEnabled(false);
        if (vt && localCamMuted) await vt.setEnabled(false);
      } catch {
        // ignore
      }
    } finally {
      setIsApplyingDevices(false);
      if (firstError) setDeviceApplyError(firstError);
    }

    return ok;
  }, [devicePrefs?.camId, devicePrefs?.micId, isApplyingDevices, localCamMuted, localMicMuted, state]);

  const toggleMic = useCallback(async () => {
    const { localAudioTrack: t } = getAgoraCallLocalTracks();
    if (!t) return;
    const next = !localMicMuted;
    try {
      await t.setEnabled(!next);
      setLocalMicMuted(next);
    } catch {
      // ignore
    }
  }, [localMicMuted]);

  const toggleCamera = useCallback(async () => {
    const { localVideoTrack: t } = getAgoraCallLocalTracks();
    if (!t) return;
    const next = !localCamMuted;
    try {
      await t.setEnabled(!next);
      setLocalCamMuted(next);
    } catch {
      // ignore
    }
  }, [localCamMuted]);

  const requestPermissions = useCallback(async () => {
    const next = pendingActionRef.current;
    if (!next || !next.type) return;
    if (next.type === 'startCall') {
      await startCall(next.payload || {});
      return;
    }
    if (next.type === 'startHostCall') {
      await startHostCall(next.payload || {});
      return;
    }
    if (next.type === 'startFakeCall') {
      await startFakeCall(next.payload || {});
      return;
    }
    if (next.type === 'acceptIncoming') {
      await acceptIncomingCallInternal(next.payload || null);
    }
  }, [acceptIncomingCallInternal, startCall, startFakeCall, startHostCall]);

  const retryStartCallMedia = useCallback(async () => {
    if (!callData) return;
    if (state !== 'permission_prompt') return;
    if (error !== 'call_media_failed') return;
    await joinAndStartAgora(callData);
  }, [callData, error, joinAndStartAgora, state]);

  // Socket listeners
  useEffect(() => {
    if (!subscribeToEvent) return;

    const offRingingResponse = subscribeToEvent(CallSocketEvents.callRinging, async (payload) => {
      const data = safeJson(payload);
      const isBusy = data?.isBusy === true;
      const isOffline = data?.isOnline === false;
      if (!isBusy && !isOffline) return;

      if (!isCallRingingResponseForUs(data, selfCallPartyId, stateRef, callDataRef)) return;

      const message =
        data?.message ||
        (isBusy ? 'Receiver is busy with another call.' : 'Receiver is not online.');
      setToast({
        open: true,
        message,
        type: 'error',
        actionLabel: '',
        onAction: null,
      });
      await resetCallUi();
    });

    const offConnected = subscribeToEvent(CallSocketEvents.callConnected, (payload) => {
      const data = safeJson(payload);
      const isMeCaller =
        selfCallPartyId && data?.callerId && String(selfCallPartyId) === String(data.callerId);
      if (!isMeCaller) return;
      const callId = data.callId ?? data.callid ?? data.callID ?? null;
      if (callId) {
        setCallData((prev) => (prev ? { ...prev, callId } : prev));
      }
    });

    const offCancelled = subscribeToEvent(CallSocketEvents.callCancelled, async (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? null;
      const activeCall = callDataRef.current;
      if (activeCall?.callId && cid && String(cid) !== String(activeCall.callId)) return;

      const currentState = stateRef.current;
      if (currentState === 'incoming' && isIncomingCallForMe(data, selfCallPartyId)) {
        await resetCallUi();
        return;
      }

      if (isActiveCallParty(activeCall, selfCallPartyId)) {
        await resetCallUi();
      }
    });

    const offIncoming = subscribeToEvent(CallSocketEvents.callIncoming, (payload) => {
      const data = safeJson(payload);
      if (!isIncomingCallForMe(data, selfCallPartyId)) return;
      if (stateRef.current !== 'idle') return;

      const callId = data.callId ?? data.callid ?? data.callID ?? null;
      const senderName = data.senderName ?? data.callerName ?? data.caller?.name ?? '';
      const senderImage = data.senderImage ?? data.callerImage ?? data.caller?.image ?? '';

      const normalized = {
        ...data,
        callId,
        senderName,
        senderImage,
      };
      setError(null);
      setCallData(normalized);
      setCallViewMode('fullscreen');
      setState('incoming');
    });

    const offRejected = subscribeToEvent(CallSocketEvents.callRejected, (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? null;
      const isMeCaller =
        selfCallPartyId && data?.callerId && String(selfCallPartyId) === String(data.callerId);
      if (!isMeCaller) return;
      if (cid && callData?.callId && String(cid) !== String(callData.callId)) return;
      setToast({
        open: true,
        message: data?.message || (profileUser?.isHost ? t('user_call_declined') : t('host_call_declined')),
        type: 'error',
        actionLabel: '',
        onAction: null,
      });
      resetCallUi();
    });

    const offFinished = subscribeToEvent(CallSocketEvents.callFinished, async (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? data.callID ?? null;
      if (callData?.callId && cid && String(cid) !== String(callData.callId)) return;
      await resetCallUi();
    });

    const offAnswered = subscribeToEvent(CallSocketEvents.callAnswerReceived, async (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? null;
      const activeCall = callDataRef.current;
      if (activeCall?.callId && cid && String(cid) !== String(activeCall.callId)) return;
      if (!isActiveCallParty(activeCall, selfCallPartyId) && !isActiveCallParty(data, selfCallPartyId)) return;

      stopHostAutoCallRingTimeout();
      const merged = { ...(activeCall || {}), ...data };
      setCallData(merged);
      await joinAndStartAgora(merged);
    });

    const offDisconnected = subscribeToEvent(CallSocketEvents.callDisconnected, async (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? null;
      if (callData?.callId && cid && String(cid) !== String(callData.callId)) return;
      await resetCallUi();
    });

    const offSummary = subscribeToEvent(CallSocketEvents.callEndedSummary, async (payload) => {
      const data = safeJson(payload);
      const cid = data.callId ?? data.callid ?? null;
      if (callData?.callId && cid && String(cid) !== String(callData.callId)) return;
      if (isHost) {
        await resetCallUi();
        return;
      }
      const enriched = enrichSummaryCallData(data, selfCallPartyId);
      setCallData((prev) => {
        const base = prev || lastCallDataRef.current || {};
        return enrichSummaryCallData({ ...base, ...enriched }, selfCallPartyId);
      });
      setState('ended_summary_placeholder');
      stopTimer();
      setLocalMicMuted(false);
      setLocalCamMuted(false);
      setRemoteAudioMuted(false);
      setRemoteVideoMuted(false);
      await cleanupAgora();
    });

    const offInsufficientCoins = subscribeToEvent(CallSocketEvents.insufficientCoins, (payload) => {
      const data = safeJson(payload);
      const isMeCaller =
        selfCallPartyId && data?.callerId && String(selfCallPartyId) === String(data.callerId);
      const isMeReceiver =
        selfCallPartyId && data?.receiverId && String(selfCallPartyId) === String(data.receiverId);
      if (!isMeCaller && !isMeReceiver) return;
      showInsufficientCoinsToast(payload);
      resetCallUi();
    });

    return () => {
      offRingingResponse?.();
      offConnected?.();
      offCancelled?.();
      offIncoming?.();
      offRejected?.();
      offFinished?.();
      offAnswered?.();
      offDisconnected?.();
      offSummary?.();
      offInsufficientCoins?.();
    };
  }, [
    callData,
    cleanupAgora,
    joinAndStartAgora,
    resetCallUi,
    showInsufficientCoinsToast,
    selfCallPartyId,
    stopHostAutoCallRingTimeout,
    stopTimer,
    subscribeToEvent,
  ]);

  // Agora remote events (mute indicators + remote presence)
  useEffect(() => {
    if (state !== 'in_call' && state !== 'connecting') return;
    let cancelled = false;

    (async () => {
      const client = await initAgoraCallClient();
      if (!client || cancelled) return;

      const onUserPublished = async (agoraUser, mediaType) => {
        if (cancelled) return;
        try {
          await client.subscribe(agoraUser, mediaType);
          if (mediaType === 'audio') {
            setRemoteAudioMuted(false);
            try {
              agoraUser.audioTrack?.play?.();
            } catch {}
          }
          if (mediaType === 'video') {
            setRemoteVideoMuted(false);
          }
        } catch {
          // ignore
        }
      };

      const onUserUnpublished = (agoraUser, mediaType) => {
        if (mediaType === 'audio') setRemoteAudioMuted(true);
        if (mediaType === 'video') setRemoteVideoMuted(true);
      };

      const onUserInfoUpdated = (uid, msg) => {
        // Agora Web SDK emits 'mute-audio'/'unmute-audio' and 'mute-video'/'unmute-video'
        if (!msg) return;
        if (msg === 'mute-audio') setRemoteAudioMuted(true);
        if (msg === 'unmute-audio') setRemoteAudioMuted(false);
        if (msg === 'mute-video') setRemoteVideoMuted(true);
        if (msg === 'unmute-video') setRemoteVideoMuted(false);
      };

      client.on('user-published', onUserPublished);
      client.on('user-unpublished', onUserUnpublished);
      client.on('user-info-updated', onUserInfoUpdated);

      return () => {
        try {
          client.off('user-published', onUserPublished);
          client.off('user-unpublished', onUserUnpublished);
          client.off('user-info-updated', onUserInfoUpdated);
        } catch {}
      };
    })();

    return () => {
      cancelled = true;
    };
  }, [state]);

  useEffect(() => {
    return () => {
      stopFakeStartTimeout();
      stopHostAutoCallRingTimeout();
      stopTimer();
      cleanupAgora();
    };
  }, [cleanupAgora, stopFakeStartTimeout, stopHostAutoCallRingTimeout, stopTimer]);

  const value = useMemo(
    () => ({
      state,
      callViewMode,
      callData,
      error,
      toast,
      durationSeconds,
      localMicMuted,
      localCamMuted,
      remoteAudioMuted,
      remoteVideoMuted,
      devicePrefs,
      deviceLists,
      isApplyingDevices,
      deviceApplyError,
      startCall,
      startFakeCall,
      startHostCall,
      acceptIncomingCall,
      declineIncomingCall,
      endCall,
      toggleMic,
      toggleCamera,
      requestPermissions,
      resetCallUi,
      refreshDeviceLists,
      updateCallDevicePrefs,
      applyDevicePrefsInCall,
      retryStartCallMedia,
      closeToast,
      setCallViewMode,
      isHost,
    }),
    [
      acceptIncomingCall,
      callData,
      callViewMode,
      closeToast,
      declineIncomingCall,
      durationSeconds,
      deviceLists,
      devicePrefs,
      endCall,
      error,
      isHost,
      isApplyingDevices,
      localCamMuted,
      localMicMuted,
      remoteAudioMuted,
      remoteVideoMuted,
      deviceApplyError,
      applyDevicePrefsInCall,
      refreshDeviceLists,
      resetCallUi,
      retryStartCallMedia,
      startFakeCall,
      startHostCall,
      startCall,
      state,
      setCallViewMode,
      toast,
      toggleCamera,
      toggleMic,
      updateCallDevicePrefs,
      requestPermissions,
    ],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

