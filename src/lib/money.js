/**
 * Normalize a plan price (major currency unit) into a safe 2-decimal number/string.
 * Backend expects major units; Razorpay checkout expects smallest-unit integer (handled separately).
 */
export function normalizeMajorAmount(input) {
  const raw =
    typeof input === 'string' && input.trim() !== '' ? input.trim() : input;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error('Invalid amount');
  }
  // Avoid negative/zero or absurdly large amounts that can trigger gateway limits.
  if (n <= 0) {
    throw new Error('Amount must be greater than 0');
  }
  if (n > 1_000_000) {
    throw new Error('Amount is too large');
  }
  // Force 2-decimal precision in major units.
  const rounded = Math.round(n * 100) / 100;
  // Guard against floating point anomalies that still produce 0.
  if (!(rounded > 0)) {
    throw new Error('Invalid amount');
  }
  return {
    amountMajorNumber: rounded,
    amountMajorString: rounded.toFixed(2),
  };
}

/**
 * Convert a major-unit amount to smallest-unit integer for currencies with 2 decimals.
 * If your currency has a different minor unit exponent, extend this mapping.
 */
export function majorToSubunits2(amountMajor) {
  const n = Number(amountMajor);
  if (!Number.isFinite(n)) throw new Error('Invalid amount');
  const sub = Math.round(n * 100);
  if (!Number.isSafeInteger(sub) || sub <= 0) throw new Error('Invalid amount');
  return sub;
}

