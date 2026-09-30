'use client';

import { MicOff, VideoOff } from 'lucide-react';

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

export default function VideoCallStage({
  primaryVideoRef,
  secondaryVideoRef,
  isRemotePrimary,
  remoteVideoMuted,
  localCamMuted,
  otherImg,
  durationLabel,
  pipStyle,
  onMiniPointerDown,
  onMiniClick,
  remoteName,
  remoteAudioMuted = false,
}) {
  const safeTopStyle = { top: 'calc(env(safe-area-inset-top, 0px) + 1rem)' };
  const remoteOnPrimary = isRemotePrimary;
  const showRemoteMicOffPrimary = remoteOnPrimary && remoteAudioMuted;
  const showRemoteMicOffSecondary = !remoteOnPrimary && remoteAudioMuted;
  const showRemoteMutedOverlayPrimary = remoteOnPrimary && remoteVideoMuted;
  const showRemoteMutedOverlaySecondary = !remoteOnPrimary && remoteVideoMuted;
  const showLocalMutedOverlayPrimary = !remoteOnPrimary && localCamMuted;
  const showLocalMutedOverlaySecondary = remoteOnPrimary && localCamMuted;

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0 bg-black/90" />
      {otherImg && (
        <div className="absolute inset-0 overflow-hidden">
          <ImageWithFallback src={otherImg} alt="" className="w-full h-full object-cover scale-110 blur-2xl opacity-55" />
        </div>
      )}
      <div className="absolute inset-0 bg-black/45" />

      <div className="absolute inset-0 md:flex md:items-center md:justify-center md:px-4">
        <div className="relative h-full w-full overflow-hidden bg-black/60 md:h-[88dvh] md:max-h-[820px] md:aspect-9/16 md:max-w-[460px] md:rounded-[28px] md:border md:border-white/15 md:shadow-2xl">
          <div ref={primaryVideoRef} className="w-full h-full [&_video]:h-full [&_video]:w-full [&_video]:object-contain" />

          {showRemoteMicOffPrimary && (
            <div
              className="pointer-events-none absolute top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
              aria-hidden
              title="Opponent microphone off"
            >
              <MicOff className="h-4 w-4" />
            </div>
          )}

          {showRemoteMutedOverlayPrimary && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
              <div className="text-center">
                <ImageWithFallback src={otherImg} alt="" className="w-24 h-24 rounded-full object-cover mx-auto border border-white/10" />
                <p className="mt-3 text-sm text-white/85">{`${remoteName || ''}'s camera off`}</p>
              </div>
            </div>
          )}

          {showLocalMutedOverlayPrimary && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
              <div className="text-center">
                <VideoOff className="w-10 h-10 text-white/85 mx-auto" />
                <p className="mt-2 text-sm text-white/85">Your camera is off</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={safeTopStyle} className="absolute left-4 rounded-xl bg-black/45 px-3 py-1.5 text-sm text-white">{durationLabel}</div>

      <div
        className="absolute w-[132px] h-[224px] rounded-2xl border border-white/15 bg-black/45 overflow-hidden shadow-xl cursor-pointer touch-none"
        style={pipStyle}
        onPointerDown={onMiniPointerDown}
        onClick={onMiniClick}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onMiniClick?.();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Mini video view"
      >
        <div ref={secondaryVideoRef} className="w-full h-full [&_video]:h-full [&_video]:w-full [&_video]:object-contain" />

        {showRemoteMicOffSecondary && (
          <div
            className="pointer-events-none absolute top-1 right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20"
            aria-hidden
            title="Opponent microphone off"
          >
            <MicOff className="h-3.5 w-3.5" />
          </div>
        )}

        {showRemoteMutedOverlaySecondary && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <p className="text-xs text-white/85">{`${remoteName || ''}'s camera off`}</p>
          </div>
        )}

        {showLocalMutedOverlaySecondary && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <VideoOff className="w-5 h-5 text-white/85" />
          </div>
        )}
      </div>
    </div>
  );
}
