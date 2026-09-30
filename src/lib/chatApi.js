'use client';

import httpClient from './httpClient';

const CHAT_LIST_PAGE_SIZE = 20;
const CHAT_HISTORY_PAGE_SIZE = 20;

/**
 * @param {{ start?: number, limit?: number }} params
 * @returns {Promise<{ chatList: Array }>}
 */
export async function fetchChatList(params = {}) {
  const start = params.start ?? 1;
  const limit = params.limit ?? CHAT_LIST_PAGE_SIZE;
  const isHost = params.isHost === true;
  const hostId = params.hostId;
  const hostParam = isHost && hostId ? `&hostId=${encodeURIComponent(hostId)}` : '';
  const { data } = await httpClient.get(
    `/api/client/chatTopic/${isHost ? 'retrieveChatList' : 'fetchChatList'}?start=${start}&limit=${limit}${hostParam}`,
  );
  if (!data.status) throw new Error(data.message || 'Failed to fetch chat list');
  return { chatList: data.chatList || [] };
}

/**
 * Fetch chat history.
 * User mode: fetchChatHistory(receiverId).
 * Host mode: retrieveChatHistory(receiverId=hostId, senderId=selectedUserId).
 * @param {{ receiverId?: string, senderId?: string, hostId?: string, isHost?: boolean, start?: number, limit?: number }} params
 * @returns {Promise<{ messages: Array, hasMore?: boolean, hasMoreProvided: boolean, chatTopicId?: string }>}
 */
export async function fetchChatHistory({
  receiverId,
  senderId,
  hostId,
  isHost = false,
  start = 1,
  limit = CHAT_HISTORY_PAGE_SIZE,
}) {
  const endpoint = isHost ? 'retrieveChatHistory' : 'fetchChatHistory';
  const params = new URLSearchParams();
  params.set('start', String(start));
  params.set('limit', String(limit));

  if (isHost) {
    if (!hostId || !senderId) throw new Error('hostId and senderId required in host mode');
    params.set('senderId', String(hostId));
    params.set('receiverId', String(senderId));
  } else {
    if (!receiverId) throw new Error('receiverId required');
    params.set('receiverId', String(receiverId));
  }

  const { data } = await httpClient.get(`/api/client/chat/${endpoint}?${params.toString()}`);
  if (!data.status) throw new Error(data.message || 'Failed to fetch chat history');
  const messages = data.chat ?? data.chatHistory ?? data.data?.messages ?? data.data?.chatHistory ?? [];
  const chatTopicId = data.chatTopicId ?? data.chatTopic ?? data.data?.chatTopicId ?? data.data?.chatTopic;
  const resolvedTopicId = typeof chatTopicId === 'object' ? chatTopicId?._id : chatTopicId;
  const hasMoreValue = data.hasMore ?? data.data?.hasMore;
  const hasMoreProvided = typeof hasMoreValue === 'boolean';
  return {
    messages: Array.isArray(messages) ? messages : [],
    hasMore: hasMoreProvided ? hasMoreValue : undefined,
    hasMoreProvided,
    total: data.total ?? data.data?.total,
    chatTopicId: resolvedTopicId || undefined,
  };
}

/**
 * Upload image for chat; returns URL to send via socket.
 * POST FormData: chatTopicId, receiverId, messageType: 2, image
 * User mode endpoint: pushChatMessage
 * Host mode endpoint: submitChatMessage
 * @param {{ chatTopicId: string, receiverId: string, image: File, isHost?: boolean, senderId?: string }} params
 * @returns {Promise<{ url?: string, imageUrl?: string, message?: string }>}
 */
export async function pushChatMessageImage({ chatTopicId, receiverId, image, isHost = false, senderId }) {
  if (!chatTopicId || !receiverId || !image) {
    throw new Error('chatTopicId, receiverId and image are required');
  }
  if (isHost && !senderId) {
    throw new Error('senderId is required in host mode');
  }
  const form = new FormData();
  form.append('chatTopicId', chatTopicId);
  form.append('receiverId', receiverId);
  if (isHost && senderId) form.append('senderId', senderId);
  form.append('messageType', '2');
  form.append('image', image);

  const endpoint = isHost ? 'submitChatMessage' : 'pushChatMessage';
  const { data } = await httpClient.post(`/api/client/chat/${endpoint}`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  if (!data.status) throw new Error(data.message || 'Failed to upload image');
  const url = data.chat.image ?? data.imageUrl ?? data.image ?? data.data?.url ?? data.data?.imageUrl;
  if (!url) throw new Error('No image URL in response');
  return { url: typeof url === 'string' ? url : url.url ?? url.path, ...data };
}

export { CHAT_LIST_PAGE_SIZE, CHAT_HISTORY_PAGE_SIZE };
