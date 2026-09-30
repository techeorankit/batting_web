'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { usePwaInstallPrompt } from '@/hooks/usePwaInstallPrompt';
import PwaInstallHelpDialog from '@/components/pwa/PwaInstallHelpDialog';

export default function PwaInstallNavButton() {
  const { isIos, showInstallAction, isInstallable, install } = usePwaInstallPrompt();
  const [helpOpen, setHelpOpen] = useState(false);

  if (!showInstallAction) return null;

  const handleClick = async () => {
    if (isIos) {
      setHelpOpen(true);
      return;
    }

    if (isInstallable) {
      await install();
      return;
    }

    setHelpOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 bg-white/5 px-2.5 py-2.5 rounded-2xl border border-white/10 hover:border-[#B026FF] hover:bg-white/[0.07] transition-all cursor-pointer text-white"
        aria-label={`Install ${process.env.NEXT_PUBLIC_PROJECT_NAME} app`}
        title={`Install ${process.env.NEXT_PUBLIC_PROJECT_NAME} app`}
      >
        <Download className="w-[18px] h-[18px]" />
        <span className="text-sm font-medium hidden md:block">Install</span>
      </button>
      <PwaInstallHelpDialog open={helpOpen} onOpenChange={setHelpOpen} isIos={isIos} />
    </>
  );
}
