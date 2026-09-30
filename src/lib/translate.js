import { useMemo } from 'react';
import { useSelector } from 'react-redux';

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
    const raw = Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
    const value = raw == null ? k : String(raw);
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
