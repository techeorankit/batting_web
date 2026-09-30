'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useT } from '@/lib/translate';

export default function ReportDrawer({
  open,
  onClose,
  receiverName,
  reasons,
  reasonsLoading,
  reasonsError,
  selectedReason,
  onSelectReason,
  submitting,
  submitError,
  submitDone,
  onSubmit,
}) {
  const t = useT();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[450] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Right-side drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('report')}
        className={`fixed top-0 right-0 bottom-0 z-[460] w-full max-w-sm flex flex-col
          border-l border-white/10 bg-[#0b0614]/97 backdrop-blur-xl
          shadow-[-16px_0_48px_rgba(0,0,0,0.6)] text-white
          transition-transform duration-300 ease-in-out
          ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 pt-5 pb-4 border-b border-white/10">
          <div>
            <h3 className="font-semibold text-base">{t('report')}</h3>
            {receiverName && (
              <p className="text-xs text-white/50 mt-0.5">{receiverName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 min-h-0">
          {reasonsLoading ? (
            <div className="py-6 flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-white/20 border-t-white/80 rounded-full animate-spin" />
            </div>
          ) : reasonsError ? (
            <p className="text-center text-sm text-red-400 py-4">{reasonsError}</p>
          ) : submitDone ? (
            <div className="py-8 flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-green-500/20 border border-green-500/40 flex items-center justify-center text-green-400 text-xl">
                ✓
              </div>
              <p className="text-sm font-medium text-white/80">Report submitted</p>
            </div>
          ) : (
            reasons.map((reason) => {
              const isSelected = selectedReason?._id === reason._id;
              return (
                <button
                  key={reason._id}
                  type="button"
                  onClick={() => onSelectReason(reason)}
                  className={`w-full flex items-center justify-between rounded-xl px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-purple-primary-from/20 border border-purple-primary-from/40 text-white'
                      : 'border border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <span>{reason.title}</span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex-shrink-0 transition-colors ${
                      isSelected
                        ? 'border-purple-primary-from bg-purple-primary-from'
                        : 'border-white/30'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        {!submitDone && (
          <div className="flex-shrink-0 px-4 pb-5 pt-3 border-t border-white/10">
            {submitError && (
              <p className="text-xs text-red-400 mb-2 text-center">{submitError}</p>
            )}
            <button
              type="button"
              onClick={onSubmit}
              disabled={!selectedReason || submitting}
              className="w-full py-3 rounded-2xl gradient-purple text-white font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all cursor-pointer"
            >
              {submitting ? t('sending') : t('submit') || 'Submit'}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
