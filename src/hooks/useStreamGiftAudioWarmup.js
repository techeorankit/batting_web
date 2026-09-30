import { useEffect } from 'react'
import {
  releaseGiftSvgaAudioForStream,
  retainGiftSvgaAudioForStream,
  resumeHowlerContext,
} from '@/lib/svgaGiftAudio'

/**
 * Keeps window.Howl installed for the whole stream page so SVGA gifts always parse with audio.
 * Also resumes the Howler AudioContext on first user interaction (browser autoplay policy).
 */
export default function useStreamGiftAudioWarmup(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined

    let cancelled = false

    retainGiftSvgaAudioForStream().then(() => {
      if (!cancelled) resumeHowlerContext()
    })

    const unlock = () => {
      resumeHowlerContext()
    }
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })

    return () => {
      cancelled = true
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      releaseGiftSvgaAudioForStream()
    }
  }, [enabled])
}
