/**
 * Turn raw payment errors into short, user-facing copy (display only).
 * @param {unknown} raw - string or Error
 * @returns {string}
 */
export function formatPaymentErrorForDisplay(raw) {
  const s =
    typeof raw === 'string'
      ? raw
      : raw?.response?.data?.message || raw?.message || '';
  const t = String(s || '').trim();
  if (!t) return 'Something went wrong with payment. Please try again.';

  const lower = t.toLowerCase();

  if (lower === 'payment cancelled' || lower.includes('payment cancelled')) {
    return 'Payment was cancelled. You can choose another payment method or try again.';
  }
  if (lower.includes('razorpay is not configured')) {
    return 'Online payment isn’t available right now. Try another method or contact support.';
  }
  if (lower.includes('stripe') && lower.includes('not configured')) {
    return 'Card payment isn’t available right now. Try another method or contact support.';
  }
  if (lower.includes('please enter your full name') || lower.includes('full name')) {
    return 'Please enter your full name in the billing details above.';
  }

  return t;
}
