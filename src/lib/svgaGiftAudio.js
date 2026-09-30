/**
 * Gift SVGA audio lifecycle.
 * window.Howl stays available on stream pages (retain) and during GiftSvgaPlayer playback.
 * Drawer/chat SvgaPlayer temporarily hides Howl so previews stay silent.
 */

let cachedHowlerGlobal = null
let howlInstallPromise = null
let wrappedHowlClass = null
let giftAudioSessionDepth = 0
/** Stream page holds Howl for the whole visit so gifts do not race reinstall between queue items. */
let streamGiftAudioRetainDepth = 0
let silentSvgaDepth = 0
let stashedWindowHowl = undefined

/** @type {Set<import('howler').Howl>} */
const trackedGiftHowls = new Set()
const howlsByPlaybackKey = new Map()
/** When true, stream gift SVGA Howls are muted (viewer/host mute on live pages). */
let streamGiftAudioSuppressed = false

function applyMuteToHowl(howl, muted) {
  if (!howl || typeof howl.mute !== 'function') return
  try {
    howl.mute(muted)
  } catch {
    // ignore
  }
}

function forEachTrackedGiftHowl(fn) {
  const seen = new Set()
  for (const howl of trackedGiftHowls) {
    if (!seen.has(howl)) {
      seen.add(howl)
      fn(howl)
    }
  }
  for (const set of howlsByPlaybackKey.values()) {
    for (const howl of set) {
      if (!seen.has(howl)) {
        seen.add(howl)
        fn(howl)
      }
    }
  }
}

export function isStreamGiftAudioSuppressed() {
  return streamGiftAudioSuppressed
}

export function setStreamGiftAudioSuppressed(suppressed) {
  if (streamGiftAudioSuppressed === suppressed) return
  streamGiftAudioSuppressed = suppressed
  forEachTrackedGiftHowl((howl) => applyMuteToHowl(howl, suppressed))
}

export function primeHowlerGlobal(HowlerGlobal) {
  if (HowlerGlobal) cachedHowlerGlobal = HowlerGlobal
}

export function isGiftAudioSessionActive() {
  return giftAudioSessionDepth > 0
}

/**
 * SVGA calls `new Howl()` (global), not `new window.Howl()`.
 * Track instances via Howler's registry + prototype hook (no wrapper — wrapper broke SVGA).
 */
function patchHowlClassForTracking(HowlClass) {
  if (!HowlClass || HowlClass.__GiftPatched) return HowlClass

  const Original = HowlClass
  function PatchedHowl(...args) {
    const instance = new Original(...args)
    trackedGiftHowls.add(instance)
    return instance
  }
  PatchedHowl.prototype = Original.prototype
  Object.setPrototypeOf(PatchedHowl, Original)
  PatchedHowl.__GiftPatched = true
  wrappedHowlClass = PatchedHowl
  return PatchedHowl
}

function publishGlobalHowl(HowlClass) {
  if (typeof window === 'undefined' || !HowlClass) return
  const HowlForSvga = patchHowlClassForTracking(HowlClass)
  window.Howl = HowlForSvga
  // svgaplayerweb uses bare `new Howl()` — must exist as a global binding.
  globalThis.Howl = HowlForSvga
}

function isGiftAudioContextActive() {
  return giftAudioSessionDepth > 0 || streamGiftAudioRetainDepth > 0
}

async function installWindowHowlInternal() {
  if (typeof window === 'undefined' || !isGiftAudioContextActive()) return false

  if (!howlInstallPromise) {
    howlInstallPromise = import('howler').then((mod) => {
      const HowlClass = mod.Howl || mod.default?.Howl
      primeHowlerGlobal(mod.Howler || mod.default?.Howler)
      return HowlClass || null
    })
  }

  const HowlClass = await howlInstallPromise
  if (!HowlClass) return false

  // Active gift overlay must see Howl during parse even if the drawer hid it.
  if (giftAudioSessionDepth > 0) {
    publishGlobalHowl(HowlClass)
    return true
  }

  // Stream page + drawer open: never publish while silent previews are active.
  if (silentSvgaDepth > 0) {
    if (!stashedWindowHowl) {
      stashedWindowHowl = patchHowlClassForTracking(HowlClass)
    }
    return true
  }

  if (isGiftAudioContextActive()) {
    publishGlobalHowl(HowlClass)
  }
  return true
}

export function beginGiftAudioSession() {
  giftAudioSessionDepth += 1
}

export function endGiftAudioSession() {
  if (giftAudioSessionDepth <= 0) return
  giftAudioSessionDepth -= 1
  if (giftAudioSessionDepth === 0) {
    teardownAllGiftHowls()
    if (streamGiftAudioRetainDepth === 0) {
      clearPublishedHowl()
    }
  }
}

function clearPublishedHowl() {
  if (typeof window === 'undefined') return
  delete window.Howl
  try {
    delete globalThis.Howl
  } catch {
    globalThis.Howl = undefined
  }
  stashedWindowHowl = undefined
}

