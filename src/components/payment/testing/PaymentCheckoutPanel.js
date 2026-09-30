'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PAYMENT_GATEWAY } from '@/components/payment/testing/gatewayConfig';

const SCRIPT_STATE = {};

function loadExternalScript(src) {
  if (SCRIPT_STATE[src] === 'loaded') return Promise.resolve();
  if (SCRIPT_STATE[src] === 'loading') {
    return new Promise((resolve, reject) => {
      const timer = setInterval(() => {
        if (SCRIPT_STATE[src] === 'loaded') {
          clearInterval(timer);
          resolve();
        }
        if (SCRIPT_STATE[src] === 'failed') {
          clearInterval(timer);
          reject(new Error('Failed to load script'));
        }
      }, 100);
    });
  }

  SCRIPT_STATE[src] = 'loading';
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      SCRIPT_STATE[src] = 'loaded';
      resolve();
    };
    script.onerror = () => {
      SCRIPT_STATE[src] = 'failed';
      reject(new Error('Failed to load script'));
    };
    document.body.appendChild(script);
  });
}

export default function PaymentCheckoutPanel({
  selectedGateway,
  session,
  processing = false,
  onStripeStart,
  onRazorpayStart,
  onPaystackStart,
  onFlutterwaveStart,
  onCashfreeStart,
  onPaypalSuccess,
  onError,
}) {
  const paypalRef = useRef(null);
  const [paypalReady, setPaypalReady] = useState(false);

  const paypalClientId = useMemo(
    () => session?.raw?.clientId || '',
    [session?.raw?.clientId],
  );

  useEffect(() => {
    if (selectedGateway !== PAYMENT_GATEWAY.PAYPAL) return undefined;
    if (!session || !paypalClientId || !paypalRef.current) return undefined;

    let cancelled = false;
    const paypalNode = paypalRef.current;
    const amount = String(session?.raw?.amount ?? session?.amount ?? '');
    const currency = String(session?.raw?.currency ?? session?.currency ?? '');
    const src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(paypalClientId)}&currency=${encodeURIComponent(currency || 'USD')}`;

    const renderButtons = async () => {
      try {
        setPaypalReady(false);
        await loadExternalScript(src);
        if (cancelled || !window.paypal || !paypalNode) return;
        paypalNode.innerHTML = '';
        window.paypal
          .Buttons({
            createOrder: (_data, actions) =>
              actions.order.create({
                purchase_units: [
                  {
                    amount: {
                      value: amount,
                      currency_code: currency || 'USD',
                    },
                  },
                ],
              }),
            onApprove: async (_data, actions) => {
              const details = await actions.order.capture();
              onPaypalSuccess?.(details);
            },
            onCancel: () => {
              onError?.('PayPal payment was cancelled.');
            },
            onError: () => {
              onError?.('PayPal payment failed.');
            },
          })
          .render(paypalNode);
        setPaypalReady(true);
      } catch {
        onError?.('Unable to load PayPal checkout.');
      }
    };

    renderButtons();
    return () => {
      cancelled = true;
      if (paypalNode) {
        paypalNode.innerHTML = '';
      }
    };
  }, [selectedGateway, session, paypalClientId, onPaypalSuccess, onError]);

  if (!selectedGateway || !session) {
    return (
      <div className="rounded-xl border border-card-border bg-white/5 px-4 py-3 text-sm text-foreground-muted">
        Select a gateway and click continue to initialize checkout.
      </div>
    );
  }

  if (selectedGateway === PAYMENT_GATEWAY.PAYPAL) {
    return (
      <div className="rounded-xl border border-card-border bg-white/5 p-4">
        <p className="text-sm text-foreground-muted mb-3">
          Proceed using PayPal secure checkout.
        </p>
        {!paypalReady ? (
          <p className="text-xs text-foreground-muted mb-2">Loading PayPal...</p>
        ) : null}
        <div ref={paypalRef} />
      </div>
    );
  }

  const actionMap = {
    [PAYMENT_GATEWAY.STRIPE]: {
      title: 'Open Stripe Checkout',
      onClick: onStripeStart,
    },
    [PAYMENT_GATEWAY.RAZORPAY]: {
      title: 'Open Razorpay Checkout',
      onClick: onRazorpayStart,
    },
    [PAYMENT_GATEWAY.PAYSTACK]: {
      title: 'Open Paystack Checkout',
      onClick: onPaystackStart,
    },
    [PAYMENT_GATEWAY.CASHFREE]: {
      title: 'Open Cashfree Checkout',
      onClick: onCashfreeStart,
    },
    [PAYMENT_GATEWAY.FLUTTERWAVE]: {
      title: 'Open Flutterwave Checkout',
      onClick: onFlutterwaveStart,
    },
  };

  const action = actionMap[selectedGateway];
  if (!action) return null;

  return (
    <div className="rounded-xl border border-card-border bg-white/5 p-4">
      <button
        type="button"
        onClick={action.onClick}
        disabled={processing}
        className="w-full rounded-xl bg-purple-primary-from hover:opacity-90 transition-opacity px-4 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {processing ? 'Processing...' : action.title}
      </button>
    </div>
  );
}
