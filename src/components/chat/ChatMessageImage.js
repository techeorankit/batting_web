'use client';

import { useState, useEffect } from 'react';
import { buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';

function resolveImageCandidate(value) {
  if (typeof value === 'string') {
    const normalized = value.trim();
    return normalized || null;
  }
  if (!value || typeof value !== 'object') return null;
  const nested = value.url || value.path || value.image || value.imageUrl || value.fileUrl || value.filePath;
  if (typeof nested !== 'string') return null;
  const normalized = nested.trim();
  return normalized || null;
}

/**
 * Resolve image URL for chat image messages without falling back to the global
 * default avatar when path is still empty (avoids empty bubble → logo → real image).
 */
export function getChatMessageImageSrc(msg) {
  const candidates = [
    msg?.image,
    msg?.imageUrl,
    msg?.mediaUrl,
    msg?.media,
    msg?.fileUrl,
    msg?.filePath,
    msg?.file,
    msg?.attachmentUrl,
    msg?.attachment,
    msg?.message,
  ];
  const img = candidates.map(resolveImageCandidate).find(Boolean);
  if (!img) return null;
  if (/^https?:\/\//i.test(img)) return img;
  return buildImageUrl(img, null);
}

const imageLoadStatusCache = new Map();

export default function ChatMessageImage({ msg, className = '' }) {
  const t = useT();
  const src = getChatMessageImageSrc(msg);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    if (!src) {
      setFailed(true);
      return undefined;
    }

    const cached = imageLoadStatusCache.get(src);
    if (cached === 'loaded') {
      setLoaded(true);
      return undefined;
    }
    if (cached === 'failed') {
      setFailed(true);
      return undefined;
    }

    let cancelled = false;
    const preloader = new Image();
    preloader.decoding = 'async';
    preloader.onload = () => {
      if (cancelled) return;
      imageLoadStatusCache.set(src, 'loaded');
      setLoaded(true);
    };
    preloader.onerror = () => {
      if (cancelled) return;
      imageLoadStatusCache.set(src, 'failed');
      setFailed(true);
    };
    preloader.src = src;

    return () => {
      cancelled = true;
      preloader.onload = null;
      preloader.onerror = null;
    };
  }, [src]);

  if (!src) {
    return (
      <span className={`block ${className}`.trim()}>
        <span className="flex w-[200px] h-[140px] items-center justify-center px-4 text-xs text-white/60 bg-white/5 rounded-2xl">
          {t('image_unavailable')}
        </span>
      </span>
    );
  }

  return (
    <span className={`block ${className}`.trim()}>
      <span className="relative block overflow-hidden rounded-2xl">
        {!loaded && !failed && (
          <span className="block w-[240px] h-[200px] bg-white/10 animate-pulse rounded-2xl" aria-hidden />
        )}
        {!failed && (
          <img
            src={src}
            alt=""
            className={`block w-full max-w-[300px] min-w-[150px] max-h-[400px] object-cover rounded-2xl transition-opacity duration-200 ${
              loaded ? 'opacity-100' : 'absolute inset-0 opacity-0'
            }`}
            loading="lazy"
            decoding="async"
            onLoad={() => {
              imageLoadStatusCache.set(src, 'loaded');
              setLoaded(true);
            }}
            onError={() => {
              imageLoadStatusCache.set(src, 'failed');
              setFailed(true);
            }}
          />
        )}
        {failed && (
          <span className="flex w-[200px] h-[140px] items-center justify-center px-4 text-xs text-white/60 bg-white/5 rounded-2xl">
            {t('image_unavailable')}
          </span>
        )}
      </span>
    </span>
  );
}