export async function retainGiftSvgaAudioForStream() {
  streamGiftAudioRetainDepth += 1
  return installWindowHowlInternal()
}

export function releaseGiftSvgaAudioForStream() {
  streamGiftAudioRetainDepth = Math.max(0, streamGiftAudioRetainDepth - 1)
  if (streamGiftAudioRetainDepth === 0 && giftAudioSessionDepth === 0) {
    teardownAllGiftHowls()
    clearPublishedHowl()
  }
}

export async function ensureWindowHowl() {
  if (!isGiftAudioContextActive()) return false
  return installWindowHowlInternal()
}

export async function resumeHowlerContext() {
  if (!isGiftAudioContextActive()) return
  try {
    if (!cachedHowlerGlobal) {
      const mod = await import('howler')
      primeHowlerGlobal(mod.Howler || mod.default?.Howler)
    }
    if (!cachedHowlerGlobal?.ctx) {
      const mod = await import('howler')
      primeHowlerGlobal(mod.Howler || mod.default?.Howler)
    }
    if (cachedHowlerGlobal?.ctx?.state === 'suspended') {
      await cachedHowlerGlobal.ctx.resume()
    }
  } catch {
    // ignore
  }
}

export function hideWindowHowlForSilentSvga() {
  if (typeof window === 'undefined') return
  silentSvgaDepth += 1
  if (silentSvgaDepth === 1 && window.Howl) {
    stashedWindowHowl = window.Howl
    delete window.Howl
    try {
      delete globalThis.Howl
    } catch {
      globalThis.Howl = undefined
    }
  }
}

export function restoreWindowHowlAfterSilentSvga() {
  if (typeof window === 'undefined') return
  silentSvgaDepth = Math.max(0, silentSvgaDepth - 1)
  if (silentSvgaDepth === 0 && isGiftAudioContextActive() && stashedWindowHowl) {
    window.Howl = stashedWindowHowl
    globalThis.Howl = stashedWindowHowl
    stashedWindowHowl = undefined
  } else if (silentSvgaDepth === 0 && !isGiftAudioContextActive()) {
    stashedWindowHowl = undefined
  }
}

function isHowlLike(value) {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.play === 'function' &&
    typeof value.stop === 'function'
  )
}

function collectHowls(root, seen = new Set(), depth = 0) {
  if (!root || depth > 8 || typeof root !== 'object' || seen.has(root)) {
    return []
  }
  seen.add(root)
  if (isHowlLike(root)) return [root]

  const list = []
  const values = Array.isArray(root) ? root : Object.values(root)
  for (const value of values) {
    if (value && typeof value === 'object') {
      list.push(...collectHowls(value, seen, depth + 1))
    }
  }
  return list
}

export function collectHowlsFromSvgaPlayer(player) {
  if (!player) return []
  const seen = new Set()
  const roots = [
    player,
    player._renderer,
    player._renderer?._bitmapCache,
    player._videoItem,
    player._bitmapCache,
  ]
  const found = []
  for (const root of roots) {
    for (const howl of collectHowls(root, seen)) {
      if (!found.includes(howl)) found.push(howl)
    }
  }
  return found
}

function stopHowl(howl) {
  if (!howl) return
  try {
    howl.stop()
  } catch {
    // ignore
  }
  try {
    if (typeof howl.mute === 'function') howl.mute(false)
  } catch {
    // ignore
  }
  trackedGiftHowls.delete(howl)
}

function unloadHowl(howl) {
  if (!howl) return
  stopHowl(howl)
  try {
    if (typeof howl.unload === 'function') howl.unload()
  } catch {
    // ignore
  }
  trackedGiftHowls.delete(howl)
}

export function stopOrphanHtml5AudioElements() {
  if (typeof document === 'undefined') return
  document.querySelectorAll('audio').forEach((el) => {
    if (el.closest('[data-chat-audio]')) return
    try {
      el.pause()
      el.currentTime = 0
      el.removeAttribute('src')
      el.load()
    } catch {
      // ignore
    }
  })
}

function drainRendererSoundQueue(renderer) {
  if (!renderer?._soundsQueue?.length) return
  for (const entry of renderer._soundsQueue) {
    try {
      entry?.player?.stop?.(entry.playID)
    } catch {
      // ignore
    }
  }
  renderer._soundsQueue = []
}

function stopPlayerHowls(player) {
  const renderer = player?._renderer
  stopBitmapCacheHowls(renderer)
  for (const howl of collectHowlsFromSvgaPlayer(player)) {
    stopHowl(howl)
  }
}

function stopBitmapCacheHowls(renderer) {
  const cache = renderer?._bitmapCache
  if (!cache) return
  for (const entry of Object.values(cache)) {
    if (isHowlLike(entry)) stopHowl(entry)
  }
}

/** Stop sounds between gifts without destroying the global Howler context. */
export function teardownAllGiftHowls() {
  for (const howl of [...trackedGiftHowls]) {
    stopHowl(howl)
  }
  trackedGiftHowls.clear()

  for (const key of [...howlsByPlaybackKey.keys()]) {
    howlsByPlaybackKey.delete(key)
  }

  // Do NOT call Howler.stop() or pause stray <audio> here — SVGA gift audio uses
  // Howler html5 mode; killing those nodes breaks every gift after the first.
}

