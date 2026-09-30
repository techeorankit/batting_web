'use client';

import { AlertCircle } from 'lucide-react';
import { formatPaymentErrorForDisplay } from '@/lib/paymentUserMessages';

export default function PaymentErrorBanner({ message }) {
  if (message == null || String(message).trim() === '') return null;
  const text = formatPaymentErrorForDisplay(message);

  return (
    <div
      className="mb-4 flex gap-3 rounded-2xl border border-rose-500/40 bg-[#1A0033] px-4 py-3 text-left shadow-inner shadow-black/20"
      role="alert"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden />
      <p className="text-sm font-medium leading-snug text-white/95">{text}</p>
    </div>
  );
}
