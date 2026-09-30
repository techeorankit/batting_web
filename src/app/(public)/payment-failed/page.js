 'use client';

import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Home,
} from 'lucide-react';

export default function PaymentFailedPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-linear-to-br from-[#100310] via-[#1a0b20] to-[#0d0d1e] text-white p-4 md:p-6 flex items-center justify-center">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-[-110px] left-[10%] h-[280px] w-[280px] rounded-full bg-rose-500/20 blur-3xl" />
        <div className="absolute bottom-[-140px] right-[8%] h-[320px] w-[320px] rounded-full bg-orange-400/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 md:p-9 shadow-2xl shadow-black/40 text-center">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-rose-400/30 bg-rose-500/15">
          <AlertTriangle className="h-10 w-10 text-rose-300" />
        </div>

        <h1 className="text-2xl md:text-3xl font-semibold mb-2">
          Payment Failed
        </h1>

        <p className="text-sm md:text-base text-white/70 mb-6">
          Your payment was cancelled or could not be completed. You can safely retry the checkout anytime.
        </p>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4 mb-6 text-left">
          <p className="text-sm text-white/80">
            If the amount was deducted temporarily, it is usually auto-reversed by your bank/payment provider.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-black px-4 py-3 font-semibold hover:bg-white/90 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Try Again
          </button>
          <button
            onClick={() => router.push('/')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-semibold hover:bg-white/10 transition-colors"
          >
            <Home className="h-4 w-4" />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}