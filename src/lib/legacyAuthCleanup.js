"use client";

const TOKEN_COOKIE_NAME = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_firebase_token`;
const UID_COOKIE_NAME = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_firebase_uid`;
const TOKEN_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_firebase_token`;
const UID_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_firebase_uid`;
const USER_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_user`;

function deleteCookie(name) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
}

/**
 * Removes legacy Firebase JWT / uid persistence from cookies and localStorage.
 * Safe to call on every app boot and on logout.
 */
export function clearLegacyAuthStorage() {
  deleteCookie(TOKEN_COOKIE_NAME);
  deleteCookie(UID_COOKIE_NAME);

  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(UID_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore localStorage errors
  }
}
