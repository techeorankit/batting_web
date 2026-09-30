'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useChatList } from '@/contexts/ChatListContext';
import ChatArea from '@/components/chat/ChatArea';
import { useT } from '@/lib/translate';
import { resolveDisplayNameWithFallback } from '@/lib/chatDisplayName';

function resolveEntityId(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value._id ?? value.id ?? value.userId ?? null;
  return value;
}

function resolveReceiverIdFromChatItem(item) {
  if (!item) return null;
  const candidates = [
    item.receiverId,
    item.receiverUserId,
    item.userId,
    item.otherUserId,
    item.participantId,
    item.senderId,
  ];
  for (const c of candidates) {
    const id = resolveEntityId(c);
    if (id != null && id !== '') return id;
  }
  return null;
}

export default function ChatTopicPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const chatTopic = params?.chatTopic;
  const receiverIdFromQuery = searchParams?.get('receiverId') || null;
  const user = useSelector((s) => s.auth.user);
  const { getItemByTopic, chatList, loading } = useChatList();
  const t = useT();
  const currentUserId = user?._id || user?.uid;
  const selected = chatTopic ? getItemByTopic(chatTopic) : null;
  const receiverId = resolveReceiverIdFromChatItem(selected) || receiverIdFromQuery;
  const receiverName = resolveDisplayNameWithFallback(searchParams?.get('receiverName'), selected?.senderName, selected?.name) || null;
  const receiverImage = searchParams?.get('receiverImage') || selected?.image || null;

  if (!chatTopic) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        Invalid conversation
      </div>
    );
  }

  if (loading && chatList.length === 0 && !receiverIdFromQuery) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        {t('loading')}
      </div>
    );
  }

  if (!receiverId) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        {t('conversation_not_found')}
      </div>
    );
  }

  return (
    <ChatArea
      chatTopicId={chatTopic}
      receiverId={receiverId}
      receiverName={receiverName}
      receiverImage={receiverImage}
      currentUserId={currentUserId}
    />
  );
}
