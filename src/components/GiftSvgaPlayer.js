'use client'

import React, { memo, useLayoutEffect, useRef, useState } from 'react'
import SVGA from 'svgaplayerweb'
import {
  beginGiftAudioSession,
  collectHowlsFromSvgaPlayer,
  disposeGiftSvgaPlayer,
  endGiftAudioSession,
  ensureWindowHowl,
  isStreamGiftAudioSuppressed,
  registerGiftPlaybackHowls,
  resumeHowlerContext,
  setStreamGiftAudioSuppressed,
  waitForSvgaPlayerAudioReady,
} from '@/lib/svgaGiftAudio'

function areGiftSvgaPropsEqual(prev, next) {
  return prev.url === next.url && prev.playbackKey === next.playbackKey
}

/**
 * Live-stream gift SVGA player (fake live, real live, my-stream).
 * Canvas buffer size is fixed per mount; CSS scales smoothly without resizing the buffer.
 */
const GiftSvgaPlayer = memo(function GiftSvgaPlayer({
  url,
  width,
  height,
  playbackKey,
  onComplete,
  onError,
}) {
  const canvasRef = useRef(null)
  const playerRef = useRef(null)
  const loadTimeoutRef = useRef(null)
  const onCompleteRef = useRef(onComplete)
  const onErrorRef = useRef(onError)
  const canvasSizeRef = useRef({
    w: Math.max(1, Math.round(width)),
    h: Math.max(1, Math.round(height)),
  })
  const [visible, setVisible] = useState(false)

  onCompleteRef.current = onComplete
  onErrorRef.current = onError

  useLayoutEffect(() => {
    if (!url || !canvasRef.current) return undefined

    let cancelled = false
    let player = null
    let audioRegistered = false
    const playbackId = playbackKey
    const canvas = canvasRef.current
    const bufferW = canvasSizeRef.current.w
    const bufferH = canvasSizeRef.current.h

    beginGiftAudioSession()
    setVisible(false)

    const fail = (message, err) => {
      if (cancelled) return
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current)
        loadTimeoutRef.current = null
      }
      console.error('Gift SVGA load error:', err || message)
      onErrorRef.current?.(err || new Error(message))
    }

    const tryRegisterAudio = () => {
      if (!player || audioRegistered) return false
      const howls = collectHowlsFromSvgaPlayer(player)
      if (howls.length === 0) return false
      registerGiftPlaybackHowls(playbackId, howls)
      if (isStreamGiftAudioSuppressed()) {
        setStreamGiftAudioSuppressed(true)
      }
      audioRegistered = true
      return true
    }

    const run = async () => {
      const hasHowl = await ensureWindowHowl()
      if (cancelled) return
      if (!hasHowl) {
        console.warn('Gift SVGA: Howler not available, animation may be silent')
      }
      await resumeHowlerContext()
      if (cancelled) return

      player = new SVGA.Player(canvas)
      player.loops = 1
      player.clearsAfterStop = true
      player.onFinished(() => {
        if (cancelled || playerRef.current !== player) return
        onCompleteRef.current?.()
      })
      if (typeof player.setContentMode === 'function') {
        player.setContentMode('AspectFit')
      }
      playerRef.current = player

      if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current)
      loadTimeoutRef.current = setTimeout(() => {
        fail('Loading timed out. Please check your connection.')
      }, 15000)

      const parser = new SVGA.Parser()
      parser.load(
        url,
        async (videoItem) => {
          if (cancelled || playerRef.current !== player) return
          if (loadTimeoutRef.current) {
            clearTimeout(loadTimeoutRef.current)
            loadTimeoutRef.current = null
          }

          await resumeHowlerContext()
          if (cancelled || playerRef.current !== player) return

          player.setVideoItem(videoItem)

          await waitForSvgaPlayerAudioReady(player, videoItem)
          if (cancelled || playerRef.current !== player) return

          await resumeHowlerContext()
          if (cancelled || playerRef.current !== player) return

          tryRegisterAudio()
          if (!audioRegistered) {
            player.onFrame(() => {
              if (cancelled || audioRegistered) return
              tryRegisterAudio()
            })
          }

          player.startAnimation()
          if (!cancelled) setVisible(true)
        },
        (error) => fail('Failed to load animation', error),
      )
    }

    run()

    return () => {
      cancelled = true
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current)
        loadTimeoutRef.current = null
      }
      const activePlayer = playerRef.current
      playerRef.current = null
      disposeGiftSvgaPlayer(activePlayer, playbackId)
      endGiftAudioSession()
      setVisible(false)
    }
  }, [url, playbackKey])

  return (
    <canvas
      ref={canvasRef}
      width={canvasSizeRef.current.w}
      height={canvasSizeRef.current.h}
      className="block h-full w-full"
      style={{
        opacity: visible ? 1 : 0,
        willChange: 'opacity',
      }}
    />
  )
}, areGiftSvgaPropsEqual)

export default GiftSvgaPlayer
