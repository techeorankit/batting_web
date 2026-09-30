function normalizeDisplayName(value) {
  if (value == null) return '';
  return String(value).trim();
}

export function isUnknownDisplayName(value) {
  const normalized = normalizeDisplayName(value).toLowerCase();
  return normalized === '' || normalized === 'unknown' || normalized === 'chat';
}

export function pickKnownDisplayName(...candidates) {
  for (const candidate of candidates) {
    const normalized = normalizeDisplayName(candidate);
    if (!normalized) continue;
    if (isUnknownDisplayName(normalized)) continue;
    return normalized;
  }
  return '';
}

export function resolveDisplayNameWithFallback(...candidates) {
  const known = pickKnownDisplayName(...candidates);
  if (known) return known;
  for (const candidate of candidates) {
    const normalized = normalizeDisplayName(candidate);
    if (normalized) return normalized;
  }
  return '';
}
