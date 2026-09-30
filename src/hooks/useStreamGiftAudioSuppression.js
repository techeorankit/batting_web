import { useEffect } from 'react'
import { setStreamGiftAudioSuppressed } from '@/lib/svgaGiftAudio'

/**
 * Sync stream mute UI state with SVGA gift Howl playback (fake/real live, my-stream).
 * @param {boolean} suppressed — true when viewer/host mute should silence gift audio
 */
export default function useStreamGiftAudioSuppression(suppressed) {
  useEffect(() => {
    setStreamGiftAudioSuppressed(suppressed)
    return () => setStreamGiftAudioSuppressed(false)
  }, [suppressed])
}
