'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { ChatListProvider } from '@/contexts/ChatListContext';
import ChatList from '@/components/chat/ChatList';

export default function ChatLayout({ children }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isChatRoot = pathname === '/chat';
  const hasNewChatQuery = !!searchParams?.get('receiverId');
  const isTopicRoute = !isChatRoot && /^\/chat\/[^/]+/.test(pathname || '');
  const isTopicOpen = isTopicRoute || hasNewChatQuery;
  const containerHeightClass = isTopicOpen ? 'h-[var(--app-height,100dvh)] lg:h-full' : 'h-[calc(100dvh-62px)]';

  return (
    <ChatListProvider>
      <div className={`flex ${containerHeightClass} ${isTopicOpen ? '' : 'max-h-screen'} overflow-hidden min-h-0`}>
        {/* <aside className="w-[30%] min-w-[260px] max-w-[380px] flex flex-col shrink-0 overflow-hidden"> */}
        <div className={`${isTopicOpen ? 'hidden lg:flex' : 'flex'} shrink-0 w-full lg:w-96 min-h-0`}>
          <ChatList />
        </div>
        {/* </aside> */}
        <main className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${!isTopicOpen ? 'hidden lg:flex' : ''}`}>
          {children}
        </main>
      </div>
    </ChatListProvider>
  );
}
