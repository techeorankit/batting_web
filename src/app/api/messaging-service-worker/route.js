/**
 * Serves the Firebase Messaging service worker script with config from env
 * (same NEXT_PUBLIC_* keys as src/lib/firebase.js). Registered at /firebase-messaging-sw.js via rewrite.
 */

const FIREBASE_JS_VERSION = '12.8.0';

export async function GET() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
  };

  const configLiteral = JSON.stringify(config);
  const body = `importScripts(
  'https://www.gstatic.com/firebasejs/${FIREBASE_JS_VERSION}/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/${FIREBASE_JS_VERSION}/firebase-messaging-compat.js'
);
firebase.initializeApp(${configLiteral});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || '';
  const bodyText = notification.body || data.body || '';
  const image = notification.image || data.image;
  const options = {
    body: bodyText,
    data: payload.data || {},
    icon: '/favicon.ico',
  };
  if (image) {
    options.image = image;
  }
  return self.registration.showNotification(title, options);
});
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'private, no-cache, no-store, must-revalidate',
    },
  });
}
