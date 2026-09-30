'use client';

import { useSelector } from 'react-redux';
import HostCardLive from '@/components/host-card/HostCardLive';
import { useHostListLandingFetch } from './useHostListLandingFetch';
import HostListGridShell from './HostListGridShell';

export default function HostGridLive() {
  const liveHosts = useSelector((s) => s.hosts.liveHosts);
  const fetchCtx = useHostListLandingFetch();

  return (
    <HostListGridShell
      hosts={liveHosts}
      CardComponent={HostCardLive}
      {...fetchCtx}
    />
  );
}
