'use client';

import { ChatSocketEvents, ChatSocketParams } from './socketChatConstants';

/**
 * Subscribers get notified when a chat message is received from the server.
 * The socket listener is registered once when the socket is created (in socketService),
 * so events are always received regardless of component mount order.
 */
const chatMessageSubscribers = new Set();

function parsePayload(data) {
  if (data == null) return null;
  if (typeof data[ChatSocketParams.data] !== 'undefined') {
    const str = data[ChatSocketParams.data];
    return typeof str === 'string' ? JSON.parse(str) : str;
  }
  if (typeof data === 'string') return JSON.parse(data);
  if (typeof data === 'object' && (data.senderId != null || data.message !== undefined)) return data;
  return null;
}

/**
 * Called from socketService when socket is created. Registers the listener once on the socket.
 * @param {import('socket.io-client').Socket} socket
 */
export function registerChatMessageListener(socket) {
  if (!socket || typeof socket.on !== 'function') return;
  socket.off(ChatSocketEvents.messageSent);
  socket.on(ChatSocketEvents.messageSent, (data) => {
    try {
      const parsed = parsePayload(data);
      if (!parsed) return;
      chatMessageSubscribers.forEach((cb) => {
        try {
          cb(parsed);
        } catch (e) {
          console.warn('Chat message subscriber error:', e);
        }
      });
    } catch (e) {
      console.warn('Chat: parse message failed', e);
    }
  });
}

/**
 * Subscribe to incoming chat messages. Handler is called every time the server emits chatMessageSent.
 * Use this in ChatArea (or any component) so real-time messages are received regardless of when the socket connected.
 * @param {(message: Object) => void} onMessage
 * @returns {() => void} unsubscribe
 */
export function subscribeToChatMessages(onMessage) {
  if (typeof onMessage !== 'function') return () => {};
  chatMessageSubscribers.add(onMessage);
  return () => chatMessageSubscribers.delete(onMessage);
}
