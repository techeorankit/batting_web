'use client';

import { useSelector } from 'react-redux';
import HostCardFollowing from '@/components/host-card/HostCardFollowing';
import { useHostListLandingFetch } from './useHostListLandingFetch';
import HostListGridShell from './HostListGridShell';

export default function HostGridFollowing() {
  const followedHosts = useSelector((s) => s.hosts.followedHosts);
  const fetchCtx = useHostListLandingFetch();

  return (
    <HostListGridShell
      hosts={followedHosts}
      CardComponent={HostCardFollowing}
      {...fetchCtx}
    />
  );
}
