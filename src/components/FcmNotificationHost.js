'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { normalizeFcmDisplayPayload, subscribeForegroundFcmMessages } from '@/lib/firebaseMessaging';
import { useDispatch } from 'react-redux';
import { addNotification } from '@/store/slices/notificationsSlice';
import { buildImageUrl } from '@/lib/api';

const MAX_STACK = 5;
const AUTO_DISMISS_MS = 5500;

function FcmToastCard({ item, onDismiss, onOpenUrl }) {
  const { id, title, body, imageUrl, url } = item;
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className={`pointer-events-auto flex max-w-[min(100vw-2rem,380px)] origin-top transition-[opacity,transform] duration-300 ease-out ${
        entered ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-1 scale-95 opacity-0'
      }`}
      style={{ boxShadow: 'var(--shadow-glow), 0 16px 48px rgba(0,0,0,0.45)' }}
    >
      <div
        className="relative flex w-full min-w-0 gap-3 overflow-hidden rounded-2xl border border-[#B026FF]/35 bg-[#1A0033]/95 px-3.5 py-3 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-md"
        role="article"
      >
        <div
          className="absolute inset-y-0 start-0 w-1 rounded-s-2xl bg-gradient-to-b from-[#b026ff] to-[#e879f9] opacity-90"
          aria-hidden
        />
        <div className="relative ms-1 flex min-w-0 flex-1 gap-3">
          {imageUrl ? (
            <div className="relative mt-0.5 h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/20">
              {/* eslint-disable-next-line @next/next/no-img-element -- FCM image URLs are arbitrary origins */}
              <img src={buildImageUrl(imageUrl)} alt="" className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#B026FF]/30 bg-gradient-to-br from-[#b026ff]/25 to-[#e879f9]/10 text-[#D4A5FF]">
              <Bell className="h-6 w-6" aria-hidden />
            </div>
          )}
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[15px] font-semibold leading-tight tracking-tight text-white">{title}</p>
            {body ? (
              <p className="mt-1 text-[13px] leading-snug text-white/80">{body}</p>
            ) : null}
            {url ? (
              <button
                type="button"
                onClick={() => onOpenUrl(url)}
                className="mt-2 text-left text-[12px] font-semibold text-[#e879f9] underline-offset-2 hover:text-white hover:underline"
              >
                Open
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(id)}
            className="-me-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FcmNotificationHost() {
  const [items, setItems] = useState([]);
  const timersRef = useRef(new Map());
  const dispatch = useDispatch();

  const clearTimer = useCallback((id) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
  }, []);

  const dismiss = useCallback((id) => {
    clearTimer(id);
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, [clearTimer]);

  const scheduleDismiss = useCallback(
    (id) => {
      clearTimer(id);
      const t = setTimeout(() => {
        timersRef.current.delete(id);
        setItems((prev) => prev.filter((x) => x.id !== id));
      }, AUTO_DISMISS_MS);
      timersRef.current.set(id, t);
    },
    [clearTimer],
  );

  const handleOpenUrl = useCallback((url) => {
    try {
      const u = new URL(url, typeof window !== 'undefined' ? window.location.origin : undefined);
      const sameOrigin = typeof window !== 'undefined' && u.origin === window.location.origin;
      if (sameOrigin) {
        window.location.assign(u.href);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  useEffect(() => {
    const timerMap = timersRef.current;
    let cancelled = false;
    let unsubscribe = () => {};

    (async () => {
      const unsub = await subscribeForegroundFcmMessages((payload) => {
        
        const normalized = normalizeFcmDisplayPayload(payload);
        if (!normalized) return;
        const id =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `fcm_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        dispatch(addNotification({
          id,
          title: normalized.title,
          message: normalized.body,
          imageUrl: normalized.imageUrl,
          url: normalized.url,
          createdAt: Date.now(),
          unread: true,
        }));
        setItems((prev) => {
          const next = [...prev, { id, ...normalized, createdAt: Date.now() }];
          if (next.length > MAX_STACK) return next.slice(-MAX_STACK);
          return next;
        });
        queueMicrotask(() => {
          if (!cancelled) scheduleDismiss(id);
        });
      });
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe();
      timerMap.forEach((t) => clearTimeout(t));
      timerMap.clear();
    };
  }, [dispatch, scheduleDismiss]);

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed top-4 end-4 z-[220] flex max-h-[calc(100vh-2rem)] flex-col gap-2"
      role="status"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {items.map((item) => (
        <FcmToastCard key={item.id} item={item} onDismiss={dismiss} onOpenUrl={handleOpenUrl} />
      ))}
    </div>
  );
}
