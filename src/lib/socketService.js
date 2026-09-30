import { io } from 'socket.io-client';

let socket = null;
let currentGlobalRoomId = null;

/**
 * Placeholder URL – replace with real socket endpoint later.
 */
const SOCKET_URL = process.env.NEXT_PUBLIC_BASE_URL || '';

export function getSocketInstance() {
  return socket;
}

export function initSocket(user, globalRoomIdOverride) {
  if (typeof window === 'undefined') return null;
  // Accept user with either _id or uid
  if (!user || (!user._id && !user.uid)) return null;

  // Use _id if available, otherwise fallback to uid (must match Dart: globalRoom: "globalRoom:${userId}")
  const baseUserId = user._id || user.uid;
  const globalRoomId = globalRoomIdOverride || baseUserId;

  // If socket already exists and is connected, return it
  if (socket && socket.connected) {
    // If the socket was created for a different globalRoom id, recreate it.
    if (currentGlobalRoomId && currentGlobalRoomId !== globalRoomId) {
      destroySocket();
    } else {
      return socket;
    }
  }

  // If socket exists but not connected, destroy it first
  if (socket) {
    destroySocket();
  }

  if (!SOCKET_URL) {
    console.warn('Socket URL not configured');
    return null;
  }

  const socketOptions = {
    transports: ['websocket'],
    query: { globalRoom: `globalRoom:${globalRoomId}` },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
  };

  socket = io(SOCKET_URL, socketOptions);
  currentGlobalRoomId = globalRoomId;

  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });

  return socket;
}

export function destroySocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  currentGlobalRoomId = null;
}
