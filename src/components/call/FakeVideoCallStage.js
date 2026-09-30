'use client';

import { VideoOff } from 'lucide-react';

export default function FakeVideoCallStage({
  remoteVideoRef,
  localVideoRef,
  durationLabel,
  remoteName,
  remoteBackgroundSrc,
  localCamMuted,
  pipStyle,
  onMiniPointerDown,
  onMiniClick,
}) {
  const safeTopStyle = { top: 'calc(env(safe-area-inset-top, 0px) + 1rem)' };

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0 bg-black/90" />
      {remoteBackgroundSrc && (
        <div className="absolute inset-0 overflow-hidden">
          <img src={remoteBackgroundSrc} alt="" className="w-full h-full object-cover scale-110 blur-2xl opacity-55" />
        </div>
      )}
      <div className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-0 md:flex md:items-center md:justify-center md:px-4">
        <div className="relative h-full w-full overflow-hidden bg-black/60 md:h-[88dvh] md:max-h-[820px] md:aspect-9/16 md:max-w-[460px] md:rounded-[28px] md:border md:border-white/15 md:shadow-2xl">
          <video ref={remoteVideoRef} className="w-full h-full object-cover" playsInline />
        </div>
      </div>
      <div style={safeTopStyle} className="absolute left-4 rounded-xl bg-black/45 px-3 py-1.5 text-sm text-white">{durationLabel}</div>
      <div style={safeTopStyle} className="absolute left-1/2 -translate-x-1/2 rounded-xl bg-black/45 px-3 py-1.5 text-sm text-white">
        {remoteName || 'Video call'}
      </div>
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
        <video ref={localVideoRef} className="w-full h-full object-cover -scale-x-100" playsInline autoPlay muted />
        {localCamMuted && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white/90">
            <VideoOff className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
