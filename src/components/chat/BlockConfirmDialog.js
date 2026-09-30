'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Ban } from 'lucide-react';
import { useT } from '@/lib/translate';

export default function BlockConfirmDialog({
  open,
  onClose,
  onConfirm,
  loading,
  error,
  receiverName,
}) {
  const t = useT();

  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[500] bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[510] w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl p-5 text-white">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center">
              <Ban className="w-6 h-6 text-red-400" />
            </div>

            <div>
              <Dialog.Title className="text-base font-semibold">
                {t('block') || 'Block'}{receiverName ? ` ${receiverName}` : ''}?
              </Dialog.Title>
              <Dialog.Description className="text-xs text-white/55 mt-1.5 leading-relaxed">
                They won&apos;t be able to send you messages or see your profile. You can unblock them later from your settings.
              </Dialog.Description>
            </div>

            {error && (
              <p className="text-xs text-red-400 w-full text-center">{error}</p>
            )}

            <div className="flex gap-2 w-full mt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
              >
                {t('cancel') || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-1.5">
                    <span className="w-3.5 h-3.5 border-2 border-red-300/30 border-t-red-300 rounded-full animate-spin" />
                    Blocking…
                  </span>
                ) : (
                  t('block') || 'Block'
                )}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
