'use client'
import React, { useEffect, useRef, useState, useCallback, memo } from 'react'
import SVGA from 'svgaplayerweb'
import {
  hideWindowHowlForSilentSvga,
  restoreWindowHowlAfterSilentSvga,
} from '@/lib/svgaGiftAudio'

function areSvgaPlayerPropsEqual(prev, next) {
  return (
    prev.url === next.url &&
    prev.width === next.width &&
    prev.height === next.height &&
    prev.managedSilentPreview === next.managedSilentPreview
  )
}

/** SVGA preview player (chat, drawer, profile). No gift audio. */
const SvgaPlayer = memo(function SvgaPlayer({
  url,
  width = 300,
  height = 200,
  /** When true, parent (e.g. LiveGiftDrawer) already hid Howl for the whole drawer. */
  managedSilentPreview = false,
  onError,
}) {
  const canvasRef = useRef(null)
  const playerRef = useRef(null)
  const loadTimeoutRef = useRef(null)
  const loadedUrlRef = useRef(null)
  const onErrorRef = useRef(onError)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  onErrorRef.current = onError

  const loadAnimation = useCallback((targetUrl) => {
    if (!targetUrl || !canvasRef.current) return

    setLoading(true)
    setLoadError(null)
    loadedUrlRef.current = targetUrl

    if (playerRef.current) {
      try {
        playerRef.current.stopAnimation()
        playerRef.current.clear()
      } catch {
        // ignore
      }
      playerRef.current = null
    }

    const player = new SVGA.Player(canvasRef.current)
    const parser = new SVGA.Parser()

    player.loops = 0
    player.clearsAfterStop = true
    playerRef.current = player

    if (!managedSilentPreview) {
      hideWindowHowlForSilentSvga()
    }

    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current)
    loadTimeoutRef.current = setTimeout(() => {
      const errorMessage = 'Loading timed out. Please check your connection.'
      setLoadError(errorMessage)
      onErrorRef.current?.(new Error(errorMessage))
    }, 15000)

    parser.load(
      targetUrl,
      (videoItem) => {
        if (loadedUrlRef.current !== targetUrl) return
        if (loadTimeoutRef.current) {
          clearTimeout(loadTimeoutRef.current)
          loadTimeoutRef.current = null
        }
        // Parse/play without Howl — do not restore here or audio wires during prepare.
        player.setVideoItem(videoItem)
        try {
          player._renderer?.clearAudios?.()
        } catch {
          // ignore
        }
        player.startAnimation()
        setLoading(false)
      },
      (error) => {
        if (loadedUrlRef.current !== targetUrl) return
        if (loadTimeoutRef.current) {
          clearTimeout(loadTimeoutRef.current)
          loadTimeoutRef.current = null
        }
        const errorMessage = 'Failed to load animation'
        console.error('SVGA load error:', error)
        setLoadError(errorMessage)
        setLoading(false)
        if (!managedSilentPreview) {
          restoreWindowHowlAfterSilentSvga()
        }
        onErrorRef.current?.(error || new Error(errorMessage))
      },
    )
  }, [managedSilentPreview])

  useEffect(() => {
    loadAnimation(url)

    return () => {
      loadedUrlRef.current = null
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current)
        loadTimeoutRef.current = null
      }
      if (playerRef.current) {
        try {
          playerRef.current.stopAnimation()
          playerRef.current.clear()
        } catch {
          // ignore
        }
        playerRef.current = null
      }
      if (!managedSilentPreview) {
        restoreWindowHowlAfterSilentSvga()
      }
    }
  }, [url, loadAnimation, managedSilentPreview])

  return (
    <div style={{ position: 'relative', width, height }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          opacity: loading ? 0 : 1,
          transition: 'opacity 0.3s ease-in-out',
        }}
      />

      {(loading || loadError) && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '8px',
            textAlign: 'center',
            padding: '10px',
          }}
        >
          {loadError && (
            <>
              <div style={{ fontSize: '14px', color: '#e74c3c' }}>{loadError}</div>
              <button
                type="button"
                onClick={() => loadAnimation(url)}
                style={{
                  marginTop: '16px',
                  padding: '8px 16px',
                  backgroundColor: '#e74c3c',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </>
          )}
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  )
}, areSvgaPlayerPropsEqual)

export default SvgaPlayer
