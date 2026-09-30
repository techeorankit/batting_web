'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export default function PwaInstallHelpDialog({ open, onOpenChange, isIos }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[420] bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[430] w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0b0614]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl p-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold">Install {process.env.NEXT_PUBLIC_PROJECT_NAME} app</Dialog.Title>
              <Dialog.Description className="text-sm text-white/65 mt-1">
                Use your browser menu to add {process.env.NEXT_PUBLIC_PROJECT_NAME} to your home screen.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="h-9 w-9 rounded-full bg-white/5 hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {isIos ? (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/85 space-y-2">
              <p>In Safari:</p>
              <p>1. Tap the Share button.</p>
              <p>2. Scroll and tap Add to Home Screen.</p>
              <p>3. Tap Add to finish installation.</p>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/85 space-y-3">
              <div>
                <p className="font-medium">Google Chrome</p>
                <p>Open the browser menu (three dots) and choose Install app / Add to Home Screen.</p>
              </div>
              <div>
                <p className="font-medium">Microsoft Edge</p>
                <p>Open the browser menu (three dots) and choose Apps, then Install this site as an app.</p>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
