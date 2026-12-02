'use client';

import { Home, MessageCircle, Shuffle, Wallet, Crown, Calendar, User, ArrowDownToLine } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { openLoginModal } from '@/store/slices/uiSlice';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';

// Merged: reference (Discover, Messages, Random Match, Wallet, VIP, Daily Check-in) + existing (Chat → /chat, Profile in Navbar)
const menuItems = [
  { icon: Home, label: 'discover', path: '/', requiresAuth: false },
  { icon: MessageCircle, label: 'messages', path: '/chat', requiresAuth: true },
  // { icon: Shuffle, label: 'Random Match', path: '/random-match', requiresAuth: true },
  { icon: Wallet, label: 'wallet', path: '/wallet', requiresAuth: true },
  { icon: Crown, label: 'vip', path: '/vip', requiresAuth: true },
  { icon: Calendar, label: 'daily_check_in', path: '/check-in', requiresAuth: true },
];

const mobileMenuItems = [
  { icon: Home, label: 'home', path: '/', requiresAuth: false },
  { icon: MessageCircle, label: 'messages', path: '/chat', requiresAuth: true },
  // { icon: Shuffle, label: 'Match', path: '/random-match', requiresAuth: true },
  { icon: Wallet, label: 'wallet', path: '/wallet', requiresAuth: true },
  { icon: Calendar, label: 'check_in', path: '/check-in', requiresAuth: true },
];

function isActive(pathname, itemPath) {
  // Special case for Discover
  if (itemPath === '/') {
    return pathname === '/' || pathname.startsWith('/hosts') || pathname.startsWith('/following') || pathname.startsWith('/followers');
  }

  if (itemPath === '/profile') {
    return pathname === '/profile';
  }

  return pathname === itemPath || pathname.startsWith(itemPath + '/');
}

export default function AppSidebar() {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const t = useT();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const isHostUser = isAuthenticated && isHost;
  const isVipUser = !!profileUser?.vipPlan?.validityType;

  const hostProfileItem = { icon: User, label: 'profile', path: '/profile', requiresAuth: true };
  const hostWithdrawItem = { icon: ArrowDownToLine, label: 'withdraw', path: '/withdraw', requiresAuth: true };

  const desktopItems = (isHostUser ? [...menuItems, hostWithdrawItem, hostProfileItem] : menuItems)
    .filter((item) => !(isHostUser && item.path === '/vip'))
    .filter((item) => !(isHostUser && item.path === '/check-in'));

  const bottomItems = (isHostUser ? [...mobileMenuItems, hostWithdrawItem, hostProfileItem] : mobileMenuItems)
    .filter((item) => !(isHostUser && item.path === '/check-in'));

  const handleProtectedClick = (event, item) => {
    if (!item.requiresAuth) return;
    if (isAuthenticated) return;
    event.preventDefault();
    event.stopPropagation();
    dispatch(openLoginModal({ redirectPath: item.path }));
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r glass border-card-border h-full">
        <Link href="/" className="flex justify-center px-4 pt-5 pb-1 shrink-0">
          <Image src="/logo/guturgu-logo.png" alt={projectName || 'Logo'} width={640} height={552} priority className="w-36 h-auto" />
        </Link>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {desktopItems.map((item) => {
            const active = isActive(pathname, item.path);
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={(e) => handleProtectedClick(e, item)}
                className={cn(
                  'flex items-center gap-3 px-4 py-2.5 rounded-2xl transition-all duration-200 text-sm cursor-pointer',
                  active
                    ? 'gradient-purple text-white shadow-lg shadow-purple-primary-from-20'
                    : 'text-foreground-secondary hover:bg-white/5 hover:text-white'
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-4 pb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/70"><Link href="/privacy-policy">Privacy</Link><Link href="/terms-of-use">Terms</Link><Link href="/delete-account">Delete account</Link></div>
        {/* Bottom Promo / VIP Badge */}
        {!isHostUser && <div className="p-4">
          {isVipUser ? (
            <div className="relative overflow-hidden rounded-2xl p-5 text-center shadow-lg shadow-purple-900/30">
              <div className="absolute inset-0 bg-linear-to-br from-amber-500 via-yellow-400 to-orange-500" />
              <div className="relative z-10">
                <div className="w-11 h-11 mx-auto mb-3 bg-black/10 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <Crown className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-base font-bold mb-1.5 text-white">{t('vip_member')}</h3>
                <p className="text-xs text-white/90">
                  {t('your_vip_privilages_are_active')}
                </p>
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl p-5 text-center shadow-lg shadow-purple-900/30">
              <div className="absolute inset-0 bg-linear-to-br from-purple-600 via-fuchsia-600 to-pink-700" />
              <div className="relative z-10">
                <div className="w-11 h-11 mx-auto mb-3 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm">
                  <Crown className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-base font-bold mb-1.5 text-white">{t('become_vip')}</h3>
                <p className="text-xs text-white/90 mb-3">
                  {t('get_exclusive')}
                </p>
                <Link
                  href="/vip"
                  onClick={(e) =>
                    handleProtectedClick(e, { path: '/vip', requiresAuth: true })
                  }
                  className="block w-full bg-white/20 hover:bg-white/30 rounded-2xl py-2 text-sm font-semibold transition-all backdrop-blur-sm border border-white/30 text-white"
                >
                  {t('buy_now')}
                </Link>
              </div>
            </div>
          )}
        </div>}
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 border-t border-card-border z-50 safe-area-inset-bottom bg-[#1A0033]">
        <div className="flex items-center justify-around px-2 py-2.5">
          {bottomItems.map((item) => {
            const active = isActive(pathname, item.path);
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={(e) => handleProtectedClick(e, item)}
                className="flex flex-col items-center gap-1 px-2 py-1 cursor-pointer"
              >
                <div
                  className={cn(
                    'p-2 rounded-xl transition-all',
                    active ? 'gradient-purple text-white' : 'text-foreground-muted'
                  )}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span
                  className={cn(
                    'text-[10px] font-medium',
                    active ? 'text-[#B026FF]' : 'text-foreground-muted'
                  )}
                >
                  {t(item.label)}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

