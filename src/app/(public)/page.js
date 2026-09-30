"use client";

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import CategoryPills from '@/components/CategoryPills';
import HostGridLive from '@/components/host-grid/HostGridLive';
import HostGridHosts from '@/components/host-grid/HostGridHosts';
import HostLiveStartFab from '@/components/host-live/HostLiveStartFab';
import { setActiveFilter } from '@/store/slices/hostsSlice';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';

export default function DiscoverPage() {
  const dispatch = useDispatch();
  const isHost = useSelector((s) => s.userProfile.isHost);
  const t = useT()

  useEffect(() => {
    // Root discover page should default to "live" filter.
    dispatch(setActiveFilter(isHost ? 'hosts' : 'live'));
  }, [dispatch, isHost]);

  return (
    <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6">
      <div className="mb-4 lg:mb-6">
        <h1 className="mb-1">
          {t('welcome_to_app', { appName: projectName })} 💕
        </h1>
        <p className="text-sm text-foreground-secondary">
          {t('host_message')}
        </p>
      </div>
      <CategoryPills />
      {isHost ? <HostGridHosts /> : <HostGridLive />}
      <HostLiveStartFab />
    </div>
  );
}

