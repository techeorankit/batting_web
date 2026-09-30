'use client';

import { useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import HostCardWithCall from '@/components/host-card/HostCardWithCall';
import { useHostListLandingFetch } from './useHostListLandingFetch';
import HostListGridShell from './HostListGridShell';

export default function HostGridHosts() {
  const searchParams = useSearchParams();
  const search = (searchParams.get('q') || '').trim();
  const hosts = useSelector((s) => s.hosts.hosts);
  const fetchCtx = useHostListLandingFetch({ search });

  return (
    <HostListGridShell
      hosts={hosts}
      CardComponent={HostCardWithCall}
      {...fetchCtx}
    />
  );
}
