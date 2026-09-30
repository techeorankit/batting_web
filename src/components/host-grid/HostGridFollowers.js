'use client';

import { useSelector } from 'react-redux';
import HostCardFollowing from '@/components/host-card/HostCardFollowing';
import { useHostListLandingFetch } from './useHostListLandingFetch';
import HostListGridShell from './HostListGridShell';

export default function HostGridFollowers() {
  const followers = useSelector((s) => s.hosts.followers);
  const fetchCtx = useHostListLandingFetch();

  return (
    <HostListGridShell
      hosts={followers}
      CardComponent={HostCardFollowing}
      {...fetchCtx}
    />
  );
}
