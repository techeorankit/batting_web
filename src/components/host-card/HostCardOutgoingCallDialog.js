'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useT } from '@/lib/translate';
import { useCall } from '@/contexts/CallContext';

/**
 * Controlled dialog: choose video vs audio outgoing call from host card.
 * Caller owns `open` state and camera button (no Dialog.Trigger — avoids bubbling to card).
 */
export default function HostCardOutgoingCallDialog({
  open,
  onOpenChange,
  receiverId,
  receiverName,
  receiverImage,
  host,
}) {
  const t = useT();
  const { startCall, startFakeCall } = useCall();

  const hostCharges = {
    audioCallCharge: host?.audioCallCharge ?? host?.audioCallRate ?? 0,
    videoCallCharge: host?.videoCallCharge ?? host?.privateCallRate ?? 0,
  };
  const isFollow = host?.isFollow ?? host?.isFollowing;

  const formatCharge = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : '—';
  };

  const videoChargeLabel = `${formatCharge(hostCharges.videoCallCharge)} ${t('coins')}/${t('min')}`;
  const audioChargeLabel = `${formatCharge(hostCharges.audioCallCharge)} ${t('coins')}/${t('min')}`;

  const handleVideo = () => {
    onOpenChange(false);
    if (host?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'video',
        fakeVideos: host?.video || [],
      });
      return;
    }
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'video',
      hostCharges,
      isFollow,
    });
  };

  const handleAudio = () => {
    onOpenChange(false);
    if (host?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'audio',
        fakeVideos: host?.video || [],
      });
      return;
    }
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'audio',
      hostCharges,
      isFollow,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[410] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl p-4 md:p-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold">{t('call')}</Dialog.Title>
              <Dialog.Description className="text-xs text-white/60 mt-1">
                Choose a call type.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-sm text-white/60 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                {t('close')}
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="px-4 py-3 rounded-xl gradient-video text-white text-sm font-semibold cursor-pointer flex flex-col items-center gap-0.5"
              onClick={handleVideo}
            >
              <span>{t('video_call')}</span>
              <span className="text-[11px] font-medium text-white/85">{videoChargeLabel}</span>
            </button>
            <button
              type="button"
              className="px-4 py-3 rounded-xl gradient-audio text-white text-sm font-semibold cursor-pointer flex flex-col items-center gap-0.5"
              onClick={handleAudio}
            >
              <span>{t('audio_call')}</span>
              <span className="text-[11px] font-medium text-white/85">{audioChargeLabel}</span>
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
