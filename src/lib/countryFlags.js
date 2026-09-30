/** Regional indicator symbols U+1F1E6–U+1F1FF encode A–Z for flag emojis. */
const REGIONAL_INDICATOR_BASE = 0x1f1e6;

/**
 * Convert a flag emoji (two regional indicators) to ISO 3166-1 alpha-2, e.g. 🇺🇸 → "US".
 * @param {string} value
 * @returns {string}
 */
export function emojiRegionalToIso2(value) {
  if (!value || typeof value !== 'string') return '';
  const chars = [...value.trim()];
  if (chars.length < 2) return '';
  const a = chars[0].codePointAt(0);
  const b = chars[1].codePointAt(0);
  if (
    a >= REGIONAL_INDICATOR_BASE &&
    a <= REGIONAL_INDICATOR_BASE + 25 &&
    b >= REGIONAL_INDICATOR_BASE &&
    b <= REGIONAL_INDICATOR_BASE + 25
  ) {
    return (
      String.fromCharCode(65 + (a - REGIONAL_INDICATOR_BASE)) +
      String.fromCharCode(65 + (b - REGIONAL_INDICATOR_BASE))
    );
  }
  return '';
}

/**
 * @param {string} iso2
 * @returns {string}
 */
export function flagCdnUrl(iso2) {
  if (!iso2 || typeof iso2 !== 'string') return '';
  const code = iso2.trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(code)) return '';
  return `https://flagcdn.com/w40/${code}.png`;
}

/**
 * Try to get ISO2 from stored flag: emoji, flagcdn URL, or empty.
 * @param {string} countryFlag
 * @returns {string}
 */
export function iso2FromStoredCountryFlag(countryFlag) {
  if (!countryFlag || typeof countryFlag !== 'string') return '';
  const t = countryFlag.trim();
  if (/^https?:\/\//i.test(t)) {
    const m = t.match(/flagcdn\.com\/w\d+\/([a-z]{2})\./i);
    if (m) return m[1].toUpperCase();
    return '';
  }
  return emojiRegionalToIso2(t);
}

/**
 * @param {string} countryName
 * @param {string} countryFlag
 * @param {Array<{ name?: string, iso2?: string }>} countries
 * @returns {string}
 */
export function resolveCountryIso2(countryName, countryFlag, countries) {
  if (Array.isArray(countries) && countryName) {
    const found = countries.find((c) => c?.name === countryName);
    if (found?.iso2 && typeof found.iso2 === 'string') return found.iso2.toUpperCase();
  }
  const fromFlag = iso2FromStoredCountryFlag(countryFlag || '');
  if (fromFlag) return fromFlag;
  return '';
}
