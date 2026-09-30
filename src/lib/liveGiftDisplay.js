import { buildImageUrl } from '@/lib/api';

/** Gift type constant for SVGA-style assets (matches src/utils/constants.js). */
export const GIFT_TYPE_SVGA = 3;

/**
 * True when the canonical `image` field points to an .svga asset (type 3 + extension).
 * Display uses `image` only, not `svgaImage`.
 */
export function isSvgaAnimationGift(gift) {
  if (!gift || gift.type !== GIFT_TYPE_SVGA) return false;
  return /\.svga(?:\?|#|$)/i.test(String(gift.image || ''));
}

/** List / drawer thumb URL — always from `image`. */
export function resolveGiftListImageUrl(gift) {
  const raw = gift?.image;
  if (raw == null || String(raw).trim() === '') return '';
  return buildImageUrl(raw);
}

/** Overlay / socket-received gift URL: prefer `image` so SVGA path stays canonical. */
export function resolveLiveGiftDisplayUrl(gift) {
  const raw = gift?.image ?? gift?.giftImage ?? '';
  if (raw == null || String(raw).trim() === '') return '';
  return buildImageUrl(raw);
}

/** @returns {number|null} ms for image overlays; `null` = hide when SVGA animation finishes */
export function getGiftOverlayDurationMs(gift, giftUrl = '') {
  const url = giftUrl || resolveLiveGiftDisplayUrl(gift) || '';
  if (isSvgaAnimationGift(gift) || /\.svga(?:\?|#|$)/i.test(url)) {
    return null;
  }
  return 4000;
}

/**
 * Prefer `gift.image` for display; fall back to socket giftUrl / legacy fields.
 */
export function resolveReceivedLiveGiftUrl(gift, rawGiftUrlFromPayload) {
  const fromImage = resolveLiveGiftDisplayUrl(gift);
  if (fromImage) return fromImage;
  const raw =
    (rawGiftUrlFromPayload != null && String(rawGiftUrlFromPayload).trim() !== ''
      ? rawGiftUrlFromPayload
      : null) ??
    gift?.giftUrl ??
    gift?.svgaImage ??
    '';
  if (raw == null || String(raw).trim() === '') return '';
  return buildImageUrl(raw);
}
