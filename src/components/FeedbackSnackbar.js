'use client';

import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function FeedbackSnackbar({
  open,
  type = 'success',
  message,
  onClose,
  actionLabel,
  onAction,
  duration = 4500,
}) {
  useEffect(() => {
    if (!open) return;
    if (!duration) return;
    const id = setTimeout(() => {
      onClose?.();
    }, duration);
    return () => clearTimeout(id);
  }, [open, duration, onClose]);

  if (!open || !message) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';
  const Icon = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;

  const shell =
    'flex items-center max-w-[min(100vw-2rem,420px)] gap-3 rounded-2xl px-4 py-3.5 shadow-[0_16px_48px_rgba(0,0,0,0.55)] border';

  const variantClass = isSuccess
    ? 'border-emerald-500/40 bg-[#0f1f18] text-white'
    : isError
      ? 'border-rose-500/45 bg-[#1f0f14] text-white'
      : 'border-[#B026FF]/35 bg-[#1A0033] text-white';

  const iconWrap = isSuccess
    ? 'text-emerald-400'
    : isError
      ? 'text-rose-400'
      : 'text-[#D4A5FF]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[200] flex justify-center px-4">
      <div
        className={`pointer-events-auto ${shell} ${variantClass}`}
        role="status"
        aria-live="polite"
      >
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconWrap}`} aria-hidden />
        <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-white/95">{message}</p>
        {actionLabel && typeof onAction === 'function' ? (
          <button
            type="button"
            onClick={onAction}
            className="rounded-lg border border-white/20 px-2.5 py-1 text-xs font-semibold text-white/90 transition-colors hover:bg-white/10 cursor-pointer"
          >
            {actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
