import { useCallback, useEffect, useRef, useState } from "react";
import { forceStopGiftSvgaAudio } from "@/lib/svgaGiftAudio";

/** Fallback if SVGA never fires onFinished (load/playback failure should use onEnd earlier). */
const SVGA_OVERLAY_MAX_MS = 120000;

export default function useLiveGiftOverlayQueue() {
  const [activeGiftOverlay, setActiveGiftOverlay] = useState(null);
  const activeGiftOverlayRef = useRef(null);
  const queueRef = useRef([]);
  const timeoutRef = useRef(null);
  const showNextRef = useRef(() => {});
  const overlayInstanceIdRef = useRef(0);

  useEffect(() => {
    activeGiftOverlayRef.current = activeGiftOverlay;
  }, [activeGiftOverlay]);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const showNext = useCallback(() => {
    clearTimer();
    const nextItem = queueRef.current.shift();
    if (!nextItem) {
      setActiveGiftOverlay(null);
      return;
    }
    setActiveGiftOverlay(nextItem.overlay);
    const durationMs = nextItem.durationMs;
    if (durationMs == null) {
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null;
        showNextRef.current();
      }, SVGA_OVERLAY_MAX_MS);
      return;
    }
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      showNextRef.current();
    }, durationMs);
  }, [clearTimer]);

  useEffect(() => {
    showNextRef.current = showNext;
  }, [showNext]);

  const enqueueGiftOverlay = useCallback(
    (overlay, durationMs) => {
      if (!overlay) return;
      const safeDurationMs =
        durationMs == null ? null : Math.max(0, Number(durationMs) || 0);
      overlayInstanceIdRef.current += 1;
      const overlayWithId = {
        ...overlay,
        instanceId: overlayInstanceIdRef.current,
      };
      queueRef.current.push({ overlay: overlayWithId, durationMs: safeDurationMs });
      if (!activeGiftOverlayRef.current && !timeoutRef.current) {
        showNext();
      }
    },
    [showNext],
  );

  const finishCurrentGiftOverlay = useCallback(() => {
    clearTimer();
    showNext();
  }, [clearTimer, showNext]);

  const clearGiftOverlayQueue = useCallback(() => {
    clearTimer();
    queueRef.current = [];
    forceStopGiftSvgaAudio();
    setActiveGiftOverlay(null);
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
      queueRef.current = [];
      activeGiftOverlayRef.current = null;
    };
  }, [clearTimer]);

  return {
    activeGiftOverlay,
    enqueueGiftOverlay,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  };
}
