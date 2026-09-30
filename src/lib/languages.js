/**
 * Helpers for /languages.json (public): { [isoCode]: "English name", ... }
 */

export function buildLanguageSelectOptions(catalog) {
  if (!catalog || typeof catalog !== 'object') return [];
  return Object.entries(catalog)
    .map(([value, label]) => ({ value, label: String(label) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function resolveLanguageLabel(code, catalog) {
  if (code == null) return '';
  const c = String(code).trim();
  if (!c) return '';
  if (catalog && typeof catalog === 'object' && catalog[c]) return String(catalog[c]);
  const lower = c.toLowerCase();
  for (const k of Object.keys(catalog || {})) {
    if (k.toLowerCase() === lower) return String(catalog[k]);
  }
  return c;
}
