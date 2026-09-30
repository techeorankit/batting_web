'use client';

import {
  BadgeDollarSign,
  CreditCard,
  Landmark,
  ShieldCheck,
  Smartphone,
  Wallet,
  WalletCards,
} from 'lucide-react';
import { useT } from '@/lib/translate';

const METHODS = [
  {
    id: 'stripe',
    label: 'credit_debit_card',
    description: 'pay_securely_with_your_card',
    Icon: CreditCard,
  },
  {
    id: 'razorpay',
    label: 'upi_wallet',
    description: 'upi_apps',
    Icon: Smartphone,
  },
  {
    id: 'paypal',
    label: 'PayPal',
    description: 'Secure PayPal checkout',
    Icon: Wallet,
  },
  {
    id: 'paystack',
    label: 'Paystack',
    description: 'Paystack secure checkout',
    Icon: Landmark,
  },
  {
    id: 'cashfree',
    label: 'Cashfree',
    description: 'Cashfree secure checkout',
    Icon: ShieldCheck,
  },
  {
    id: 'flutterwave',
    label: 'Flutterwave',
    description: 'Flutterwave secure checkout',
    Icon: BadgeDollarSign,
  },
];

export const PAYMENT_METHOD = {
  STRIPE: 'stripe',
  RAZORPAY: 'razorpay',
  PAYPAL: 'paypal',
  PAYSTACK: 'paystack',
  CASHFREE: 'cashfree',
  FLUTTERWAVE: 'flutterwave',
};

const GATEWAY_SWITCH_MAP = {
  [PAYMENT_METHOD.STRIPE]: 'stripeEnabled',
  [PAYMENT_METHOD.RAZORPAY]: 'razorpayEnabled',
  [PAYMENT_METHOD.PAYPAL]: 'paypalAndroidEnabled',
  [PAYMENT_METHOD.PAYSTACK]: 'paystackAndroidEnabled',
  [PAYMENT_METHOD.CASHFREE]: 'cashfreeAndroidEnabled',
  [PAYMENT_METHOD.FLUTTERWAVE]: 'flutterwaveEnabled',
};

export default function PaymentMethodSelector({
  selectedMethod,
  onChange,
  appSettings,
  disabled = false,
}) {
  const t = useT();
  const availableMethods = METHODS.filter(({ id }) => {
    const switchKey = GATEWAY_SWITCH_MAP[id];
    if (!switchKey) return false;
    return !!appSettings?.[switchKey];
  });

  if (availableMethods.length === 0) {
    return (
      <div className="glass-2 rounded-2xl border border-card-border p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
          <WalletCards className="h-7 w-7 text-foreground-muted" />
        </div>
        <p className="text-sm font-medium">No payment gateways available</p>
        <p className="mt-1 text-xs text-foreground-muted">
          Please contact support or try again later.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {availableMethods.map(({ id, label, description, Icon }) => {
        const isSelected = selectedMethod === id;
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => !disabled && onChange?.(id)}
            className={`w-full glass-2 rounded-2xl p-3 md:p-4 flex items-center gap-2 md:gap-3 transition-all border-2 cursor-pointer ${isSelected
                ? 'border-purple-primary-from shadow-lg shadow-purple-primary-from/20'
                : 'border-card-border hover:border-purple-primary-from/50'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            <Icon className="w-5 h-5 md:w-6 md:h-6" />
            <div className="text-left flex-1">
              <p className="font-medium text-sm md:text-base">
                {label.includes('_') ? t(label) : label}
              </p>
              <p className="text-[10px] md:text-xs text-foreground-muted">
                {description.includes('_') ? t(description) : description}
              </p>
            </div>
            {isSelected && (
              <div className="w-4 h-4 md:w-5 md:h-5 rounded-full bg-purple-primary-from flex items-center justify-center">
                <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-white" />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

