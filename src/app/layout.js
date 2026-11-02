// import { Plus_Jakarta_Sans } from 'next/font/google';
import { Inter } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { isRtl } from '@/i18n/locales';
import './globals.css';
import { Providers } from './providers';
import GlobalLoginBoundary from '@/components/GlobalLoginBoundary';
import AppShell from '@/components/AppShell';
import AuthHydrator from '@/components/AuthHydrator';
import AuthGate from '@/components/AuthGate';

// const plusJakarta = Plus_Jakarta_Sans({
//   variable: '--font-plus-jakarta',
//   subsets: ['latin'],
//   weight: ['400', '500', '600', '700'],
// });

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata = {
  title: `${process.env.NEXT_PUBLIC_PROJECT_NAME} - Discover`,
  description: 'Connect with amazing people, streamers and professionals',
  applicationName: `${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icons/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: [{ url: '/favicon.ico' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: `${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
    statusBarStyle: 'black-translucent',
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-title': `${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: process.env.NEXT_PUBLIC_THEME_COLOR || '#1a0033',
  colorScheme: 'dark',
};

export default async function RootLayout({ children }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const dir = isRtl(locale) ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir} data-brand={process.env.NEXT_PUBLIC_BRAND || undefined}>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>
          <NextIntlClientProvider messages={messages} locale={locale}>
            <AuthHydrator>
              <AuthGate>
                <GlobalLoginBoundary>
                  <AppShell>{children}</AppShell>
                </GlobalLoginBoundary>
              </AuthGate>
            </AuthHydrator>
          </NextIntlClientProvider>
        </Providers>
      </body>
    </html>
  );
}
