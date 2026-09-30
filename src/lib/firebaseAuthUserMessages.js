/**
 * Maps Firebase Auth error codes to short, user-facing messages (no SDK prefixes).
 * @param {unknown} err - Firebase AuthError or similar (expects `code` string).
 * @returns {string}
 */
export function getFirebaseAuthUserMessage(err) {
  const code = typeof err?.code === 'string' ? err.code : '';
  const message = typeof err?.message === 'string' ? err.message : '';

  const byCode = {
    'auth/popup-closed-by-user': 'Sign-in was closed before it finished. Try again when you’re ready.',
    'auth/cancelled-popup-request': 'Only one sign-in window can be open at a time. Close the other one and try again.',
    'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups for this site and try again.',
    'auth/network-request-failed': 'Network problem. Check your connection and try again.',
    'auth/internal-error': 'Something went wrong while signing in. Please try again in a moment.',
    'auth/too-many-requests': 'Too many attempts. Wait a bit and try again.',
    'auth/user-disabled': 'This account is disabled. Contact support if you need help.',
    'auth/user-not-found': 'No account found for that sign-in. Try a different method.',
    'auth/invalid-email': 'That email doesn’t look valid. Check and try again.',
    'auth/wrong-password': 'Incorrect password. Try again or reset your password.',
    'auth/invalid-credential': 'Sign-in didn’t work. Try again or use another method.',
    'auth/account-exists-with-different-credential': 'An account already exists with this email using a different sign-in method.',
    'auth/email-already-in-use': 'That email is already in use.',
    'auth/operation-not-allowed': 'This sign-in method isn’t enabled. Contact support.',
    'auth/requires-recent-login': 'For security, sign out and sign in again, then retry.',
    'auth/web-storage-unsupported': 'This browser doesn’t support sign-in storage. Try another browser.',
  };

  if (code && byCode[code]) return byCode[code];

  // Parse "Firebase: Error (auth/xyz)." from message if code missing
  const m = message.match(/\(auth\/[^)]+\)/);
  if (m) {
    const extracted = m[0].slice(1, -1); // auth/...
    if (byCode[extracted]) return byCode[extracted];
  }

  if (message && !/^Firebase:\s*Error\s*\(/i.test(message)) {
    return message;
  }

  return 'Couldn’t sign in. Please try again.';
}
