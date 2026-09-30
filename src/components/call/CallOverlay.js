'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PhoneOff, Video, Mic, MicOff, VideoOff, X, Maximize2, Minimize2, Camera, CameraOff, ArrowRightLeft } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useCall } from '@/contexts/CallContext';
import { buildImageUrl } from '@/lib/api';
import { resolveMyHostId } from '@/lib/resolveMyHostId';
import { playLocalCallVideo, playRemoteCallVideo } from '@/lib/callVideoPlayback';
import { getAgoraCallClient, getAgoraCallLocalTracks } from '@/lib/agoraService';
import FeedbackSnackbar from '@/components/FeedbackSnackbar';
import IncomingCallToast from '@/components/call/IncomingCallToast';
import VideoCallStage from '@/components/call/VideoCallStage';
import FakeVideoCallStage from '@/components/call/FakeVideoCallStage';

function ImageWithFallback({ src, alt, className, ...rest }) {
  return (
    <img
      src={src || '/images/noData.png'}
      alt={alt}
      className={className}
      onError={(e) => {
        try {
          e.currentTarget.src = '/images/noData.png';
        } catch {}
      }}
      {...rest}
    />
  );
}

function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatDurationStringMaybe(value, fallbackSeconds) {
  if (typeof value === 'string' && value.trim()) return value.trim();
  return formatDuration(fallbackSeconds);
}

const PIP_WIDTH = 160;
const PIP_HEIGHT = 284;
const FULLSCREEN_PIP_WIDTH = 132;
const FULLSCREEN_PIP_HEIGHT = 224;
const AUDIO_PIP_WIDTH = 280;
const AUDIO_PIP_HEIGHT = 118;
const PIP_EDGE = 8;

function getPipViewport() {
  if (typeof window === 'undefined') {
    return { width: 0, height: 0, offsetLeft: 0, offsetTop: 0 };
  }
  const vv = window.visualViewport;
  return {
    width: vv?.width ?? window.innerWidth,
    height: vv?.height ?? window.innerHeight,
    offsetLeft: vv?.offsetLeft ?? 0,
    offsetTop: vv?.offsetTop ?? 0,
  };
}

function getPipBounds(width = PIP_WIDTH, height = PIP_HEIGHT) {
  const { width: viewportWidth, height: viewportHeight, offsetLeft, offsetTop } = getPipViewport();
  if (!viewportWidth || !viewportHeight) {
    return {
      minX: PIP_EDGE,
      minY: PIP_EDGE,
      maxX: PIP_EDGE,
      maxY: PIP_EDGE,
    };
  }
  const minX = offsetLeft + PIP_EDGE;
  const minY = offsetTop + PIP_EDGE;
  const maxX = Math.max(minX, offsetLeft + viewportWidth - width - PIP_EDGE);
  const maxY = Math.max(minY, offsetTop + viewportHeight - height - PIP_EDGE);
  return { minX, minY, maxX, maxY };
}

function clampPipPosition(x, y, width = PIP_WIDTH, height = PIP_HEIGHT) {
  const b = getPipBounds(width, height);
  return {
    x: Math.min(Math.max(b.minX, x), b.maxX),
    y: Math.min(Math.max(b.minY, y), b.maxY),
  };
}

function getDefaultPipPosition(width = PIP_WIDTH, height = PIP_HEIGHT) {
  const b = getPipBounds(width, height);
  return { x: b.maxX, y: b.maxY };
}

