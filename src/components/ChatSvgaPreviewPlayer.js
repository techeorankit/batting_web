'use client'

import React, { memo, useLayoutEffect, useRef, useState } from 'react'
import SVGA from 'svgaplayerweb'
import {
  beginGiftAudioSession,
  collectHowlsFromSvgaPlayer,
  disposeGiftSvgaPlayer,
  endGiftAudioSession,
  ensureWindowHowl,
  registerGiftPlaybackHowls,
  resumeHowlerContext,
  waitForSvgaPlayerAudioReady,
} from '@/lib/svgaGiftAudio'

function areChatSvgaPreviewPropsEqual(prev, next) {
  return (
    prev.url === next.url &&
    prev.width === next.width &&
    prev.height === next.height &&
    prev.playbackKey === next.playbackKey
  )
}

/** Full-screen chat gift SVGA preview with embedded audio. */
const ChatSvgaPreviewPlayer = memo(function ChatSvgaPreviewPlayer({
  url,
  width = 480,
  height = 480,
  playbackKey,
  onError,
}) {
  const canvasRef = useRef(null)
  const playerRef = useRef(null)
  const loadTimeoutRef = useRef(null)
  const onErrorRef = useRef(onError)
  const canvasSizeRef = useRef({
    w: Math.max(1, Math.round(width)),
    h: Math.max(1, Math.round(height)),
  })
  const [visible, setVisible] = useState(false)

  onErrorRef.current = onError

  useLayoutEffect(() => {
    if (!url || !canvasRef.current) return undefined

    let cancelled = false
    let player = null
    let audioRegistered = false
    const playbackId = playbackKey || url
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
      console.error('Chat SVGA preview load error:', err || message)
      onErrorRef.current?.(err || new Error(message))
    }

    const tryRegisterAudio = () => {
      if (!player || audioRegistered) return false
      const howls = collectHowlsFromSvgaPlayer(player)
      if (howls.length === 0) return false
      registerGiftPlaybackHowls(playbackId, howls)
      audioRegistered = true
      return true
    }

    const run = async () => {
      const hasHowl = await ensureWindowHowl()
      if (cancelled) return
      if (!hasHowl) {
        console.warn('Chat SVGA preview: Howler not available, animation may be silent')
      }
      await resumeHowlerContext()
      if (cancelled) return

      player = new SVGA.Player(canvasRef.current)
      player.loops = 0
      player.clearsAfterStop = true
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
  }, [url, playbackKey, width, height])

  return (
    <canvas
      ref={canvasRef}
      width={canvasSizeRef.current.w}
      height={canvasSizeRef.current.h}
      className="block max-h-[calc(100vh-4rem)] max-w-full h-auto w-auto"
      style={{
        opacity: visible ? 1 : 0,
        willChange: 'opacity',
        transition: 'opacity 0.25s ease-in-out',
      }}
    />
  )
}, areChatSvgaPreviewPropsEqual)

export default ChatSvgaPreviewPlayer
