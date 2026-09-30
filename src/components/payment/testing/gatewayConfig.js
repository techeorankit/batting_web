export const PAYMENT_GATEWAY = {
  STRIPE: 'stripe',
  RAZORPAY: 'razorpay',
  PAYPAL: 'paypal',
  PAYSTACK: 'paystack',
  CASHFREE: 'cashfree',
  FLUTTERWAVE: 'flutterwave',
};

export const PAYSTACK_FLUTTERWAVE_CURRENCY = {
  code: 'NGN',
  symbol: '₦',
  name: 'Nigerian',
};

const GATEWAY_LIST = [
  {
    id: PAYMENT_GATEWAY.STRIPE,
    title: 'Stripe',
    description: 'Card checkout',
    getEnabled: (settings) => !!settings?.stripeEnabled,
  },
  {
    id: PAYMENT_GATEWAY.RAZORPAY,
    title: 'Razorpay',
    description: 'UPI, card and wallet',
    getEnabled: (settings) => !!settings?.razorpayEnabled,
  },
  {
    id: PAYMENT_GATEWAY.PAYPAL,
    title: 'PayPal',
    description: 'PayPal button checkout',
    getEnabled: (settings) =>
      !!settings?.paypalAndroidEnabled || !!settings?.paypalIosEnabled,
  },
  {
    id: PAYMENT_GATEWAY.PAYSTACK,
    title: 'Paystack',
    description: 'Inline checkout (NGN)',
    getEnabled: (settings) =>
      !!settings?.paystackAndroidEnabled || !!settings?.paystackIosEnabled,
  },
  {
    id: PAYMENT_GATEWAY.CASHFREE,
    title: 'Cashfree',
    description: 'Order session checkout',
    getEnabled: (settings) =>
      !!settings?.cashfreeAndroidEnabled || !!settings?.cashfreeIosEnabled,
  },
  {
    id: PAYMENT_GATEWAY.FLUTTERWAVE,
    title: 'Flutterwave',
    description: 'Inline checkout (NGN)',
    getEnabled: (settings) =>
      !!settings?.flutterwaveEnabled || !!settings?.flutterwaveIosEnabled,
  },
];

export const PAYMENT_GATEWAY_LIST = GATEWAY_LIST;

export function getGatewayCurrency(gateway, settingsCurrency) {
  if (
    gateway === PAYMENT_GATEWAY.PAYSTACK ||
    gateway === PAYMENT_GATEWAY.FLUTTERWAVE
  ) {
    return PAYSTACK_FLUTTERWAVE_CURRENCY;
  }

  return {
    code: settingsCurrency?.currencyCode || settingsCurrency?.countryCode || 'USD',
    symbol: settingsCurrency?.symbol || '$',
    name: settingsCurrency?.name || 'US Dollar',
  };
}

export function getGatewayCredentials(gateway, settings) {
  switch (gateway) {
    case PAYMENT_GATEWAY.STRIPE:
      return {
        publishableKey: settings?.stripePublishableKey || '',
        secretKey: settings?.stripeSecretKey || '',
      };
    case PAYMENT_GATEWAY.RAZORPAY:
      return {
        keyId: settings?.razorpayId || '',
        keySecret: settings?.razorpaySecretKey || '',
      };
    case PAYMENT_GATEWAY.PAYPAL:
      return {
        clientId: settings?.paypalClientId || '',
        secretKey: settings?.paypalSecretKey || '',
      };
    case PAYMENT_GATEWAY.PAYSTACK:
      return {
        publicKey: settings?.paystackPublicKey || '',
        secretKey: settings?.paystackSecretKey || '',
      };
    case PAYMENT_GATEWAY.CASHFREE:
      return {
        clientId: settings?.cashfreeClientId || '',
        clientSecret: settings?.cashfreeClientSecret || '',
      };
    case PAYMENT_GATEWAY.FLUTTERWAVE:
      return {
        publicKey: settings?.flutterwaveId || '',
      };
    default:
      return {};
  }
}

export function getRequiredCredentialErrors(gateway, credentials) {
  const missing = [];
  if (gateway === PAYMENT_GATEWAY.STRIPE) {
    if (!credentials?.secretKey) missing.push('Stripe secret key');
  }
  if (gateway === PAYMENT_GATEWAY.RAZORPAY) {
    if (!credentials?.keyId) missing.push('Razorpay key ID');
    if (!credentials?.keySecret) missing.push('Razorpay secret key');
  }
  if (gateway === PAYMENT_GATEWAY.PAYPAL) {
    if (!credentials?.clientId) missing.push('PayPal client ID');
  }
  if (gateway === PAYMENT_GATEWAY.PAYSTACK) {
    if (!credentials?.publicKey) missing.push('Paystack public key');
  }
  if (gateway === PAYMENT_GATEWAY.CASHFREE) {
    if (!credentials?.clientId) missing.push('Cashfree client ID');
    if (!credentials?.clientSecret) missing.push('Cashfree client secret');
  }
  if (gateway === PAYMENT_GATEWAY.FLUTTERWAVE) {
    if (!credentials?.publicKey) missing.push('Flutterwave public key');
  }
  return missing;
}
