/**
 * Supported locales (20): Arabic, Bengali, Chinese, English, French, German,
 * Hindi, Italian, Indonesian, Korean, Portuguese, Russian, Spanish, Swahili,
 * Turkish, Telugu, Tamil, Urdu, Japanese, Marathi.
 */
export const locales = [
  { code: 'ar', name: 'Arabic' },
  { code: 'bn', name: 'Bengali' },
  { code: 'zh', name: 'Chinese' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'hi', name: 'Hindi' },
  { code: 'it', name: 'Italian' },
  { code: 'id', name: 'Indonesian' },
  { code: 'ko', name: 'Korean' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'es', name: 'Spanish' },
  { code: 'sw', name: 'Swahili' },
  { code: 'tr', name: 'Turkish' },
  { code: 'te', name: 'Telugu' },
  { code: 'ta', name: 'Tamil' },
  { code: 'ur', name: 'Urdu' },
  { code: 'ja', name: 'Japanese' },
  { code: 'mr', name: 'Marathi' },
];

export const localeCodes = locales.map((l) => l.code);

/** RTL for Arabic and Urdu */
export const rtlLocales = ['ar', 'ur'];

export function isRtl(locale) {
  return rtlLocales.includes(locale);
}

export const defaultLocale = 'en';
