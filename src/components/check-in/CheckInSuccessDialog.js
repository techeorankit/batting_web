'use client';

import * as Dialog from '@radix-ui/react-dialog';
import Image from 'next/image';
import { Sparkles } from 'lucide-react';

const CONFETTI_PIECES = [
  { left: '8%', top: '18%', rotate: '12deg', color: '#e63946' },
  { left: '22%', top: '8%', rotate: '-20deg', color: '#ff6b6b' },
  { left: '38%', top: '22%', rotate: '35deg', color: '#e63946' },
  { left: '55%', top: '12%', rotate: '-8deg', color: '#ff4757' },
  { left: '72%', top: '20%', rotate: '18deg', color: '#e63946' },
  { left: '88%', top: '10%', rotate: '-25deg', color: '#ff6b6b' },
  { left: '15%', top: '42%', rotate: '45deg', color: '#ff4757' },
  { left: '48%', top: '38%', rotate: '-15deg', color: '#e63946' },
  { left: '78%', top: '45%', rotate: '28deg', color: '#ff6b6b' },
  { left: '6%', top: '62%', rotate: '-30deg', color: '#e63946' },
  { left: '30%', top: '58%', rotate: '10deg', color: '#ff4757' },
  { left: '62%', top: '55%', rotate: '-22deg', color: '#e63946' },
  { left: '85%', top: '65%', rotate: '40deg', color: '#ff6b6b' },
  { left: '42%', top: '68%', rotate: '-12deg', color: '#e63946' },
];

function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" aria-hidden>
      {CONFETTI_PIECES.map((piece, index) => (
        <span
          key={index}
          className="absolute h-2 w-1.5 rounded-[1px] opacity-90"
          style={{
            left: piece.left,
            top: piece.top,
            backgroundColor: piece.color,
            transform: `rotate(${piece.rotate})`,
          }}
        />
      ))}
    </div>
  );
}

export default function CheckInSuccessDialog({ open, onOpenChange, coins, t }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[510] w-[min(92vw,340px)] -translate-x-1/2 -translate-y-1/2 focus:outline-none">
          <Dialog.Title className="sr-only">{t('check_in_success')}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {t('you_earned')} {coins} {t('coins')}
          </Dialog.Description>

          <div className="relative pt-14">
            {/* Coin overlapping top */}
            <div className="absolute left-1/2 top-0 z-20 -translate-x-1/2">
              <Sparkles className="absolute -left-6 top-2 h-4 w-4 text-white/90" strokeWidth={1.5} />
              <Sparkles className="absolute -right-5 top-6 h-3 w-3 text-white/80" strokeWidth={1.5} />
              <Sparkles className="absolute left-1/2 -top-1 h-3 w-3 -translate-x-8 text-white/70" strokeWidth={1.5} />
              <Sparkles className="absolute right-0 top-0 h-4 w-4 text-white/90" strokeWidth={1.5} />
              <div className="relative h-[88px] w-[88px] drop-shadow-[0_8px_24px_rgba(255,200,50,0.45)]">
                <Image
                  src="/images/coinIcon.png"
                  alt=""
                  width={88}
                  height={88}
                  className="h-full w-full object-contain"
                  priority
                />
              </div>
            </div>

            {/* Dialog card */}
            <div
              className="relative overflow-hidden rounded-3xl px-6 pb-6 pt-16 text-center shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
              style={{
                background: 'linear-gradient(90deg, #3d1578 0%, #1a2d6b 55%, #0f1f4d 100%)',
              }}
            >
              <Confetti />

              <p className="relative z-10 text-lg font-bold italic text-[#f5d547]">
                {t('congratulation')}..!
              </p>
              <p className="relative z-10 mt-1 text-2xl font-extrabold italic text-[#f5d547]">
                {t('you_earned')}
              </p>
              <p className="relative z-10 mt-1 text-3xl font-extrabold italic leading-tight text-[#f5d547]">
                <span className="text-4xl">{coins}</span> {t('coins')}
              </p>

              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="relative z-10 mt-8 w-full rounded-full py-3.5 text-base font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                style={{
                  background: 'linear-gradient(90deg, #7b2cbf 0%, #5a67d8 45%, #38bdf8 100%)',
                }}
              >
                {t('done')}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
