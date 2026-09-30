import { buildImageUrl } from '@/lib/api';

/**
 * Resolves the profile image URL for navbar / dropdown (host vs viewer, with
 * profileUser fallback when auth.user is stale right after login).
 */
export function buildNavbarAvatarSrc({ isHost, hostProfile, profileUser, user }) {
  const raw = isHost
    ? hostProfile?.image || hostProfile?.profileImage
    : profileUser?.image ||
      profileUser?.profileImage ||
      user?.image ||
      user?.profileImage;
  if (raw == null || String(raw).trim() === '') return '';
  return buildImageUrl(raw);
}

export function hasNavbarAvatar({ isHost, hostProfile, profileUser, user }) {
  return Boolean(buildNavbarAvatarSrc({ isHost, hostProfile, profileUser, user }));
}
