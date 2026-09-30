'use client';

import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { buildFlagImageUrl } from '@/lib/api';
import { openHostRedirect } from '@/lib/hostRedirect';
import { openLoginModal } from '@/store/slices/uiSlice';
import { useT } from '@/lib/translate';
import HostCardBase from './HostCardBase';
import HostCardOutgoingCallDialog from './HostCardOutgoingCallDialog';

function stopCardEvent(e) {
  e.preventDefault();
  e.stopPropagation();
  try {
    e.nativeEvent?.stopImmediatePropagation?.();
  } catch {
    // ignore
  }
}

export default function HostCardWithCall({ host }) {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const [callDialogOpen, setCallDialogOpen] = useState(false);

  const rawImage = host.profileImage || host.image || host.avatar || host.thumbnail;
  const hostId = host._id || host.id || host.hostId;
  const name = host.name || host.username || host.hostName || 'Unknown';
  const country = host.country || '';

  const handleNameClick = () => {
    openHostRedirect(host, { isAuthenticated, event: null, router });
  };

  const handleCallButtonClick = (e) => {
    stopCardEvent(e);
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
      return;
    }
    setCallDialogOpen(true);
  };

  return (
    <HostCardBase
      host={host}
      footer={
        <div className="flex items-center justify-between gap-2">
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

          {!isHost && (
            <>
              <HostCardOutgoingCallDialog
                open={callDialogOpen}
                onOpenChange={setCallDialogOpen}
                receiverId={hostId}
                receiverName={name}
                receiverImage={rawImage || ''}
                host={host}
              />
              <div className="shrink-0" role="presentation" onPointerDown={stopCardEvent}>
                <button
                  type="button"
                  onPointerDown={stopCardEvent}
                  onClick={handleCallButtonClick}
                  className="hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
                >
                  <img src="/images/video-call.png" alt={t('call')} className="w-10 h-10" />
                </button>
              </div>
            </>
          )}
        </div>
      }
    />
  );
}