function stopDrawerPreviewHowlsOnly() {
  for (const howl of [...trackedGiftHowls]) {
    stopHowl(howl)
  }
  stopOrphanHtml5AudioElements()
}

/** Stop any preview audio; keep stream Howl available when the live page retains gift audio. */
export function stopDrawerPreviewAudio() {
  stopDrawerPreviewHowlsOnly()
  if (!isGiftAudioContextActive()) {
    teardownAllGiftHowls()
    clearPublishedHowl()
    return
  }
  if (silentSvgaDepth === 0) {
    void republishHowlForGiftContext()
  }
}

async function republishHowlForGiftContext() {
  if (!isGiftAudioContextActive()) return
  await installWindowHowlInternal()
}

/** Hide Howl for the whole drawer session (stream page retains audio otherwise). */
export function beginDrawerSvgaPreviewSession() {
  hideWindowHowlForSilentSvga()
}

export function endDrawerSvgaPreviewSession() {
  stopDrawerPreviewHowlsOnly()
  restoreWindowHowlAfterSilentSvga()
  void republishHowlForGiftContext()
}

function howlIsReady(howl) {
  if (!howl) return true
  try {
    return howl.state() === 'loaded'
  } catch {
    return true
  }
}

/**
 * SVGA starts frame playback before embedded MP3 Howls finish loading; audio frames are one-shot.
 * Wait until the renderer is prepared or all Howls report "loaded" before startAnimation().
 */
function countExpectedSvgaAudios(videoItem) {
  if (!videoItem?.audios) return 0
  if (Array.isArray(videoItem.audios)) return videoItem.audios.length
  return Object.keys(videoItem.audios).length
}

export async function waitForSvgaPlayerAudioReady(
  player,
  videoItem,
  { timeoutMs = 8000 } = {},
) {
  if (!player) return true

  const expectedAudios = countExpectedSvgaAudios(videoItem)
  if (expectedAudios === 0) return true

  const start = Date.now()
  const waitFrame = () =>
    new Promise((resolve) => {
      requestAnimationFrame(resolve)
    })

  while (Date.now() - start < timeoutMs) {
    if (player._renderer?._prepared === true) return true

    const howls = collectHowlsFromSvgaPlayer(player)
    if (howls.length >= expectedAudios && howls.every(howlIsReady)) {
      return true
    }

    await waitFrame()
  }

  return false
}

/** Full reset when leaving the stream page. */
export function forceStopGiftSvgaAudio() {
  giftAudioSessionDepth = 0
  streamGiftAudioRetainDepth = 0
  silentSvgaDepth = 0
  streamGiftAudioSuppressed = false
  stashedWindowHowl = undefined

  for (const howl of [...trackedGiftHowls]) {
    unloadHowl(howl)
  }
  trackedGiftHowls.clear()
  howlsByPlaybackKey.clear()

  try {
    cachedHowlerGlobal?.stop?.()
    const registry = [...(cachedHowlerGlobal?._howls || [])]
    for (const howl of registry) {
      unloadHowl(howl)
    }
    cachedHowlerGlobal?.unload?.()
  } catch {
    // ignore
  }

  stopOrphanHtml5AudioElements()
  clearPublishedHowl()
}

export function stopGiftPlayback(playbackKey) {
  const set = howlsByPlaybackKey.get(playbackKey)
  if (set) {
    for (const howl of set) stopHowl(howl)
    howlsByPlaybackKey.delete(playbackKey)
  }
}

export function registerGiftPlaybackHowls(playbackKey, howls) {
  if (playbackKey == null) return
  const unique = [...new Set((howls || []).filter(isHowlLike))]
  if (unique.length === 0) return
  const existing = howlsByPlaybackKey.get(playbackKey) || new Set()
  unique.forEach((h) => {
    trackedGiftHowls.add(h)
    existing.add(h)
    if (streamGiftAudioSuppressed) {
      applyMuteToHowl(h, true)
    }
  })
  howlsByPlaybackKey.set(playbackKey, existing)
}

/** Dispose one SVGA player instance (between gifts). Does NOT unload Howler globally. */
export function disposeGiftSvgaPlayer(player, playbackKey) {
  if (!player) {
    stopGiftPlayback(playbackKey)
    return
  }

  try {
    player._forwardAnimating = false
    if (player._animator) player._animator.stop()
  } catch {
    // ignore
  }

  try {
    player.pauseAnimation?.()
  } catch {
    // ignore
  }

  drainRendererSoundQueue(player._renderer)

  try {
    player._renderer?.clearAudios?.()
  } catch {
    // ignore
  }

  stopPlayerHowls(player)
  stopGiftPlayback(playbackKey)

  try {
    player.stopAnimation?.(true)
  } catch {
    // ignore
  }

  try {
    player.clear?.()
  } catch {
    // ignore
  }
}
