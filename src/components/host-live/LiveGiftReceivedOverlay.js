"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import GiftSvgaPlayer from "@/components/GiftSvgaPlayer";

/**
 * Centered gift overlay inside the live video frame.
 * SVGA audio is owned by GiftSvgaPlayer and stops when this overlay unmounts.
 */

function areOverlayPropsEqual(prev, next) {
  if (prev.instanceId !== next.instanceId) return false;
  if (prev.giftUrl !== next.giftUrl) return false;
  if (prev.giftCount !== next.giftCount) return false;
  const prevSender = prev.sender;
  const nextSender = next.sender;
  if (prevSender === nextSender) return true;
  if (!prevSender || !nextSender) return !prevSender && !nextSender;
  return (
    prevSender.name === nextSender.name &&
    prevSender.avatarUrl === nextSender.avatarUrl
  );
}

const LiveGiftReceivedOverlay = memo(function LiveGiftReceivedOverlay({
  giftUrl,
  sender,
  giftCount,
  instanceId = 0,
  onEnd,
}) {
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const frameRef = useRef(null);
  const [frameSize, setFrameSize] = useState(null);

  const isSvga = giftUrl ? /\.svga(?:\?|#|$)/i.test(giftUrl) : false;
  const senderName = sender?.name || "";
  const senderAvatar = sender?.avatarUrl || "";
  const initial = senderName ? senderName.charAt(0).toUpperCase() : "";
  const count = Number(giftCount ?? 0);
  const showCount = Number.isFinite(count) && count > 1;

  const handleSvgaEnd = useCallback(() => {
    onEndRef.current?.();
  }, []);

  // Measure frame once per gift instance — avoids ResizeObserver resizing the canvas during playback.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;

    const measure = () => ({
      w: Math.max(1, Math.round(el.clientWidth)),
      h: Math.max(1, Math.round(el.clientHeight)),
    });

    setFrameSize(measure());
  }, [instanceId]);

  if (!giftUrl) return null;

  const canPlaySvga = frameSize && frameSize.w > 0 && frameSize.h > 0;

  return (
    <div
      ref={frameRef}
      className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 overflow-hidden"
    >
      {isSvga && senderName && (
        <div className="flex items-end w-full justify-end gap-3">
          <div className="pointer-events-none absolute top-24 right-0 z-30 rounded-bl-full rounded-tl-full bg-black/50 backdrop-blur-md border border-white/15 px-4 py-2 flex items-center gap-3 shadow-lg">
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-white font-semibold text-sm overflow-hidden">
              {senderAvatar ? (
                <img
                  src={senderAvatar}
                  alt={senderName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                initial
              )}
            </div>
            <span className="text-white font-semibold text-sm truncate max-w-[180px]">
              {senderName}
            </span>
            {showCount && (
              <span className="text-white font-bold text-sm">
                x{count}
              </span>
            )}
          </div>
        </div>
      )}

      {isSvga ? (
        canPlaySvga ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <GiftSvgaPlayer
              width={frameSize.w}
              height={frameSize.h}
              url={giftUrl}
              playbackKey={instanceId}
              onComplete={handleSvgaEnd}
              onError={handleSvgaEnd}
            />
          </div>
        ) : null
      ) : (
        <img
          src={giftUrl}
          alt=""
          className="max-w-[40%] max-h-[40%] object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
        />
      )}

      {!isSvga && senderName && (
        <div className="flex items-end w-full justify-center gap-3">
          <div className="rounded-full bg-black/50 backdrop-blur-md border border-white/15 px-4 py-2 flex items-center gap-3 shadow-lg">
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-white font-semibold text-sm overflow-hidden">
              {senderAvatar ? (
                <img
                  src={senderAvatar}
                  alt={senderName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                initial
              )}
            </div>
            <span className="text-white font-semibold text-sm truncate max-w-[160px]">
              {senderName}
            </span>
            {showCount && (
              <span className="text-white font-bold text-sm">
                x{count}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}, areOverlayPropsEqual);

export default LiveGiftReceivedOverlay;
