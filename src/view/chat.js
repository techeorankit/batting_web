'use client';

import { useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { MessageCircle, Sparkles } from 'lucide-react';
import ChatArea from '@/components/chat/ChatArea';
import { useChatList } from '@/contexts/ChatListContext';
import { useT } from '@/lib/translate';

export default function ChatPage() {
  const t = useT();
  const searchParams = useSearchParams();
  const router = useRouter();
  const user = useSelector((s) => s.auth.user);
  const { getItemByReceiverId, loading } = useChatList();

  const receiverId = searchParams?.get('receiverId');
  const receiverName = searchParams?.get('receiverName') ?? '';
  const receiverImage = searchParams?.get('receiverImage') ?? '';
  const currentUserId = user?._id || user?.uid;

  // If a conversation for this receiver already exists in the chat list,
  // redirect to the canonical /chat/[chatTopic] route instead of opening
  // a separate /chat?receiverId=... page. This keeps the sidebar state,
  // active chat highlighting, and history consistent.
  useEffect(() => {
    if (!receiverId || loading) return;
    const existing = getItemByReceiverId(receiverId);
    if (!existing) return;
    const topicId = existing.chatTopic || existing._id;
    if (!topicId) return;
    const q = new URLSearchParams();
    if (receiverName) q.set('receiverName', receiverName);
    if (receiverImage) q.set('receiverImage', receiverImage);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    router.replace(`/chat/${topicId}${suffix}`);
  }, [receiverId, receiverName, receiverImage, loading, getItemByReceiverId, router]);

  if (receiverId) {
    return (
      <ChatArea
        chatTopicId={undefined}
        receiverId={receiverId}
        receiverName={receiverName}
        receiverImage={receiverImage}
        currentUserId={currentUserId}
      />
    );
  }

  return (
    <div className="relative flex-1 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[14%] top-[18%] h-14 w-14 rounded-2xl border border-white/10 bg-white/4 backdrop-blur-sm animate-pulse" />
        <div className="absolute right-[16%] top-[24%] h-11 w-11 rounded-full border border-violet-300/20 bg-violet-300/10 animate-[pulse_4s_ease-in-out_infinite]" />
        <div className="absolute left-[20%] bottom-[22%] h-12 w-12 rounded-full border border-fuchsia-300/20 bg-fuchsia-300/10 animate-[pulse_5s_ease-in-out_infinite]" />
        <div className="absolute right-[12%] bottom-[26%] h-16 w-16 rounded-3xl border border-white/10 bg-white/3 backdrop-blur-sm animate-pulse" />
        <div className="absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/20 blur-3xl" />
      </div>

      <div className="relative z-10 flex h-full items-center justify-center px-6">
        <div className="mx-auto flex max-w-[560px] flex-col items-center text-center">
          <div className="relative mb-8 flex h-32 w-32 items-center justify-center rounded-4xl border border-white/15 bg-linear-to-b from-violet-500/40 to-fuchsia-500/35 shadow-[0_20px_60px_rgba(138,43,226,0.45)]">
            <div className="absolute inset-px rounded-[1.9rem] bg-black/10 backdrop-blur-xl" />
            <MessageCircle className="relative z-10 h-14 w-14 text-white" />
            <span className="absolute -right-1 -top-1 rounded-full border border-amber-200/60 bg-amber-300/25 p-1.5 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.5)] animate-bounce">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>

          <h2 className="text-4xl font-semibold tracking-tight text-white/95 md:text-5xl">
            {t('your_messages')}
          </h2>
          <p className="mt-4 max-w-[440px] text-base text-white/70 md:text-lg leading-relaxed">
            {t('select_a_conversation')}
          </p>

          <div className="mt-12 flex w-full items-center gap-4 text-white/40">
            <span className="h-px flex-1 bg-white/12" />
            <span className="text-sm tracking-wide">End-to-end private</span>
            <span className="h-px flex-1 bg-white/12" />
          </div>
        </div>
      </div>
    </div>
  );
}
