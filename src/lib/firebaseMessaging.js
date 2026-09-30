import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { app } from './firebase';

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
const STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_fcm_token`;
const FCM_SERVICE_WORKER_URL = '/firebase-messaging-sw.js';
const FCM_SERVICE_WORKER_SCOPE = '/firebase-cloud-messaging-push-scope/';

/**
 * Normalize FCM payload for in-app UI (notification vs data-only).
 * @param {import('firebase/messaging').MessagePayload | null | undefined} payload
 * @returns {{ title: string; body: string; imageUrl: string | null; url: string | null } | null}
 */
export function normalizeFcmDisplayPayload(payload) {
  if (!payload) return null;
  const n = payload.notification;
  const d = payload.data || {};
  const title = (n?.title ?? d.title ?? '').toString().trim();
  const body = (n?.body ?? d.body ?? '').toString().trim();
  const imageRaw = n?.image ?? d.image ?? null;
  const imageUrl = imageRaw != null && String(imageRaw).trim() ? String(imageRaw).trim() : null;
  const urlRaw = payload.fcmOptions?.link ?? d.url ?? d.click_action ?? null;
  const url = urlRaw != null && String(urlRaw).trim() ? String(urlRaw).trim() : null;
  if (!title && !body && !imageUrl) return null;
  return { title: title || process.env.NEXT_PUBLIC_PROJECT_NAME, body, imageUrl, url };
}

/**
 * Subscribe to foreground FCM messages. Caller must call the returned unsubscribe on cleanup.
 * @param {(payload: import('firebase/messaging').MessagePayload) => void} handler
 * @returns {Promise<() => void>}
 */
export async function subscribeForegroundFcmMessages(handler) {
  if (typeof window === 'undefined' || !app) return () => {};
  try {
    if (!(await isSupported())) return () => {};
  } catch {
    return () => {};
  }
  const messaging = getMessaging(app);
  return onMessage(messaging, handler);
}

async function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const legacyRegistration = registrations.find((registration) => {
      const scriptUrl = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL;
      if (!scriptUrl || !scriptUrl.endsWith(FCM_SERVICE_WORKER_URL)) return false;
      try {
        const scopePath = new URL(registration.scope).pathname;
        return scopePath === '/';
      } catch {
        return false;
      }
    });

    if (legacyRegistration) {
      await legacyRegistration.unregister();
    }
  } catch {
    // Ignore lookup errors and continue registration.
  }

  return navigator.serviceWorker.register(FCM_SERVICE_WORKER_URL, {
    scope: FCM_SERVICE_WORKER_SCOPE,
  });
}

export async function ensureFcmToken() {
  if (typeof window === 'undefined') return null;
  if (!VAPID_KEY) return null;
  try {
    if (!(await isSupported())) return null;
  } catch {
    return null;
  }

  const existing = window.localStorage.getItem(STORAGE_KEY);
  if (existing) return existing;

  if (!app || !('Notification' in window)) return null;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  const swRegistration = await registerServiceWorker();
  const messaging = getMessaging(app);

  const token = await getToken(messaging, {
    
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: swRegistration || undefined,
  });

  if (token) {
    window.localStorage.setItem(STORAGE_KEY, token);
  }

  return token || null;
}

