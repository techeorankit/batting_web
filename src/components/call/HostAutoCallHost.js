'use client';

import HostAutoCallPill from '@/components/call/HostAutoCallPill';
import { useHostAutoCall } from '@/hooks/useHostAutoCall';

export default function HostAutoCallHost() {
  const { pillOpen, pillSecondsLeft, candidate, cancelPendingCall } = useHostAutoCall();

  return (
    <HostAutoCallPill
      open={pillOpen}
      candidate={candidate}
      secondsLeft={pillSecondsLeft}
      onCancel={cancelPendingCall}
    />
  );
}

