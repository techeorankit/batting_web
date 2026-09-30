const STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_translations_cache_v1`;

function safeJsonParse(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadTranslationCache() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return safeJsonParse(raw);
  } catch {
    return null;
  }
}

export function saveTranslationCache(nextPartial) {
  if (typeof window === 'undefined') return;
  try {
    const prev = loadTranslationCache() || {};
    const next = { ...prev, ...(nextPartial || {}) };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function clearTranslationCache() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

