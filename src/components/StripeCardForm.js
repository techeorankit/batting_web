'use client';

import { useRef, useImperativeHandle, forwardRef } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: '16px',
      color: '#ffffff',
      '::placeholder': { color: '#aab7c4' },
      iconColor: '#c4f0ff',
    },
    invalid: {
      color: '#fa755a',
      iconColor: '#fa755a',
    },
  },
};

/**
 * Renders Stripe CardElement. Must be used inside <Elements stripe={stripePromise}>.
 * Exposes getPaymentMethod() via ref to create a PaymentMethod with billing_details.
 */
const StripeCardForm = forwardRef(function StripeCardForm(
  { billingDetails = {}, disabled = false, className = '' },
  ref,
) {
  const stripe = useStripe();
  const elements = useElements();

  useImperativeHandle(
    ref,
    () => ({
      async getPaymentMethod() {
        if (!stripe || !elements) {
          throw new Error('Stripe has not loaded yet');
        }
        const cardElement = elements.getElement(CardElement);
        if (!cardElement) {
          throw new Error('Card element not found');
        }
        const { error, paymentMethod } = await stripe.createPaymentMethod({
          type: 'card',
          card: cardElement,
          billing_details: {
            email: billingDetails.email || undefined,
            name: billingDetails.name || undefined,
            address: billingDetails.address
              ? {
                  line1: billingDetails.address.line1 || undefined,
                  city: billingDetails.address.city || undefined,
                  state: billingDetails.address.state || undefined,
                  postal_code: billingDetails.address.postal_code || undefined,
                  country: billingDetails.address.country || undefined,
                }
              : undefined,
          },
        });
        if (error) {
          throw new Error(error.message || 'Failed to create payment method');
        }
        return paymentMethod;
      },
    }),
    [stripe, elements, billingDetails],
  );

  return (
    <div className={className}>
      <CardElement options={CARD_ELEMENT_OPTIONS} />
    </div>
  );
});

export default StripeCardForm;
