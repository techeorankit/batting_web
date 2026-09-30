'use client';

import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { buildFlagImageUrl } from '@/lib/api';
import countries from '../../public/countries.json';
import CountrySelect from './CountrySelect';
import { profileTemplates } from '@/data/profileTemplates';
import { useT } from '@/lib/translate';
import DatePickerField from './DatePickerField';

/** Show API `message` when error is a JSON string like {"status":false,"message":"..."}. */
function formatApiErrorMessage(error) {
  if (error == null || error === '') return null;
  const s = typeof error === 'string' ? error.trim() : String(error);
  if (s.startsWith('{') && s.includes('message')) {
    try {
      const j = JSON.parse(s);
      if (j && typeof j.message === 'string' && j.message.trim()) return j.message.trim();
    } catch {
      // ignore parse errors
    }
  }
  return s;
}

function validateDob(value) {
  if (!value || !String(value).trim()) return { ok: false, msg: 'Date of birth is required.' };
  const t = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return { ok: false, msg: 'Please select a valid date.' };
  const d = new Date(`${t}T12:00:00`);
  if (Number.isNaN(d.getTime())) return { ok: false, msg: 'Please select a valid date.' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (d > today) return { ok: false, msg: 'Date of birth cannot be in the future.' };
  const min = new Date();
  min.setFullYear(min.getFullYear() - 120);
  if (d < min) return { ok: false, msg: 'Please select a realistic date of birth.' };
  return { ok: true, msg: '' };
}

/** Dark inputs aligned with StripeBillingFields / glass inputs elsewhere in the app. */
const darkInputBase =
  'w-full px-4 py-2.5 rounded-xl border text-sm text-white placeholder:text-white/35 outline-none transition-colors';
const darkInputNormal = `${darkInputBase} border-purple-500/30 bg-white/5 focus:border-purple-400 focus:ring-1 focus:ring-purple-500/30`;
const darkInputError = `${darkInputBase} border-red-500/60 bg-white/5 focus:border-red-400 focus:ring-1 focus:ring-red-500/30`;

export default function DetailsForm({
  defaultName = '',
  defaultEmail = '',
  defaultDob = '',
  defaultCountry = '',
  defaultCountryFlag = '',
  defaultBio = '',
  defaultProfileImage = '',
  onSubmit,
  loading = false,
  error = null,
  theme = 'light',
}) {
  const t = useT();
  const [name, setName] = useState(defaultName);
  const [email] = useState(defaultEmail);
  const [dob, setDob] = useState(defaultDob);
  const [country, setCountry] = useState(defaultCountry);
  const [countryFlag, setCountryFlag] = useState(defaultCountryFlag);
  const [bio, setBio] = useState(defaultBio);
  const [profileImageUrl, setProfileImageUrl] = useState(defaultProfileImage || '');
  const [selectedImageName, setSelectedImageName] = useState('');
  const fileInputRef = useRef(null);
  const customImageObjectUrlRef = useRef('');
  const [dobError, setDobError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({
    name: '',
    email: '',
    dob: '',
    country: '',
  });

  const clearFieldError = useCallback((key) => {
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev));
  }, []);

  const applyProfileImageUrl = useCallback((nextUrl, fileName = '') => {
    if (customImageObjectUrlRef.current) {
      URL.revokeObjectURL(customImageObjectUrlRef.current);
      customImageObjectUrlRef.current = '';
    }
    if (nextUrl && nextUrl.startsWith('blob:')) {
      customImageObjectUrlRef.current = nextUrl;
    }
    setProfileImageUrl(nextUrl || '');
    setSelectedImageName(fileName);
  }, []);

  // Sync form state when default props change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(defaultName);
    setDob(defaultDob);
    setCountry(defaultCountry);
    setCountryFlag(defaultCountryFlag);
    setBio(defaultBio);
    applyProfileImageUrl(defaultProfileImage || '');
    setDobError('');
    setFieldErrors({ name: '', email: '', dob: '', country: '' });
  }, [defaultName, defaultDob, defaultCountry, defaultCountryFlag, defaultBio, defaultProfileImage, applyProfileImageUrl]);

  useEffect(() => {
    return () => {
      if (customImageObjectUrlRef.current) {
        URL.revokeObjectURL(customImageObjectUrlRef.current);
      }
    };
  }, []);

  const isDark = theme === 'dark';

  const labelClass = isDark
    ? 'block text-sm font-medium text-gray-300 mb-1'
    : 'block text-sm font-medium text-gray-700 mb-1';
  const inputClassLight =
    'w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#A78BFA] focus:ring-2 focus:ring-[#A78BFA]/25 outline-none';
  const inputClassLightError =
    'w-full px-4 py-2.5 rounded-xl border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none';
  const textareaClass = `${isDark ? darkInputNormal : inputClassLight} min-h-[80px] resize-none`;
  const hintClass = isDark ? 'text-xs text-white/45 mt-1' : 'text-xs text-gray-500 mt-1';
  const submitClass = isDark
    ? 'w-full py-3 rounded-2xl gradient-purple text-white font-semibold hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer'
    : 'w-full py-3 rounded-2xl bg-gradient-to-r from-[#7E3FFF] to-[#A56CFF] text-white font-semibold hover:shadow-[0_10px_20px_rgba(127,67,255,0.3)] disabled:opacity-70 transition-all cursor-pointer';
  const randomButtonClass = isDark
    ? 'w-full py-2.5 rounded-xl border border-purple-500/30 bg-white/5 text-gray-200 font-medium hover:bg-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer'
    : 'w-full py-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 transition-all flex items-center justify-center gap-2 cursor-pointer';
  const errorClass = isDark
    ? 'text-red-400 text-sm p-3 rounded-xl bg-red-900/30'
    : 'text-red-600 text-sm p-3 rounded-xl bg-red-50';
  const fieldMsgClass = 'text-xs text-red-400 mt-1';

  const countryOptions = useMemo(
    () =>
      Array.isArray(countries)
        ? countries.map((c) => ({
            name: c.name,
            emoji: c.emoji,
          }))
        : [],
    [],
  );

  const handleDobChange = (e) => {
    const value = e.target.value;
    setDob(value);
    clearFieldError('dob');
    const r = validateDob(value);
    setDobError(value ? (r.ok ? '' : r.msg) : '');
  };

  const handleCountryChange = (e) => {
    const value = e.target.value;
    setCountry(value);
    clearFieldError('country');

    const found = countryOptions.find((c) => c.name === value);
    if (found) {
      const flagUrl = buildFlagImageUrl(found.emoji);
      setCountryFlag(flagUrl);
    } else {
      setCountryFlag('');
    }
  };

  const handleRandomGenerate = () => {
    const randomTemplate = profileTemplates[Math.floor(Math.random() * profileTemplates.length)];

    setName(defaultName || '');

    const ageNum = Number(randomTemplate.age);
    const y = new Date().getFullYear() - (Number.isFinite(ageNum) && ageNum > 0 ? ageNum : 25);
    setDob(`${y}-06-15`);

    setCountry(randomTemplate.country);

    const found = countryOptions.find((c) => c.name === randomTemplate.country);
    if (found) {
      const flagUrl = buildFlagImageUrl(found.emoji);
      setCountryFlag(flagUrl);
    } else {
      setCountryFlag(buildFlagImageUrl(randomTemplate.countryFlag));
    }

    setBio(randomTemplate.bio);
    setDobError('');
    setFieldErrors({ name: '', email: '', dob: '', country: '' });
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    applyProfileImageUrl(objectUrl, file.name);
  };

  const validate = () => {
    const next = { name: '', email: '', dob: '', country: '' };
    if (!name?.trim()) next.name = 'Name is required.';
    if (!email?.trim()) next.email = 'Email is required.';
    const dobCheck = validateDob(dob);
    if (!dobCheck.ok) next.dob = dobCheck.msg;
    if (!country?.trim()) next.country = 'Country is required.';
    return next;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const dobCheck = validateDob(dob);
    setDobError(dob ? (dobCheck.ok ? '' : dobCheck.msg) : '');

    const nextErrors = validate();
    setFieldErrors(nextErrors);
    if (nextErrors.name || nextErrors.email || nextErrors.dob || nextErrors.country) {
      return;
    }

    onSubmit({
      name,
      email,
      dob: dob.trim(),
      country,
      countryFlag,
      bio,
      profileImageUrl: profileImageUrl || '',
    });
  };

  const inputClassFor = (key) => {
    if (isDark) return fieldErrors[key] ? darkInputError : darkInputNormal;
    return fieldErrors[key] ? inputClassLightError : inputClassLight;
  };

  const isSubmitDisabled = loading || !!dobError;

  const displayError = useMemo(() => formatApiErrorMessage(error), [error]);

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={`space-y-4 max-h-[calc(100vh-280px)] overflow-y-auto pr-2 ${isDark ? 'details-form-scrollbar-dark' : 'details-form-scrollbar-light'}`}
    >
      {displayError ? <p className={errorClass}>{displayError}</p> : null}

      <div className="flex flex-col items-center gap-2">
        <p className={`text-xs ${isDark ? 'text-white/60' : 'text-gray-500'}`}>Profile photo</p>
        <div
          className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border ${
            isDark ? 'border-purple-500/40 bg-white/5' : 'border-gray-200 bg-gray-50'
          }`}
        >
          {profileImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profileImageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-xs text-white/50">
              No image
            </div>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={randomButtonClass}
        >
          <span>{profileImageUrl ? 'Change photo' : 'Select photo'}</span>
        </button>
        {selectedImageName ? (
          <p className={hintClass}>{selectedImageName}</p>
        ) : null}
      </div>

      <div>
        <label className={labelClass}>{t('name')}</label>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            clearFieldError('name');
          }}
          className={inputClassFor('name')}
          placeholder={t('your_name')}
        />
        {fieldErrors.name ? <p className={fieldMsgClass}>{fieldErrors.name}</p> : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="details-form-dob">
          Date of birth
        </label>
        <DatePickerField
          id="details-form-dob"
          value={dob}
          onChange={(next) => handleDobChange({ target: { value: next } })}
          className={inputClassFor('dob')}
          max={new Date().toISOString().slice(0, 10)}
          fromYear={new Date().getFullYear() - 120}
          toYear={new Date().getFullYear()}
          placeholder="Select date"
          aria-label="Date of birth"
        />
        {(fieldErrors.dob || dobError) && <p className={fieldMsgClass}>{fieldErrors.dob || dobError}</p>}
      </div>

      <div>
        <label className={labelClass}>{t('country')}</label>
        <CountrySelect
          value={country}
          onChange={handleCountryChange}
          options={countryOptions}
          className=""
          theme={theme}
          invalid={!!fieldErrors.country}
        />
        {fieldErrors.country ? <p className={fieldMsgClass}>{fieldErrors.country}</p> : null}
        <p className={hintClass}>{t('we_use_this_to_show_your_country_and_flag')}</p>
      </div>

      <div>
        <label className={labelClass}>{t('bio')}</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className={textareaClass}
          placeholder={t('tell_us_a_bit_about_yourself')}
          rows={3}
        />
        <p className={hintClass}>{t('optional_a_short_description_that_appears_on_your_profile')}</p>
      </div>

      <button type="button" onClick={handleRandomGenerate} className={randomButtonClass}>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
        <span>{t('random_generate')}</span>
      </button>

      <button type="submit" disabled={isSubmitDisabled} className={submitClass}>
        {loading ? t('signing_in') : t('submit')}
      </button>
    </form>
  );
}
