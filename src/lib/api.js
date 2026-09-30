const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || '';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';

export function getBaseUrl() {
  return BASE_URL;
}

export function getApiKey() {
  return API_KEY;
}

export const DEFAULT_IMAGE_URL = '/images/place_holder.webp';

export function buildImageUrl(path, placeholder = DEFAULT_IMAGE_URL) {
  if (!path) return placeholder;
  if (typeof path !== 'string') return placeholder;
  const raw = path.trim();
  if (!raw) return placeholder;

  // Absolute URL
  if (/^https?:\/\//i.test(raw)) return raw;

  // Protocol-relative URL (treat as HTTPS)
  if (raw.startsWith('//')) return `https:${raw}`;

  const base =
    (typeof BASE_URL === 'string' && BASE_URL.trim())
      .replace(/\/+$/, '');

  const p = raw.replace(/^\/+/, '');
  return `${base}/${p}`;
}

export function buildFlagImageUrl(path, placeholder = DEFAULT_IMAGE_URL) {
  if (!path) return placeholder;
  if (path.startsWith('https://')) return path;

  // Detect flag emoji 🇦🇴
  const isFlagEmoji = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(path);

  if (isFlagEmoji) {
    const countryCode = [...path]
      .map(char => char.codePointAt(0) - 0x1F1E6 + 65)
      .map(code => String.fromCharCode(code))
      .join('')
      .toLowerCase();

    return `https://flagcdn.com/w320/${countryCode}.png`;
  }

  // If already a URL
  if (/^https?:\/\//i.test(path)) return path;

  // Fallback (if path already contains country code like "ao")
  return `https://flagcdn.com/w320/${path.replace(/^\/+/, '').toLowerCase()}.png`;
}



export const handleImageError = (e) => {
  e.target.onerror = null;
  e.target.src = DEFAULT_IMAGE_URL;
}

// NOTE: HTTP is handled centrally via `httpClient` (Axios) in `lib/httpClient`.
// This file now focuses on URL helpers and image utilities.
