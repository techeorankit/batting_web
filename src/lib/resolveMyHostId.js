/**
 * When the logged-in account has the host role, APIs and call payloads must use
 * the host document's MongoDB id — not the user account id.
 */
export function resolveMyHostId(profileUser, authUser) {
  const id = profileUser?.hostId ?? authUser?.hostId ?? null;
  return id != null && String(id).trim() ? String(id).trim() : null;
}

/** Display fields from `hostProfile.host` (fetchHostInfo), not user profile. */
export function resolveHostDisplay(host) {
  if (!host) return { name: '', image: '' };
  const name = host.name || host.username || host.hostName || host.fullName || '';
  const image = host.image || host.profileImage || host.avatar || host.thumbnail || '';
  return { name, image };
}

/** Call rates from host document (same field fallbacks as host cards). */
export function resolveHostCallCharges(host) {
  return {
    audioCallCharge: host?.audioCallCharge ?? host?.audioCallRate ?? 0,
    videoCallCharge: host?.videoCallCharge ?? host?.privateCallRate ?? 0,
  };
}
