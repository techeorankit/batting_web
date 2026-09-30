'use client';

import { openLoginModal } from '@/store/slices/uiSlice';
import { store } from '@/store';

const HOST_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_current_host`;

function getHostIdForProfile(host) {
  return host._id || host.id || host.hostId;
}

function getHostIdForLive(host) {
  const isFake = !!host.isFake;
  // For fake hosts (stream), keep existing ordering so behavior is unchanged.
  if (isFake) {
    return host._id || host.id || host.hostId;
  }
  // For real live hosts, prefer host.hostId which matches the hosts list _id.
  return host.hostId || host._id || host.id;
}

/**
 * Centralized host click redirection.
 *
 * - Live filter page:
 *   All cards should jump straight into a live experience:
 *   isFake → `/stream/:hostId`, real → `/live/:hostId` (always gated by login).
 *
 * - Hosts filter page:
 *   Hosts have status = "Busy" | "Online" | "Offline" | "Live".
 *   - Offline or Busy or Online → `/profile/:hostId` (public, no login).
 *   - Live                      → isFake ? `/stream/:hostId` : `/live/:hostId` (gated by login).
 *
 * `/profile` is never gated; `/live` and `/stream` require login (open modal if not logged in).
 */
export function resolveHostPath(host) {
  const state = store.getState?.() || {};
  const isHost = state.userProfile?.isHost === true;
  if (isHost) {
    const hostId = getHostIdForProfile(host);
    return `/profile/${hostId}`;
  }

  const status = (host.status || host.liveStatus || '').toString().trim();
  const isFake = !!host.isFake;

  if (status === 'Offline' || status === 'Busy') {
    const hostId = getHostIdForProfile(host);
    return `/profile/${hostId}`;
  }

  if (status === 'Live' || !!host.isLive) {
    const hostId = getHostIdForLive(host);
    return isFake ? `/stream/${hostId}` : `/live/${hostId}`;
  }

  const hostId = getHostIdForProfile(host);
  return `/profile/${hostId}`;
}

/**
 * Returns whether a destination is a protected route (/live or /stream).
 */
export function isProtectedHostDestination(pathOrHost) {
  const path = typeof pathOrHost === 'string' ? pathOrHost : resolveHostPath(pathOrHost);
  return path.startsWith('/live') || path.startsWith('/stream');
}

/**
 * Called when user clicks a host card.
 *
 * - From the "Live" filter page we always redirect directly to `/live` or `/stream`
 *   (depending on fake/real) and gate behind login.
 * - From the "Hosts" filter page we respect full profile vs live/stream conditions.
 */
export function openHostRedirect(host, { isAuthenticated, event, router }) {
  if (event?.preventDefault) {
    event.preventDefault();
    event.stopPropagation();
  }

  const state = store.getState?.() || {};
  const activeFilter = state.hosts?.activeFilter || 'live';
  const isHost = state.userProfile?.isHost === true;

  const hostId = getHostIdForLive(host);
  const isFake = !!host.isFake;

  let targetPath;

  if (isHost) {
    targetPath = `/profile/${getHostIdForProfile(host)}`;
  } else
  if (activeFilter === 'live') {
    // Live filter page: always jump straight into live/stream.
    targetPath = isFake ? `/stream/${hostId}` : `/live/${hostId}`;
  } else {
    // Hosts / Following / other contexts: use full status-based rules.
    targetPath = resolveHostPath(host);
  }

  const needsAuth = isProtectedHostDestination(targetPath);

  if (needsAuth && !isAuthenticated) {
    store.dispatch(openLoginModal({ redirectPath: targetPath }));
    return;
  }

  if (needsAuth && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HOST_STORAGE_KEY, JSON.stringify(host));
    } catch {
      // ignore
    }
  }

  router.push(targetPath);
}

