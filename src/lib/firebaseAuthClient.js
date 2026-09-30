'use client';

/**
 * Thin wrapper around Firebase client SDK so we can:
 * - Gracefully handle "Firebase not configured" in non-auth flows
 * - Centralise imports for tree-shaking.
 */

let firebaseAuth = null;

try {
  // Lazy import to avoid breaking builds when Firebase env vars are missing.
  const { auth } = require('./firebase');
  firebaseAuth = auth || null;
} catch {
  firebaseAuth = null;
}

export function onAuthStateChanged(callback) {
  if (!firebaseAuth || !firebaseAuth.onAuthStateChanged) {
    // No-op unsubscribe
    return () => {};
  }
  return firebaseAuth.onAuthStateChanged(callback);
}

export function onIdTokenChanged(callback) {
  if (!firebaseAuth || !firebaseAuth.onIdTokenChanged) {
    return () => {};
  }
  return firebaseAuth.onIdTokenChanged(callback);
}

/**
 * @param {object} user - Firebase user
 * @param {boolean} [forceRefresh=false] - If true, forces token refresh (use on app load to avoid stale tokens).
 */
export async function getIdToken(user, forceRefresh = false) {
  if (!user || typeof user.getIdToken !== 'function') return null;
  return user.getIdToken(forceRefresh);
}

export async function signOutFirebaseUser() {
  if (!firebaseAuth) return;
  const { signOut } = await import('firebase/auth');
  await signOut(firebaseAuth);
}

