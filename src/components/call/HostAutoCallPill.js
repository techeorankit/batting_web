'use client';

import { useMemo } from 'react';
import { PhoneOff } from 'lucide-react';
import { buildImageUrl } from '@/lib/api';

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

export default function HostAutoCallPill({ open, candidate, secondsLeft, onCancel }) {
  const name = candidate?.username || candidate?.name || '';
  const image = useMemo(() => buildImageUrl(candidate?.userImage), [candidate?.userImage]);
  const message = `Call starts in ${Math.max(0, Number(secondsLeft || 0))} sec..`;

  return (
    <div
      className="fixed left-3 right-3 top-3 z-500 pointer-events-none"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
    >
      <div
        className={[
          'pointer-events-auto ml-auto w-[min(420px,100%)]',
          'rounded-full border border-white/15 bg-black/50 text-white shadow-2xl backdrop-blur-md',
          'px-3 py-2 flex items-center gap-3',
          'transition-all duration-300 ease-out',
          open ? 'translate-x-0 opacity-100' : 'translate-x-[110%] opacity-0',
        ].join(' ')}
        role="status"
        aria-live="polite"
      >
        <div className="shrink-0">
          <ImageWithFallback
            src={image}
            alt=""
            className="w-10 h-10 rounded-full object-cover border border-white/15"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name || 'Calling…'}</p>
          <p className="truncate text-xs text-white/70">{message}</p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-full bg-red-500 p-3 text-white hover:bg-red-600 transition-colors cursor-pointer"
          onClick={onCancel}
          aria-label="Cancel auto call"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