export default function CallOverlay() {
  const user = useSelector((s) => s.auth.user);
  const userId = user?._id || user?.uid || null;
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const hostId = useMemo(() => resolveMyHostId(profileUser, user), [profileUser, user]);
  const selfCallPartyId = isHost ? hostId : userId;
  const {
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
  } = useCall();

  const isVisible = state !== 'idle';
  const callType = callData?.callType || 'video';
  const isVideo = callType === 'video';
  const isFake = callData?.isFake === true;
  const isFakeInCall = state === 'fake_in_call';
  const isInCallState = state === 'in_call' || state === 'fake_in_call';
  const isMiniMode = callViewMode === 'mini';
  const showMiniVideo = isInCallState && isVideo && isMiniMode;
  const showMiniAudio = isInCallState && !isVideo && isMiniMode;
  const title = useMemo(() => {
    if (isFakeInCall) return isVideo ? 'Video call' : 'Audio call';
    if (state === 'incoming') return isVideo ? 'Incoming video call' : 'Incoming audio call';
    if (state === 'ringing_outgoing') return isVideo ? 'Calling…' : 'Calling…';
    if (state === 'connecting') return 'Connecting…';
    if (state === 'in_call') return isVideo ? 'Video call' : 'Audio call';
    if (state === 'permission_prompt') return 'Permissions required';
    if (state === 'ended_summary_placeholder') return 'Call ended';
    return '';
  }, [isFakeInCall, isVideo, state]);

  const meName = callData?.senderName || '';
  const meImg = buildImageUrl(callData?.senderImage);

  const isMeCaller =
    selfCallPartyId && callData?.callerId && String(selfCallPartyId) === String(callData.callerId);
  const otherName = isMeCaller
    ? callData?.receiverName || ''
    : callData?.senderName || callData?.callerName || callData?.caller?.name || '';
  const otherImg = buildImageUrl(
    isMeCaller ? callData?.receiverImage : callData?.senderImage || callData?.callerImage || callData?.caller?.image,
  );

  const primaryVideoRef = useRef(null);
  const secondaryVideoRef = useRef(null);
  const remoteAudioElRef = useRef(null);
  const [deviceSettingsOpen, setDeviceSettingsOpen] = useState(false);
  const canSelectSpeaker = typeof HTMLMediaElement !== 'undefined' && typeof HTMLMediaElement.prototype?.setSinkId === 'function';
  const [isRemotePrimary, setIsRemotePrimary] = useState(true);
  const [pipPosition, setPipPosition] = useState(() => getDefaultPipPosition());
  const pipPositionRef = useRef(pipPosition);
  const pipSizeRef = useRef({ width: PIP_WIDTH, height: PIP_HEIGHT });
  const dragStateRef = useRef({ active: false, offsetX: 0, offsetY: 0, moved: false, target: null });
  const videoSessionKey = isInCallState && isVideo
    ? String(callData?.callId || callData?.channel || `${callData?.callerId || ''}_${callData?.receiverId || ''}`)
    : '';

  const fakeLocalVideoElRef = useRef(null);
  const fakeRemoteVideoElRef = useRef(null);
  const fakeRemoteAudioElRef = useRef(null);
  const fakeStreamRef = useRef(null);
  const [fakeLocalMicMuted, setFakeLocalMicMuted] = useState(false);
  const [fakeLocalCamMuted, setFakeLocalCamMuted] = useState(false);
  const safeTopStyle = { top: 'calc(env(safe-area-inset-top, 0px) + 1rem)' };
  const safeBottomStyle = { bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' };
  const callControlsWrapClass = 'rounded-full border border-white/15 bg-black/45 px-4 py-2 shadow-xl backdrop-blur-md';
  const callControlButtonClass = 'rounded-full bg-white p-3 text-neutral-900 hover:bg-white/90 transition-colors cursor-pointer';
  const callMicMutedButtonClass = 'rounded-full bg-red-500/85 p-3 text-white hover:bg-red-500 transition-colors cursor-pointer';
  const miniCallControlButtonClass = 'rounded-full bg-white p-2 text-neutral-900 hover:bg-white/90 transition-colors cursor-pointer';
  const miniCallMicMutedButtonClass = 'rounded-full bg-red-500/85 p-2 text-white hover:bg-red-500 transition-colors cursor-pointer';
  const callEndButtonClass = 'rounded-full bg-red-500 p-3 text-white hover:bg-red-600 transition-colors cursor-pointer';
  const [viewTransition, setViewTransition] = useState({ active: false, from: 'fullscreen', to: 'fullscreen', phase: 'idle' });
  const prevViewModeRef = useRef(callViewMode);
  const activePipSize = useMemo(() => {
    if (!isVideo) return { width: AUDIO_PIP_WIDTH, height: AUDIO_PIP_HEIGHT };
    if (isMiniMode) return { width: PIP_WIDTH, height: PIP_HEIGHT };
    if (state === 'in_call' && !isFakeInCall) return { width: FULLSCREEN_PIP_WIDTH, height: FULLSCREEN_PIP_HEIGHT };
    if (state === 'fake_in_call') return { width: FULLSCREEN_PIP_WIDTH, height: FULLSCREEN_PIP_HEIGHT };
    return { width: PIP_WIDTH, height: PIP_HEIGHT };
  }, [isFakeInCall, isMiniMode, isVideo, state]);

  const syncFakeTrackMuteState = useCallback((stream, micMuted, camMuted) => {
    if (!stream) return;
    try {
      const audioTracks = stream.getAudioTracks?.() || [];
      for (const track of audioTracks) track.enabled = !micMuted;
    } catch {}
    try {
      const videoTracks = stream.getVideoTracks?.() || [];
      for (const track of videoTracks) track.enabled = !camMuted;
    } catch {}
  }, []);

  const handleToggleFakeMic = useCallback(() => {
    setFakeLocalMicMuted((prev) => {
      const next = !prev;
      syncFakeTrackMuteState(fakeStreamRef.current, next, fakeLocalCamMuted);
      return next;
    });
  }, [fakeLocalCamMuted, syncFakeTrackMuteState]);

  const handleToggleFakeCamera = useCallback(() => {
    setFakeLocalCamMuted((prev) => {
      const next = !prev;
      syncFakeTrackMuteState(fakeStreamRef.current, fakeLocalMicMuted, next);
      return next;
    });
  }, [fakeLocalMicMuted, syncFakeTrackMuteState]);

  const activeLocalMicMuted = isFakeInCall && !isVideo ? fakeLocalMicMuted : localMicMuted;
  const handleActiveToggleMic = isFakeInCall && !isVideo ? handleToggleFakeMic : toggleMic;

  useEffect(() => {
    if (!isVisible) return;
    if (!isFakeInCall) return;
    if (!isVideo) return;

    let cancelled = false;
    const localVideoEl = fakeLocalVideoElRef.current;
    (async () => {
      try {
        if (fakeStreamRef.current) {
          try {
            fakeStreamRef.current.getTracks?.().forEach((t) => t.stop());
          } catch {}
          fakeStreamRef.current = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) {
          try {
            stream.getTracks().forEach((t) => t.stop());
          } catch {}
          return;
        }
        fakeStreamRef.current = stream;
        syncFakeTrackMuteState(stream, fakeLocalMicMuted, fakeLocalCamMuted);
        if (localVideoEl) {
          localVideoEl.srcObject = stream;
          localVideoEl.muted = true;
          await localVideoEl.play?.();
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
      if (localVideoEl) {
        try {
          localVideoEl.srcObject = null;
        } catch {}
      }
      if (fakeStreamRef.current) {
        try {
          fakeStreamRef.current.getTracks?.().forEach((t) => t.stop());
        } catch {}
        fakeStreamRef.current = null;
      }
    };
  }, [callViewMode, fakeLocalCamMuted, fakeLocalMicMuted, isFakeInCall, isVideo, isVisible, syncFakeTrackMuteState]);

  useEffect(() => {
    if (!fakeStreamRef.current) return;
    syncFakeTrackMuteState(fakeStreamRef.current, fakeLocalMicMuted, fakeLocalCamMuted);
  }, [fakeLocalCamMuted, fakeLocalMicMuted, syncFakeTrackMuteState]);

  useEffect(() => {
    if (!isVisible) return;
    if (!isFakeInCall) return;
    if (!isVideo) return;
    if (!fakeRemoteVideoElRef.current) return;
    const el = fakeRemoteVideoElRef.current;
    const src = callData?.fakeMediaUrl ? buildImageUrl(callData.fakeMediaUrl) : '';
    if (!src) return;
    try {
      el.src = src;
      el.loop = true;
      el.autoplay = true;
      el.playsInline = true;
      el.controls = false;
      el.muted = true;
      el.play?.();
    } catch {}
  }, [callData?.fakeMediaUrl, callViewMode, isFakeInCall, isVideo, isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    if (!isFakeInCall) return;
    if (isVideo) return;
    if (!fakeRemoteAudioElRef.current) return;
    const el = fakeRemoteAudioElRef.current;
    const src = callData?.fakeMediaUrl ? buildImageUrl(callData.fakeMediaUrl) : '';
    if (!src) return;
    try {
      el.src = src;
      el.loop = true;
      el.autoplay = true;
      el.playsInline = true;
      el.controls = false;
      el.muted = false;
      el.play?.();
    } catch {}
  }, [callData?.fakeMediaUrl, isFakeInCall, isVideo, isVisible]);

  useEffect(() => {
    const onPointerMove = (event) => {
      const current = dragStateRef.current;
      if (!current.active) return;
      const nextX = event.clientX - current.offsetX;
      const nextY = event.clientY - current.offsetY;
      const currentSize = pipSizeRef.current;
      const { x, y } = clampPipPosition(nextX, nextY, currentSize.width, currentSize.height);
      const prevPos = pipPositionRef.current;
      if (!current.moved && (Math.abs(nextX - prevPos.x) > 3 || Math.abs(nextY - prevPos.y) > 3)) {
        current.moved = true;
      }
      pipPositionRef.current = { x, y };
      setPipPosition({ x, y });
    };

    const onPointerUp = (event) => {
      const current = dragStateRef.current;
      current.active = false;
      try {
        current.target?.releasePointerCapture?.(event.pointerId);
      } catch {}
      current.target = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    pipSizeRef.current = activePipSize;
    const next = clampPipPosition(
      pipPositionRef.current.x,
      pipPositionRef.current.y,
      activePipSize.width,
      activePipSize.height,
    );
    pipPositionRef.current = next;
    setPipPosition(next);
  }, [activePipSize]);

  useEffect(() => {
    if (!videoSessionKey) return;
    const timeoutId = window.setTimeout(() => {
      const currentSize = pipSizeRef.current;
      const defaultPosition = getDefaultPipPosition(currentSize.width, currentSize.height);
      setIsRemotePrimary(true);
      pipPositionRef.current = defaultPosition;
      setPipPosition(defaultPosition);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [videoSessionKey]);

  useEffect(() => {
    const onReposition = () => {
      const currentSize = pipSizeRef.current;
      const next = clampPipPosition(pipPositionRef.current.x, pipPositionRef.current.y, currentSize.width, currentSize.height);
      pipPositionRef.current = next;
      setPipPosition(next);
    };
    window.addEventListener('resize', onReposition);
    window.visualViewport?.addEventListener('resize', onReposition);
    window.visualViewport?.addEventListener('scroll', onReposition);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.visualViewport?.removeEventListener('resize', onReposition);
      window.visualViewport?.removeEventListener('scroll', onReposition);
    };
  }, []);

  const handleMiniViewPointerDown = (event) => {
    if (event.button !== 0) return;
    const currentPos = pipPositionRef.current;
    dragStateRef.current.active = true;
    dragStateRef.current.moved = false;
    dragStateRef.current.offsetX = event.clientX - currentPos.x;
    dragStateRef.current.offsetY = event.clientY - currentPos.y;
    dragStateRef.current.target = event.currentTarget;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
  };

  const handleSwapViews = () => {
    setIsRemotePrimary((prev) => !prev);
  };

  const handleMiniViewClick = () => {
    if (dragStateRef.current.moved) return;
    handleSwapViews();
  };

  const moveCallToBackground = () => {
    setCallViewMode?.('mini');
  };

  const moveCallToFullscreen = () => {
    setCallViewMode?.('fullscreen');
  };

  useEffect(() => {
    const prevMode = prevViewModeRef.current;
    if (prevMode === callViewMode) return;
    prevViewModeRef.current = callViewMode;
    setViewTransition({ active: true, from: prevMode, to: callViewMode, phase: 'start' });
    const frameId = window.requestAnimationFrame(() => {
      setViewTransition((prev) => ({ ...prev, phase: 'end' }));
    });
    const timeoutId = window.setTimeout(() => {
      setViewTransition({ active: false, from: callViewMode, to: callViewMode, phase: 'idle' });
    }, 360);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
    };
  }, [callViewMode]);

  const getModeTransitionStyle = (mode) => {
    if (!viewTransition.active || viewTransition.to !== mode) {
      return {
        transition: 'transform 350ms ease, opacity 350ms ease',
        transform: 'scale(1)',
        opacity: 1,
      };
    }
    if (viewTransition.phase === 'start') {
      return {
        transition: 'transform 350ms ease, opacity 350ms ease',
        transform: mode === 'mini' ? 'scale(1.15)' : 'scale(0.9)',
        opacity: 0,
      };
    }
    return {
      transition: 'transform 350ms ease, opacity 350ms ease',
      transform: 'scale(1)',
      opacity: 1,
    };
  };

  useEffect(() => {
    if (!isVisible) return;
    if (!isVideo) return;
    if (state !== 'in_call') return;

    const { localVideoTrack } = getAgoraCallLocalTracks();
    const localContainer = isRemotePrimary ? secondaryVideoRef.current : primaryVideoRef.current;
    if (localContainer && localVideoTrack && !localCamMuted) {
      try {
        playLocalCallVideo(localVideoTrack, localContainer);
      } catch {}
    }
  }, [callViewMode, isRemotePrimary, isVideo, isVisible, localCamMuted, state]);

  useEffect(() => {
    if (!deviceSettingsOpen) return;
    refreshDeviceLists?.();
  }, [deviceSettingsOpen, refreshDeviceLists]);

  useEffect(() => {
    if (!isVisible) return;
    if (state !== 'in_call') return;
    if (!remoteAudioElRef.current) return;
    const el = remoteAudioElRef.current;
    const id = devicePrefs?.speakerId || '';
    if (!id) return;
    if (typeof el.setSinkId !== 'function') return;
    (async () => {
      try {
        await el.setSinkId(id);
      } catch {}
    })();
  }, [devicePrefs?.speakerId, isVisible, state]);

  useEffect(() => {
    if (!isVisible) return;
    if (!isVideo) return;
    if (state !== 'in_call') return;

    const client = getAgoraCallClient();
    if (!client) return;

    const playRemoteVideo = async (agoraUser) => {
      const remoteContainer = isRemotePrimary ? primaryVideoRef.current : secondaryVideoRef.current;
      if (!remoteContainer) return;
      if (!agoraUser?.videoTrack) return;
      try {
        playRemoteCallVideo(agoraUser.videoTrack, remoteContainer);
      } catch {}
    };

    const onUserPublished = async (agoraUser, mediaType) => {
      try {
        await client.subscribe(agoraUser, mediaType);
      } catch {}
      if (mediaType === 'video') {
        await playRemoteVideo(agoraUser);
      }
      if (mediaType === 'audio') {
        try {
          if (remoteAudioElRef.current) {
            agoraUser.audioTrack?.play?.(remoteAudioElRef.current);
          } else {
            agoraUser.audioTrack?.play?.();
          }
        } catch {}
      }
    };

    const onUserUnpublished = (agoraUser, mediaType) => {
      const remoteContainer = isRemotePrimary ? primaryVideoRef.current : secondaryVideoRef.current;
      if (mediaType === 'video' && remoteContainer) {
        try {
          remoteContainer.replaceChildren();
        } catch {}
      }
    };

    client.on('user-published', onUserPublished);
    client.on('user-unpublished', onUserUnpublished);

    // If remote already joined/published before this effect, catch up now.
    (async () => {
      try {
        const remotes = client.remoteUsers || [];
        for (const u of remotes) {
          if (!u) continue;
          try {
            await client.subscribe(u, 'audio');
          } catch {}
          if (isVideo) {
            try {
              await client.subscribe(u, 'video');
            } catch {}
          }
          try {
            if (remoteAudioElRef.current) {
              u.audioTrack?.play?.(remoteAudioElRef.current);
            } else {
              u.audioTrack?.play?.();
            }
          } catch {}
          if (isVideo) {
            await playRemoteVideo(u);
          }
        }
      } catch {}
    })();

    return () => {
      try {
        client.off('user-published', onUserPublished);
        client.off('user-unpublished', onUserUnpublished);
      } catch {}
    };
  }, [callViewMode, isRemotePrimary, isVideo, isVisible, state]);

  return (
    <>
      <FeedbackSnackbar
        open={toast.open}
        message={toast.message}
        type={toast.type}
        actionLabel={toast.actionLabel}
        onAction={toast.onAction}
        onClose={closeToast}
      />
      {isVisible && (
        <>
          <audio ref={remoteAudioElRef} className="hidden" />
          <video ref={fakeRemoteAudioElRef} className="hidden" />
        </>
      )}
      {!isVisible ? null : state === 'incoming' ? (
        <IncomingCallToast
          otherImg={otherImg}
          otherName={otherName}
          isVideo={isVideo}
          onDecline={() => declineIncomingCall()}
          onAccept={() => acceptIncomingCall()}
        />
      ) : showMiniVideo && !isFake ? (
        <div
          className="fixed z-[110] w-[160px] h-[284px] rounded-2xl border border-white/15 bg-black/80 overflow-hidden shadow-2xl cursor-pointer touch-none origin-bottom-right"
          style={{ left: `${pipPosition.x}px`, top: `${pipPosition.y}px`, ...getModeTransitionStyle('mini') }}
          onPointerDown={handleMiniViewPointerDown}
          onClick={handleMiniViewClick}
          role="button"
          tabIndex={0}
          aria-label="Mini video call window"
        >
          <div ref={primaryVideoRef} className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-contain" />
          {isRemotePrimary && remoteAudioMuted && (
            <div
              className="pointer-events-none absolute top-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
              aria-hidden
              title="Opponent microphone off"
            >
              <MicOff className="h-3.5 w-3.5" />
            </div>
          )}
          <div className="absolute top-2 right-2 w-14 h-24 rounded-lg border border-white/15 overflow-hidden bg-black/50">
            <div ref={secondaryVideoRef} className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-contain" />
            {!isRemotePrimary && remoteAudioMuted && (
              <div
                className="pointer-events-none absolute top-1 right-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
                aria-hidden
                title="Opponent microphone off"
              >
                <MicOff className="h-3 w-3" />
              </div>
            )}
          </div>
          <div className="absolute left-2 right-2 bottom-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className="rounded-full bg-black/60 p-2 text-white hover:bg-black/75 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                moveCallToFullscreen();
              }}
              aria-label="Restore fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="rounded-full bg-red-500/85 p-2 text-white hover:bg-red-500 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                endCall();
              }}
              aria-label="End call"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : showMiniVideo && isFake ? (
        <div
          className="fixed z-[110] w-[160px] h-[284px] rounded-2xl border border-white/15 bg-black/80 overflow-hidden shadow-2xl touch-none origin-bottom-right"
          style={{ left: `${pipPosition.x}px`, top: `${pipPosition.y}px`, ...getModeTransitionStyle('mini') }}
          onPointerDown={handleMiniViewPointerDown}
          role="button"
          tabIndex={0}
          aria-label="Mini fake video call window"
        >
          <video ref={fakeRemoteVideoElRef} className="w-full h-full object-contain" playsInline />
          <div className="absolute top-2 right-2 w-14 h-24 rounded-lg border border-white/15 overflow-hidden bg-black/50">
            <video
              ref={fakeLocalVideoElRef}
              className="w-full h-full object-cover -scale-x-100"
              playsInline
              autoPlay
              muted
            />
            {fakeLocalCamMuted && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                <VideoOff className="w-3.5 h-3.5 text-white/90" />
              </div>
            )}
          </div>
          <div className="absolute left-2 right-2 bottom-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className={
                fakeLocalMicMuted
                  ? 'rounded-full bg-red-500/85 p-2 text-white hover:bg-red-500 transition-colors cursor-pointer'
                  : 'rounded-full bg-black/60 p-2 text-white hover:bg-black/75 transition-colors cursor-pointer'
              }
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                handleToggleFakeMic();
              }}
              aria-label="Toggle microphone"
            >
              {fakeLocalMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              className="rounded-full bg-black/60 p-2 text-white hover:bg-black/75 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                handleToggleFakeCamera();
              }}
              aria-label="Toggle camera"
            >
              {fakeLocalCamMuted ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              className="rounded-full bg-black/60 p-2 text-white hover:bg-black/75 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                moveCallToFullscreen();
              }}
              aria-label="Restore fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="rounded-full bg-red-500/85 p-2 text-white hover:bg-red-500 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                endCall();
              }}
              aria-label="End call"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : showMiniAudio ? (
        <div
          className="fixed z-[110] w-[280px] rounded-2xl border border-white/15 bg-black/80 px-3 py-2.5 text-white shadow-2xl touch-none origin-bottom-right"
          style={{ left: `${pipPosition.x}px`, top: `${pipPosition.y}px`, ...getModeTransitionStyle('mini') }}
          onPointerDown={handleMiniViewPointerDown}
          role="button"
          tabIndex={0}
          aria-label="Mini audio call card"
        >
          <div className="flex items-center gap-2">
            <div className="relative shrink-0">
              <ImageWithFallback src={otherImg} alt="" className="w-8 h-8 rounded-full object-cover border border-white/20" />
              {!isFakeInCall && remoteAudioMuted && (
                <div
                  className="pointer-events-none absolute -top-0.5 -right-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
                  aria-hidden
                  title="Opponent microphone off"
                >
                  <MicOff className="h-3 w-3" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{otherName || 'Unknown'}</p>
              <p className="text-[10px] text-white/70">{formatDuration(durationSeconds)}</p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-1">
            <button
              type="button"
              className={activeLocalMicMuted ? miniCallMicMutedButtonClass : miniCallControlButtonClass}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                handleActiveToggleMic();
              }}
              aria-label={activeLocalMicMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {activeLocalMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              className="rounded-full bg-white/10 p-2 text-white transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                moveCallToFullscreen();
              }}
              aria-label="Restore fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5 text-white" />
            </button>
            <button
              type="button"
              className="rounded-full bg-red-500/85 p-2 text-white hover:bg-red-500 transition-colors cursor-pointer"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                endCall();
              }}
              aria-label="End call"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : state === 'in_call' && isVideo && !isFakeInCall && !isMiniMode ? (
        <div
          className="fixed inset-0 h-[100dvh] z-[110] origin-bottom-right"
          style={getModeTransitionStyle('fullscreen')}
        >
          <VideoCallStage
            primaryVideoRef={primaryVideoRef}
            secondaryVideoRef={secondaryVideoRef}
            isRemotePrimary={isRemotePrimary}
            remoteVideoMuted={remoteVideoMuted}
            localCamMuted={localCamMuted}
            otherImg={otherImg}
            durationLabel={formatDuration(durationSeconds)}
            pipStyle={{ left: `${pipPosition.x}px`, top: `${pipPosition.y}px` }}
            onMiniPointerDown={handleMiniViewPointerDown}
            onMiniClick={handleMiniViewClick}
            remoteName={otherName || 'Call'}
            remoteAudioMuted={remoteAudioMuted}
          />
          <div style={safeTopStyle} className="absolute left-1/2 -translate-x-1/2 rounded-xl bg-black/45 px-3 py-1.5 text-sm text-white">
            {otherName || meName || 'Call'}
          </div>
          <div style={safeBottomStyle} className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 ${callControlsWrapClass}`}>
            <button
              type="button"
              className={localMicMuted ? callMicMutedButtonClass : callControlButtonClass}
              onClick={() => toggleMic()}
              aria-label="Toggle microphone"
            >
              {localMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              className={callControlButtonClass}
              onClick={() => toggleCamera()}
              aria-label="Toggle camera"
            >
              {localCamMuted ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>
            <button
              type="button"
              className={callControlButtonClass}
              onClick={() => handleSwapViews()}
              aria-label="Swap video views"
            >
              <ArrowRightLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              className={callControlButtonClass}
              onClick={() => moveCallToBackground()}
              aria-label="Move call to background"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              className={callEndButtonClass}
              onClick={() => endCall()}
              aria-label="End call"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : state === 'fake_in_call' && isVideo && !isMiniMode ? (
        <div
          className="fixed inset-0 h-[100dvh] z-[110] origin-bottom-right"
          style={getModeTransitionStyle('fullscreen')}
        >
          <FakeVideoCallStage
            remoteVideoRef={fakeRemoteVideoElRef}
            localVideoRef={fakeLocalVideoElRef}
            durationLabel={formatDuration(durationSeconds)}
            remoteName={otherName || meName || 'Call'}
            remoteBackgroundSrc={otherImg}
            localCamMuted={fakeLocalCamMuted}
            pipStyle={{ left: `${pipPosition.x}px`, top: `${pipPosition.y}px` }}
            onMiniPointerDown={handleMiniViewPointerDown}
          />
          <div style={safeBottomStyle} className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 ${callControlsWrapClass}`}>
            <button
              type="button"
              className={fakeLocalMicMuted ? callMicMutedButtonClass : callControlButtonClass}
              onClick={() => handleToggleFakeMic()}
              aria-label="Toggle microphone"
            >
              {fakeLocalMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              className={callControlButtonClass}
              onClick={() => handleToggleFakeCamera()}
              aria-label="Toggle camera"
            >
              {fakeLocalCamMuted ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>
            <button
              type="button"
              className={callControlButtonClass}
              onClick={() => moveCallToBackground()}
              aria-label="Move call to background"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              className={callEndButtonClass}
              onClick={() => endCall()}
              aria-label="End call"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed inset-0 h-[100dvh] z-[100] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => {
              if (state === 'permission_prompt' || state === 'ended_summary_placeholder') resetCallUi();
            }}
          />

          <div className="relative w-[92vw] max-w-md overflow-hidden rounded-3xl border border-white/10 bg-white/5 text-white shadow-2xl">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm text-white/70">{title}</p>
                <p className="font-semibold truncate">{otherName || meName || 'Call'}</p>
              </div>
              <div className="flex items-center gap-2">
                {state !== 'in_call' && state !== 'fake_in_call' ? (
                  <button
                    type="button"
                    className="glass-2 p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                    onClick={() => {
                      if (state === 'ringing_outgoing' || state === 'connecting') {
                        endCall();
                      } else {
                        resetCallUi();
                      }
                    }}
                    aria-label="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="p-5">
              {isFakeInCall && !isVideo && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center text-center">
                    <div>
                      <div className="relative inline-block">
                        <ImageWithFallback src={otherImg} alt="" className="w-24 h-24 rounded-full object-cover mx-auto border border-white/10" />
                      </div>
                      <p className="mt-3 text-lg font-semibold">{otherName || 'Unknown'}</p>
                      <p className="mt-1 text-sm text-white/70">{formatDuration(durationSeconds)}</p>
                    </div>
                  </div>

                  <div className={`flex items-center justify-center gap-3`}>
                    <button
                      type="button"
                      className={activeLocalMicMuted ? callMicMutedButtonClass : callControlButtonClass}
                      onClick={() => handleActiveToggleMic()}
                      aria-label={activeLocalMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                    >
                      {activeLocalMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>
                    <button
                      type="button"
                      className={callControlButtonClass}
                      onClick={() => moveCallToBackground()}
                      aria-label="Move call to background"
                    >
                      <Maximize2 className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      className={callEndButtonClass}
                      onClick={() => endCall()}
                      aria-label="End call"
                    >
                      <PhoneOff className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
              {(state === 'ringing_outgoing' || state === 'connecting') && (
                <div className="flex flex-col items-center text-center">
                  <div className="relative">
                    <div className="absolute -inset-4 rounded-full bg-white/10 blur-xl animate-pulse" />
                    <ImageWithFallback
                      src={otherImg}
                      alt=""
                      className="relative w-24 h-24 rounded-full object-cover border border-white/15"
                    />
                  </div>
                  <p className="mt-3 text-lg font-semibold">{otherName || 'Unknown'}</p>
                  <p className="mt-1 text-sm text-white/70">{state === 'connecting' ? 'Starting call…' : 'Ringing…'}</p>
                  {state === 'ringing_outgoing' && (
                    <div className="mt-5 flex items-center justify-center">
                      <button
                        type="button"
                        className="px-5 py-3 rounded-2xl bg-red-500/90 hover:bg-red-500 transition-colors font-semibold flex items-center gap-2 cursor-pointer"
                        onClick={() => endCall()}
                      >
                        <PhoneOff className="w-5 h-5" />
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}

          {state === 'permission_prompt' && (
            <div className="text-center">
              <p className="text-lg font-semibold">We need access to your {isVideo ? 'camera and microphone' : 'microphone'}</p>
              <p className="mt-2 text-sm text-white/70">
                {error === 'no_camera'
                  ? 'No camera was found on this device.'
                  : error === 'no_mic'
                    ? 'No microphone was found on this device.'
                    : error === 'unsupported'
                      ? 'Your browser does not support media devices.'
                      : error === 'call_media_failed'
                        ? "We couldn't start your microphone/camera. Try selecting a different device in settings, then retry."
                      : 'Please allow permissions to continue.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  className="px-4 py-2 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 transition-colors font-semibold cursor-pointer"
                  onClick={() => {
                    if (error === 'call_media_failed') {
                      retryStartCallMedia?.();
                    } else {
                      requestPermissions();
                    }
                  }}
                >
                  {error === 'call_media_failed' ? 'Retry' : 'Grant permission'}
                </button>
                <button
                  type="button"
                  className="glass-2 px-4 py-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                  onClick={() => resetCallUi()}
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {state === 'ended_summary_placeholder' && (
            <div className="text-center">
              <p className="text-lg font-semibold">Call ended</p>
              {(() => {
                const isAutoCallSummary = callData?.isHostAutoCall === true;
                const summaryOther = isHost ? (callData?.user || null) : (callData?.host || null);
                const summaryOtherName = isAutoCallSummary
                  ? isHost
                    ? 'User'
                    : 'Host'
                  : summaryOther?.name ||
                    otherName ||
                    callData?.senderName ||
                    callData?.receiverName ||
                    'Unknown';
                const summaryOtherImg = isAutoCallSummary
                  ? '/images/noData.png'
                  : buildImageUrl(
                      summaryOther?.image || otherImg || callData?.senderImage || callData?.receiverImage,
                    );
                const summaryDuration = formatDurationStringMaybe(callData?.duration, durationSeconds);
                const summaryDate = callData?.date || '';
                const summaryCallType = callData?.callType || callType || '';
                const hostCoin = callData?.hostCoin;
                const userCoin = callData?.userCoin;
                const showCoins = hostCoin != null || userCoin != null;

                return (
                  <div className="mt-3">
                    <div className="mx-auto w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
                      <div className="flex items-center gap-3">
                        <ImageWithFallback
                          src={summaryOtherImg}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover border border-white/10"
                        />
                        <div className="min-w-0">
                          <p className="text-sm text-white/70">
                            {isAutoCallSummary ? (isHost ? 'Call with user' : 'Call with host') : 'Call with'}
                          </p>
                          <p className="truncate text-base font-semibold">
                            {isAutoCallSummary ? (isHost ? 'User' : 'Host') : summaryOtherName}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-xl bg-black/20 border border-white/10 p-3">
                          <p className="text-white/60">Duration</p>
                          <p className="mt-1 font-semibold">{summaryDuration}</p>
                        </div>
                        <div className="rounded-xl bg-black/20 border border-white/10 p-3">
                          <p className="text-white/60">Type</p>
                          <p className="mt-1 font-semibold capitalize">{summaryCallType || '—'}</p>
                        </div>
                        <div className="rounded-xl bg-black/20 border border-white/10 p-3 col-span-2">
                          <p className="text-white/60">Date</p>
                          <p className="mt-1 font-semibold">{summaryDate || '—'}</p>
                        </div>
                      </div>

                      {showCoins && (
                        <div className="mt-3 rounded-xl bg-black/20 border border-white/10 p-3 text-sm">
                          <p className="text-white/60">Coins</p>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                            {hostCoin != null && (
                              <p className="font-semibold">
                                Host: <span className="text-white/80">{String(hostCoin)}</span>
                              </p>
                            )}
                            {userCoin != null && (
                              <p className="font-semibold">
                                User: <span className="text-white/80">{String(userCoin)}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
              <div className="mt-4 flex items-center justify-center">
                <button
                  type="button"
                  className="glass-2 px-4 py-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                  onClick={() => resetCallUi()}
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {state === 'in_call' && !isVideo && (
            <div className="space-y-4">
              <div className="flex items-center justify-center text-center">
                <div>
                  <div className="relative inline-block">
                    <ImageWithFallback src={otherImg} alt="" className="w-24 h-24 rounded-full object-cover mx-auto border border-white/10" />
                    {remoteAudioMuted && (
                      <div
                        className="pointer-events-none absolute top-1 right-1 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
                        aria-hidden
                        title="Opponent microphone off"
                      >
                        <MicOff className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-lg font-semibold">{otherName || 'Unknown'}</p>
                  <p className="mt-1 text-sm text-white/70">{formatDuration(durationSeconds)}</p>
                </div>
              </div>

              <div className={`flex items-center justify-center gap-3`}>
                <button
                  type="button"
                  className={activeLocalMicMuted ? callMicMutedButtonClass : callControlButtonClass}
                  onClick={() => handleActiveToggleMic()}
                  aria-label={activeLocalMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                >
                  {activeLocalMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  className={callControlButtonClass}
                  onClick={() => moveCallToBackground()}
                  aria-label="Move call to background"
                >
                  <Maximize2 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  className={callEndButtonClass}
                  onClick={() => endCall()}
                  aria-label="End call"
                >
                  <PhoneOff className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
            </div>
          </div>
      )}
    </>
  );
}

