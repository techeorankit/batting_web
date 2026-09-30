'use client';

import { useT } from '@/lib/translate';

/**
 * Default billing form state from the logged-in profile (user can edit before paying).
 */
export function stripeBillingFromProfile(profileUser) {
  const rawCountry = (profileUser?.country || 'IN').toString().trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry)
    ? rawCountry
    : rawCountry.replace(/[^A-Z]/g, '').slice(0, 2) || 'IN';

  return {
    name: (
      profileUser?.name ||
      profileUser?.username ||
      profileUser?.displayName ||
      ''
    ).trim(),
    email: (profileUser?.email || '').trim(),
    line1: (
      profileUser?.addressLine1 ||
      profileUser?.address?.line1 ||
      ''
    ).trim(),
    city: (profileUser?.city || profileUser?.address?.city || '').trim(),
    state: (profileUser?.state || profileUser?.address?.state || '').trim(),
    postal_code: (
      profileUser?.postalCode ||
      profileUser?.postal_code ||
      profileUser?.address?.postal_code ||
      ''
    ).trim(),
    country,
  };
}

export function validateStripeBilling(form) {
  if (!form.name?.trim()) return 'Please enter your full name.';
  if (!form.email?.trim()) return 'Please enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    return 'Please enter a valid email address.';
  }
  if (!form.line1?.trim()) return 'Please enter your street address.';
  if (!form.city?.trim()) return 'Please enter your city.';
  if (!form.postal_code?.trim()) return 'Please enter your postal code.';
  const c = (form.country || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) {
    return 'Please enter a 2-letter country code (e.g. US, IN).';
  }
  return null;
}

/** Shape expected by StripeCardForm and purchasePlan billing_details. */
export function stripeBillingToDetails(form) {
  const name = form.name?.trim();
  const email = form.email?.trim();
  const country = (form.country || '').trim().toUpperCase().slice(0, 2);
  return {
    email: email || undefined,
    name: name || undefined,
    address: {
      line1: form.line1?.trim() || undefined,
      city: form.city?.trim() || undefined,
      state: form.state?.trim() || undefined,
      postal_code: form.postal_code?.trim() || undefined,
      country: country || undefined,
    },
  };
}

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-purple-500/30 bg-white/5 text-white placeholder:text-white/35 focus:border-purple-400 focus:ring-1 focus:ring-purple-500/30 outline-none text-sm';
const labelClass = 'block text-xs font-medium text-white/70 mb-1';

export default function StripeBillingFields({ value, onChange, disabled }) {
  const t = useT();
  const patch = (key, v) => onChange({ ...value, [key]: v });

  return (
    <div className="space-y-3">
      <p className="text-xs text-foreground-muted mb-1">
        {t('billing_details')}
      </p>
      <div>
        <label className={labelClass} htmlFor="stripe-bill-name">
          {t('full_name')}
        </label>
        <input
          id="stripe-bill-name"
          type="text"
          autoComplete="name"
          className={inputClass}
          value={value.name}
          onChange={(e) => patch('name', e.target.value)}
          disabled={disabled}
          placeholder={t('name_on_card')}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="stripe-bill-email">
          {t('email')}
        </label>
        <input
          id="stripe-bill-email"
          type="email"
          autoComplete="email"
          className={inputClass}
          value={value.email}
          onChange={(e) => patch('email', e.target.value)}
          disabled={disabled}
          placeholder={t('you_example_com')}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="stripe-bill-line1">
          {t('address_line_1')}
        </label>
        <input
          id="stripe-bill-line1"
          type="text"
          autoComplete="address-line1"
          className={inputClass}
          value={value.line1}
          onChange={(e) => patch('line1', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass} htmlFor="stripe-bill-city">
            {t('city')}
          </label>
          <input
            id="stripe-bill-city"
            type="text"
            autoComplete="address-level2"
            className={inputClass}
            value={value.city}
            onChange={(e) => patch('city', e.target.value)}
            disabled={disabled}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="stripe-bill-state">
            {t('state_region')}
          </label>
          <input
            id="stripe-bill-state"
            type="text"
            autoComplete="address-level1"
            className={inputClass}
            value={value.state}
            onChange={(e) => patch('state', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass} htmlFor="stripe-bill-postal">
            {t('postal_code')}
          </label>
          <input
            id="stripe-bill-postal"
            type="text"
            autoComplete="postal-code"
            className={inputClass}
            value={value.postal_code}
            onChange={(e) => patch('postal_code', e.target.value)}
            disabled={disabled}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="stripe-bill-country">
            {t('country')}
          </label>
          <input
            id="stripe-bill-country"
            type="text"
            autoComplete="country"
            maxLength={2}
            className={`${inputClass} uppercase`}
            value={value.country}
            onChange={(e) =>
              patch(
                'country',
                e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2),
              )
            }
            disabled={disabled}
            placeholder="US"
          />
        </div>
      </div>
    </div>
  );
}
