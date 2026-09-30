import { store } from '@/store';

export const formatTimeAgo = (dateString) => {
  if (dateString == null || dateString === '') {
    return '';
  }
  const now = new Date();
  const past = new Date(dateString);
  const pastMs = past.getTime();
  if (Number.isNaN(pastMs)) {
    return '';
  }
  const diffInSeconds = Math.floor((now.getTime() - pastMs) / 1000);

  if (!Number.isFinite(diffInSeconds) || diffInSeconds <= 0) {
    return '';
  }

  if (diffInSeconds < 60) {
    return `${diffInSeconds}s ago`;
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours}h ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays}d ago`;
  }

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) {
    return `${diffInWeeks}w ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return `${diffInMonths}mo ago`;
  }

  const diffInYears = Math.floor(diffInDays / 365);
  return `${diffInYears}y ago`;
};

export const getUserId = () => {
  if (typeof window === 'undefined') return null;
  const user = store.getState().auth.user;
  return user?._id ?? user?.uid ?? null;
};

export const getUserEmail = () => {
  if (typeof window === 'undefined') return null;
  const user = store.getState().auth.user;
  return user?.email ?? null;
};
