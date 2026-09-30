'use client';

import { usePwaInstallPrompt } from '@/hooks/usePwaInstallPrompt';

export default function PwaInstallBanner() {
  const { isIos, isInstallable, showBanner, install, dismiss } = usePwaInstallPrompt();

  if (!showBanner) return null;

  return (
    <div className="fixed left-4 right-4 z-70 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] md:bottom-4 md:left-auto md:w-[360px]">
      <div className="glass rounded-lg border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.45)] p-4 backdrop-blur-sm">
        <p className="text-white text-sm font-semibold">Install {process.env.NEXT_PUBLIC_PROJECT_NAME} app</p>
        {isIos ? (
          <p className="text-foreground-muted text-xs mt-1">
            In Safari, tap Share and choose Add to Home Screen for the best full-screen experience.
          </p>
        ) : (
          <p className="text-foreground-muted text-xs mt-1">
            Add {process.env.NEXT_PUBLIC_PROJECT_NAME} to your home screen for faster launch and offline support.
          </p>
        )}

        <div className="mt-3 flex items-center gap-2">
          {!isIos && isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-white gradient-purple hover:opacity-90 transition-opacity cursor-pointer"
            >
              Install
            </button>
          ) : null}
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-white border border-white/15 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
