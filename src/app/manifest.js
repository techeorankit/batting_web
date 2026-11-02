export default function manifest() {
  return {
    name: `${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
    short_name: `${process.env.NEXT_PUBLIC_PROJECT_NAME}`,
    description: 'Connect with amazing people, streamers and professionals',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: process.env.NEXT_PUBLIC_THEME_COLOR || '#1a0033',
    background_color: process.env.NEXT_PUBLIC_THEME_COLOR || '#1a0033',
    icons: [
      { src: '/icons/icon-72.png', sizes: '72x72', type: 'image/png' },
      { src: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' },
      { src: '/icons/icon-128.png', sizes: '128x128', type: 'image/png' },
      { src: '/icons/icon-144.png', sizes: '144x144', type: 'image/png' },
      { src: '/icons/icon-152.png', sizes: '152x152', type: 'image/png' },
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-384.png', sizes: '384x384', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    screenshots: [
      {
        src: '/screenshots/home-mobile.png',
        sizes: '438x521',
        type: 'image/png',
        form_factor: 'narrow',
      },
      {
        src: '/screenshots/home-desktop.png',
        sizes: '1880x1028',
        type: 'image/png',
        form_factor: 'wide',
      },
    ],
  };
}
