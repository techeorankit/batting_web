'use client';

import LiveViewClient from '@/components/LiveViewClient';

/**
 * Shared live view wrapper.
 * `type="real"` uses Agora + realtime sockets.
 * `type="fake"` uses local video and mock comments/gifts.
 */
const LiveView = ({ hostId, type = 'real' }) => {
  return <LiveViewClient hostId={hostId} type={type} />;
};

export default LiveView
