import { getRequestConfig } from 'next-intl/server';
import { localeCodes, defaultLocale } from './locales';

export default getRequestConfig(async () => {
  let locale = defaultLocale;
  try {
    const { cookies } = await import('next/headers');
    const store = await cookies();
    const cookieLocale = store.get('NEXT_LOCALE')?.value;
    if (cookieLocale && localeCodes.includes(cookieLocale)) {
      locale = cookieLocale;
    }
  } catch (_) {
    // Server Component not available (e.g. middleware)
  }

  let messages;
  try {
    messages = (await import(`../messages/${locale}.json`)).default;
  } catch (_) {
    messages = (await import(`../messages/${defaultLocale}.json`)).default;
  }

  return {
    locale,
    messages,
    timeZone: 'UTC',
  };
});
