import { useCallback, useEffect } from 'react'
import { buildImageUrl } from '@/lib/api'
import {
  getGiftOverlayDurationMs,
  resolveLiveGiftDisplayUrl,
} from '@/lib/liveGiftDisplay'
import useLiveGiftOverlayQueue from '@/hooks/useLiveGiftOverlayQueue'
import useStreamGiftAudioWarmup from '@/hooks/useStreamGiftAudioWarmup'

/**
 * Shared gift overlay queue + SVGA audio warmup for stream viewer (/stream) and host (/my-stream).
 * @param {{ enabled?: boolean }} options — pass `enabled: false` on my-stream preview phase
 */
export default function useLiveStreamGifts({ enabled = true } = {}) {
  const {
    activeGiftOverlay,
    enqueueGiftOverlay,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  } = useLiveGiftOverlayQueue()

  useStreamGiftAudioWarmup(enabled)

  useEffect(() => {
    if (!enabled) {
      clearGiftOverlayQueue()
      return undefined
    }
    return () => {
      clearGiftOverlayQueue()
    }
  }, [enabled, clearGiftOverlayQueue])

  const enqueueGiftFromPayload = useCallback(
    ({ gift, giftUrl: giftUrlOverride, sender = null, giftCount = 1 } = {}) => {
      const giftUrl =
        giftUrlOverride ||
        resolveLiveGiftDisplayUrl(gift) ||
        (gift?.svgaImage ? buildImageUrl(gift.giftImage) : '')
      if (!giftUrl) return false
      const overlayMs = getGiftOverlayDurationMs(gift, giftUrl)
      enqueueGiftOverlay({ giftUrl, sender, giftCount }, overlayMs)
      return true
    },
    [enqueueGiftOverlay],
  )

  return {
    activeGiftOverlay,
    enqueueGiftOverlay,
    enqueueGiftFromPayload,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  }
}
