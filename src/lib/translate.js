import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import defaultMessages from '@/messages/web.en.json';

// Last resort for a key with no translation and no bundled default: "some_key" -> "Some key".
function humanizeKey(key) {
  const text = key.replace(/_+/g, ' ').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function interpolate(template, vars) {
  if (template == null) return '';
  const str = String(template);
  if (!vars || typeof vars !== 'object') return str;

  return str.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    if (!Object.prototype.hasOwnProperty.call(vars, key)) return '';
    const v = vars[key];
    return v == null ? '' : String(v);
  });
}

export function createTranslator(translations) {
  const dict = translations && typeof translations === 'object' ? translations : {};
  return (key, vars) => {
    if (!key) return '';
    const k = String(key);
    // Backend translations win; the bundled English defaults cover keys the backend has not been given yet.
    const raw = Object.prototype.hasOwnProperty.call(dict, k)
      ? dict[k]
      : Object.prototype.hasOwnProperty.call(defaultMessages, k)
        ? defaultMessages[k]
        : null;
    const value = raw == null ? humanizeKey(k) : String(raw);
    return interpolate(value, vars);
  };
}

export function useT() {
  const selectedLanguageCode = useSelector((s) => s.translation?.selectedLanguageCode);
  const translationsByLanguageCode = useSelector((s) => s.translation?.translationsByLanguageCode);

  return useMemo(() => {
    const translations =
      (selectedLanguageCode &&
        translationsByLanguageCode &&
        translationsByLanguageCode[selectedLanguageCode]) ||
      {};
    return createTranslator(translations);
  }, [selectedLanguageCode, translationsByLanguageCode]);
}
