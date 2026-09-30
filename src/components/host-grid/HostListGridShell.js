'use client';

import { useSelector } from 'react-redux';
import HostCardSkeleton from '../HostCardSkeleton';
import { useT } from '@/lib/translate';
import { useHostListInfiniteScroll } from './useHostListInfiniteScroll';

export default function HostListGridShell({
  hosts,
  CardComponent,
  userId,
  isHost,
  hostIdForFetchList,
  search,
}) {
  const { hostsLoading, hostsError } = useSelector((s) => s.hosts);
  const sentinelRef = useHostListInfiniteScroll({ userId, isHost, hostIdForFetchList, search });
  const t = useT();

  if (hostsError) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-12 text-center">
        <p className="text-red-600 text-lg mb-4">{hostsError}</p>
      </div>
    );
  }

  const showSkeleton = hostsLoading && hosts.length === 0;

  return (
    <main className="">
      <div className="relative min-h-[300px]">
        {showSkeleton && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 md:gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <HostCardSkeleton key={i} />
            ))}
          </div>
        )}
        {!showSkeleton && hosts.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[50vh] py-16">
            <img src="/images/no-result-found.svg" alt={t('no_hosts')} className="w-[200px] max-w-[60%] opacity-85" />
            <p className="mt-4 text-gray-600">{t('not_host_found')}</p>
          </div>
        )}
        {!showSkeleton && hosts.length > 0 && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 md:gap-4">
              {hosts.map((host) => (
                <CardComponent key={host._id || host.id || host.hostId} host={host} />
              ))}
            </div>
            {hostsLoading && (
              <div className="text-center py-4 text-gray-500 text-sm">{t('loading_more')}</div>
            )}
            <div ref={sentinelRef} className="h-[30px]" />
          </>
        )}
      </div>
    </main>
  );
}
