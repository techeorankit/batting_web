'use client';

import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { buildFlagImageUrl } from '@/lib/api';
import { openHostRedirect } from '@/lib/hostRedirect';
import HostCardBase from './HostCardBase';

export default function HostCardLive({ host }) {
  const router = useRouter();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const name = host.name || host.username || host.hostName || 'Unknown';
  const country = host.country || '';

  const handleNameClick = () => {
    openHostRedirect(host, { isAuthenticated, event: null, router });
  };

  return (
    <HostCardBase
      host={host}
      topRight={
        <div className="absolute top-0 right-0 bg-black/50 rounded-bl-xl md:px-2.5 px-2 py-1 flex items-center gap-1.5 bg-accent-success/90 z-10">
          <img src="/images/live_gif_image.gif" alt="Live" className="md:w-4 md:h-4 w-3 h-3 rounded-full object-cover" />
          <span className="md:text-xs text-[10px] font-semibold tracking-wide text-white">Live</span>
        </div>
      }
      footer={
        <button type="button" onClick={handleNameClick} className="flex-1 min-w-0 text-left cursor-pointer">
          <h3 className="font-semibold text-base truncate text-foreground">{name}</h3>
          <div className="flex items-center gap-1 text-sm text-white/80">
            <span className="truncate">{country}</span>
            <img
              src={buildFlagImageUrl(host.countryFlagImage)}
              alt=""
              className="w-4 h-4 rounded-full object-cover"
            />
          </div>
        </button>
      }
    />
  );
}
