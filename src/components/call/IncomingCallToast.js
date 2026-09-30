'use client';

import { Phone, PhoneOff, Video } from 'lucide-react';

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

export default function IncomingCallToast({ otherImg, otherName, isVideo, onDecline, onAccept }) {
  return (
    <div className="fixed right-4 top-20 z-[130] w-[92vw] max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[#1a1a1f]/95 text-white shadow-2xl backdrop-blur-sm">
      <div className="p-4">
        <p className="text-sm text-white/70">{isVideo ? 'Incoming video call' : 'Incoming audio call'}</p>
        <div className="mt-3 flex items-center gap-3">
          <ImageWithFallback src={otherImg} alt="" className="w-14 h-14 rounded-full object-cover border border-white/15" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{otherName || 'Unknown'}</p>
            <p className="text-sm text-white/70">Accept or decline</p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 p-4 flex items-center justify-end gap-3">
        <button
          type="button"
          className="px-5 py-3 rounded-2xl bg-red-500/90 hover:bg-red-500 transition-colors font-semibold flex items-center gap-2 cursor-pointer"
          onClick={onDecline}
        >
          <PhoneOff className="w-5 h-5" />
          Cut
        </button>
        <button
          type="button"
          className="px-5 py-3 rounded-2xl bg-emerald-500/90 hover:bg-emerald-500 transition-colors font-semibold flex items-center gap-2 cursor-pointer"
          onClick={onAccept}
        >
          {isVideo ? <Video className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
          Accept
        </button>
      </div>
    </div>
  );
}
