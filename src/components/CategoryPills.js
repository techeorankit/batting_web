'use client';

import { useDispatch, useSelector } from 'react-redux';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { setActiveFilter } from '@/store/slices/hostsSlice';
import { useT } from '@/lib/translate';

/**
 * Landing page host filters:
 * - Live       → liveHost[]
 * - Hosts      → hosts[]
 * - Following  → followedHost[] (only when logged in)
 *
 * URL sync for guests:
 * - "/"          → live
 * - "/hosts"     → hosts
 * - "/following" → following
 * - "/followers" → followers (host role only; guests use host profile routes elsewhere)
 *
 * Host role (logged-in host): only "/" and "/followers" — Host list uses "/", not "/hosts".
 */
export default function CategoryPills() {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeFilter = useSelector((s) => s.hosts.activeFilter);
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const t = useT();

  const navigateToFilter = (key) => {
    const guestPathByFilter = {
      live: '/',
      hosts: '/hosts',
      following: '/following',
      followers: '/followers',
    };

    const hostPathByFilter = {
      hosts: '/',
      followers: '/followers',
    };

    const targetPath = isHost
      ? hostPathByFilter[key] || '/'
      : guestPathByFilter[key] || '/';

    const q = searchParams.get('q');
    const suffix = targetPath === '/hosts' && q ? `?q=${encodeURIComponent(q)}` : '';

    if (pathname !== targetPath) {
      router.push(`${targetPath}${suffix}`);
    }

    dispatch(setActiveFilter(key));
  };

  return (
    <div className="mb-4 lg:mb-6 space-y-3 lg:space-y-0 lg:flex lg:gap-4">
      <div className="flex gap-2 lg:gap-3 overflow-x-auto pb-2 lg:pb-0 scrollbar-hide scroll-smooth whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {isHost ? (
          <>
            <button
              type="button"
              onClick={() => navigateToFilter('hosts')}
              className={`px-4 lg:px-5 h-9 lg:h-10 text-sm rounded-2xl font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeFilter === 'hosts'
                  ? 'bg-linear-to-r from-[#B026FF] to-[#E879F9] text-white'
                  : 'bg-white/5 backdrop-blur-[20px] border border-white/10 text-white/75 hover:text-white'
              }`}
            >
              {t('host')}
            </button>
            <button
              type="button"
              onClick={() => navigateToFilter('followers')}
              className={`px-4 lg:px-5 h-9 lg:h-10 text-sm rounded-2xl font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeFilter === 'followers'
                  ? 'bg-linear-to-r from-[#B026FF] to-[#E879F9] text-white'
                  : 'bg-white/5 backdrop-blur-[20px] border border-white/10 text-white/75 hover:text-white'
              }`}
            >
              {t('followers')}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigateToFilter('live')}
              className={`px-4 lg:px-5 h-9 lg:h-10 text-sm rounded-2xl font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeFilter === 'live'
                  ? 'bg-linear-to-r from-[#B026FF] to-[#E879F9] text-white'
                  : 'bg-white/5 backdrop-blur-[20px] border border-white/10 text-white/75 hover:text-white'
              }`}
            >
              {t('live')}
            </button>
            <button
              type="button"
              onClick={() => navigateToFilter('hosts')}
              className={`px-4 lg:px-5 h-9 lg:h-10 text-sm rounded-2xl font-medium transition-all whitespace-nowrap cursor-pointer ${
                activeFilter === 'hosts'
                  ? 'bg-linear-to-r from-[#B026FF] to-[#E879F9] text-white'
                  : 'bg-white/5 backdrop-blur-[20px] border border-white/10 text-white/75 hover:text-white'
              }`}
            >
              {t('host')}
            </button>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => navigateToFilter('following')}
                className={`px-4 lg:px-5 h-9 lg:h-10 text-sm rounded-2xl font-medium transition-all whitespace-nowrap cursor-pointer ${
                  activeFilter === 'following'
                    ? 'bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white'
                    : 'bg-white/5 backdrop-blur-[20px] border border-white/10 text-white/75 hover:text-white'
                }`}
              >
                {t('following')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
