'use client';

import {
  BadgeDollarSign,
  CreditCard,
  Landmark,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { PAYMENT_GATEWAY_LIST } from '@/components/payment/testing/gatewayConfig';

const ICON_MAP = {
  stripe: CreditCard,
  razorpay: Smartphone,
  paypal: Wallet,
  paystack: Landmark,
  cashfree: ShieldCheck,
  flutterwave: BadgeDollarSign,
};

export default function PaymentGatewaySelector({
  appSettings,
  selectedGateway,
  onSelect,
  disabled = false,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {PAYMENT_GATEWAY_LIST.map((gateway) => {
        const isEnabled = gateway.getEnabled(appSettings);
        const isSelected = selectedGateway === gateway.id;
        const Icon = ICON_MAP[gateway.id] || CreditCard;
        return (
          <button
            key={gateway.id}
            type="button"
            disabled={disabled || !isEnabled}
            onClick={() => {
              if (disabled || !isEnabled) return;
              onSelect?.(gateway.id);
            }}
            className={`w-full rounded-2xl p-4 text-left transition-all border-2 ${
              isSelected
                ? 'border-purple-primary-from shadow-lg shadow-purple-primary-from/20'
                : 'border-card-border hover:border-purple-primary-from/50'
            } ${!isEnabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} glass-2`}
          >
            <div className="flex items-center gap-3">
              <Icon className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-sm md:text-base">{gateway.title}</p>
                <p className="text-xs text-foreground-muted">{gateway.description}</p>
                {!isEnabled ? (
                  <p className="text-[11px] text-amber-300 mt-1">
                    Disabled in app settings
                  </p>
                ) : null}
              </div>
              {isSelected ? (
                <div className="ml-auto w-5 h-5 rounded-full bg-purple-primary-from flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
