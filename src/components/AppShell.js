'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import AppNavbar from './AppNavbar';
import AppSidebar from './AppSidebar';
import ViewportHeightFix from './ViewportHeightFix';
import { CallProvider } from '@/contexts/CallContext';
import CallOverlay from '@/components/call/CallOverlay';
import HostAutoCallHost from '@/components/call/HostAutoCallHost';
import PwaInstallBanner from '@/components/pwa/PwaInstallBanner';

export default function AppShell({ children }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isChatRoute = pathname === '/chat' || pathname?.startsWith('/chat/');
  const isChatTopicRoute = /^\/chat\/[^/]+/.test(pathname || '');
  const isNewChatQueryRoute = pathname === '/chat' && !!searchParams?.get('receiverId');
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !!window.matchMedia?.('(min-width: 1024px)')?.matches;
  });

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(!!mq.matches);
    onChange();
    // Safari fallback
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);
  const hideShell =
    pathname?.startsWith('/live') ||
    pathname?.startsWith('/stream') ||
    pathname?.startsWith('/my-stream') ||
    ((isChatTopicRoute || isNewChatQueryRoute) && !isDesktop);

  if (hideShell) {
    return (
      <CallProvider>
        <div className="h-dvh overflow-hidden bg-[#1A0033] bg-linear-to-b from-[#1a0033] via-[#2d1055] to-[#0f001f]">
          <ViewportHeightFix />
          {children}
        </div>
        <PwaInstallBanner />
        <CallOverlay />
        <HostAutoCallHost />
      </CallProvider>
    );
  }

  return (
    <CallProvider>
      <div className="h-screen flex flex-col overflow-hidden bg-[#1A0033] bg-linear-to-b from-[#1a0033] via-[#2d1055] to-[#0f001f]">
        <ViewportHeightFix />
        <AppNavbar />
        <div className="flex flex-1 overflow-hidden">
          <AppSidebar />
          <main className={`flex-1 overflow-x-hidden ${isChatRoute ? 'overflow-hidden' : 'overflow-y-auto'}`}>
            {children}
          </main>
        </div>
      </div>
      <PwaInstallBanner />
      <CallOverlay />
      <HostAutoCallHost />
    </CallProvider>
  );
}
