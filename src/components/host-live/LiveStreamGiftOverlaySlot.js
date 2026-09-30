"use client";

import LiveGiftReceivedOverlay from "./LiveGiftReceivedOverlay";

/**
 * Gift overlay inside the live video frame (viewer stream, host my-stream, real live).
 */
export default function LiveStreamGiftOverlaySlot({ overlay, onEnd }) {
  if (!overlay?.giftUrl) return null;

  return (
    <LiveGiftReceivedOverlay
      key={overlay.instanceId}
      instanceId={overlay.instanceId}
      giftUrl={overlay.giftUrl}
      sender={overlay.sender ?? null}
      giftCount={overlay.giftCount}
      onEnd={onEnd}
    />
  );
}
