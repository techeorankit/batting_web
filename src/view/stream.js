'use client';

import StreamViewClient from '@/components/StreamViewClient';

/**
 * Fake stream view for /stream route.
 * Uses host video links, mock comments, and auto-triggered gifts.
 */
const StreamView = ({ hostId }) => {
  return <StreamViewClient hostId={hostId} />;
};

export default StreamView;
