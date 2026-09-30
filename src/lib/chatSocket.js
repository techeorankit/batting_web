'use client';

import { getSocketInstance } from './socketService';
import {
  ChatSocketEvents,
  ChatSocketParams,
  CHAT_MESSAGE_TYPE,
} from './socketChatConstants';

/**
 * Format date for emit: "06:00 PM" (HH:MM AM/PM).
 * @param {Date|string} [d] - default now
 * @returns {string}
 */
export function formatDateForEmit(d) {
  const date = d instanceof Date ? d : new Date(d ?? Date.now());
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

/**
 * Emit chat message. Payload must be JSON string to match Dart jsonEncode.
 * @param {Object} params
 * @param {string} params.chatTopicId
 * @param {string} params.senderId
 * @param {string} params.receiverId
 * @param {string} params.message - text or image URL for type 2
 * @param {number} params.messageType - 1 text, 2 image, 3 audio
 * @param {string} params.senderRole - e.g. 'user'
 * @param {string} params.receiverRole - e.g. 'user' or 'host'
 * @param {string} params.userName
 * @param {string} params.userImage
 * @param {string} params.date - time string e.g. "06:00 PM" (use formatDateForEmit)
 */
export function emitChatMessage({
  chatTopicId,
  senderId,
  receiverId,
  message,
  messageType = CHAT_MESSAGE_TYPE.TEXT,
  senderRole = 'user',
  receiverRole = 'user',
  userName,
  userImage,
  date,
}) {
  const socket = getSocketInstance();
  if (!socket?.connected) {
    console.warn('Chat: socket not connected');
    return;
  }
  const payload = {
    [ChatSocketParams.chatTopicId]: chatTopicId,
    [ChatSocketParams.senderId]: senderId,
    [ChatSocketParams.receiverId]: receiverId,
    [ChatSocketParams.message]: message,
    [ChatSocketParams.messageType]: messageType,
    [ChatSocketParams.senderRole]: senderRole,
    [ChatSocketParams.receiverRole]: receiverRole,
    [ChatSocketParams.userName]: userName,
    [ChatSocketParams.userImage]: userImage,
    [ChatSocketParams.date]: date ?? formatDateForEmit(),
  };
  const data = JSON.stringify(payload);
  socket.emit(ChatSocketEvents.messageSent, data);
}

/**
 * Emit message seen. Payload must be JSON string.
 * @param {string} messageId
 */
export function emitMessageSeen(messageId) {
  const socket = getSocketInstance();
  if (!socket?.connected) return;
  const data = JSON.stringify({ [ChatSocketParams.messageId]: messageId });
  socket.emit(ChatSocketEvents.messageSeen, data);
}

/**
 * Emit chat gift sent. Payload must be JSON string to match Dart jsonEncode.
 * @param {Object} params
 * @param {string} params.chatTopicId
 * @param {string} params.senderId
 * @param {string} params.receiverId
 * @param {string} params.senderRole
 * @param {string} params.receiverRole
 * @param {string} params.giftId
 * @param {number} params.giftCount
 * @param {string} params.giftUrl
 * @param {string} params.giftImage
 * @param {number} params.giftType
 * @param {string} params.giftsvgaImage
 * @param {string} params.userName
 * @param {string} params.userImage
 * @param {boolean} params.isOnline
 */
export function emitChatGiftSent({
  chatTopicId,
  senderId,
  receiverId,
  senderRole,
  receiverRole,
  giftId,
  giftCount,
  giftUrl,
  giftImage,
  giftType,
  giftsvgaImage,
  userName,
  userImage,
  isOnline,
}) {
  const socket = getSocketInstance();
  if (!socket?.connected) {
    console.warn('Chat: socket not connected');
    return;
  }
  const payload = {
    [ChatSocketParams.chatTopicId]: chatTopicId,
    [ChatSocketParams.senderId]: senderId,
    [ChatSocketParams.receiverId]: receiverId,
    [ChatSocketParams.senderRole]: senderRole,
    [ChatSocketParams.receiverRole]: receiverRole,
    [ChatSocketParams.giftId]: giftId,
    [ChatSocketParams.giftCount]: giftCount,
    [ChatSocketParams.giftUrl]: giftUrl,
    [ChatSocketParams.giftType]: giftType,
    [ChatSocketParams.giftsvgaImage]: giftsvgaImage,
    [ChatSocketParams.giftImage]: giftImage,
    [ChatSocketParams.userName]: userName,
    [ChatSocketParams.userImage]: userImage,
    isOnline,
  };
  const data = JSON.stringify(payload);
  socket.emit(ChatSocketEvents.chatGiftSent, data);
}

/**
 * Subscribe to incoming chat messages. Handler receives parsed message object.
 * Server may send { data: "<json string>", messageId?: string } (Dart SocketParams.data).
 * @param {(message: Object) => void} onMessage
 * @returns {() => void} unsubscribe
 */
export function onChatMessageReceived(onMessage) {
  const socket = getSocketInstance();
  if (!socket) return () => { };

  const handler = (data) => {
    try {
      let parsed = data;
      if (data != null) {
        if (typeof data[ChatSocketParams.data] !== 'undefined') {
          const str = data[ChatSocketParams.data];
          parsed = typeof str === 'string' ? JSON.parse(str) : str;
        } else if (typeof data === 'string') {
          parsed = JSON.parse(data);
        } else if (typeof data === 'object' && (data.senderId != null || data.message !== undefined)) {
          parsed = data;
        }
      }
      if (parsed && typeof onMessage === 'function') onMessage(parsed);
    } catch (e) {
      console.warn('Chat: parse message failed', e);
    }
  };

  socket.on(ChatSocketEvents.messageSent, handler);
  return () => socket.off(ChatSocketEvents.messageSent, handler);
}

/**
 * Subscribe to message seen events.
 * @param {(data: Object) => void} onSeen
 * @returns {() => void} unsubscribe
 */
export function onChatMessageSeen(onSeen) {
  const socket = getSocketInstance();
  if (!socket) return () => { };

  const handler = (data) => {
    try {
      let parsed = data;
      if (data && typeof data[ChatSocketParams.data] !== 'undefined') {
        const str = data[ChatSocketParams.data];
        parsed = typeof str === 'string' ? JSON.parse(str) : str;
      } else if (typeof data === 'string') {
        parsed = JSON.parse(data);
      }
      if (parsed && typeof onSeen === 'function') onSeen(parsed);
    } catch (e) {
      console.warn('Chat: parse messageSeen failed', e);
    }
  };

  socket.on(ChatSocketEvents.messageSeen, handler);
  return () => socket.off(ChatSocketEvents.messageSeen, handler);
}

export { CHAT_MESSAGE_TYPE };
