"use client";

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import CategoryPills from '@/components/CategoryPills';
import HostGridHosts from '@/components/host-grid/HostGridHosts';
import { setActiveFilter } from '@/store/slices/hostsSlice';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';

export default function HostsDiscoverPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const isHost = useSelector((s) => s.userProfile.isHost);
  const t = useT();

  useEffect(() => {
    if (isHost) {
      router.replace('/');
      return;
    }
    dispatch(setActiveFilter('hosts'));
  }, [dispatch, isHost, router]);

  if (isHost) {
    return null;
  }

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
      <HostGridHosts />
    </div>
  );
}
