/**
 * Load Razorpay checkout script and return a promise that resolves with the Razorpay constructor.
 */
export function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Razorpay) return Promise.resolve(window.Razorpay);

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(window.Razorpay);
    script.onerror = () => reject(new Error('Failed to load Razorpay'));
    document.body.appendChild(script);
  });
}

/**
 * Open Razorpay checkout.
 * @param {Object} options - { keyId, orderId, amount, currency, name, description }
 * @param {number} options.amount - Must match the order: smallest currency unit (paise for INR, cents for USD).
 * @returns {Promise<{ razorpay_payment_id, razorpay_order_id, razorpay_signature }>}
 */
export function openRazorpayCheckout(options) {
  const { keyId, orderId, amount, currency, name = process.env.NEXT_PUBLIC_PROJECT_NAME, description = 'Payment' } = options;
  const amountSubunits = Math.round(Number(amount));
  if (!Number.isFinite(amountSubunits) || amountSubunits <= 0) {
    return Promise.reject(new Error('Invalid Razorpay amount'));
  }
  return loadRazorpayScript().then((Razorpay) => {
    return new Promise((resolve, reject) => {
      const rzp = new Razorpay({
        key: keyId,
        order_id: orderId,
        amount: amountSubunits,
        currency,
        name,
        description,
        handler(response) {
          resolve(response);
        },
        modal: {
          ondismiss: () => {
            reject(new Error('Payment cancelled'));
          },
        },
      });
      rzp.open();
    });
  });
}
