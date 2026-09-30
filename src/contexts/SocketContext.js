'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useSelector } from 'react-redux';
import { getSocketInstance } from '@/lib/socketService';
import { ChatSocketEvents } from '@/lib/socketChatConstants';

const SocketContext = createContext(null);

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}

/**
 * Syncs the module-level socket (created by authSlice initSocket) into React state
 * and exposes subscribeToEvent so chat can listen when socket is connected.
 * Pattern matches chatreference/SocketContext: subscribe when socket && isConnected.
 */
export function SocketProvider({ children }) {
  const user = useSelector((s) => s.auth.user);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);
  const retryTimerRef = useRef(null);
  const pollTimerRef = useRef(null);

  useEffect(() => {
    const userId = user?._id || user?.uid;
    if (!userId) {
      setSocket(null);
      setIsConnected(false);
      socketRef.current = null;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    let mounted = true;
    let s = null;
    let onConnect = null;
    let onDisconnect = null;

    const attach = (nextSocket) => {
      if (!mounted || !nextSocket) return false;
      if (socketRef.current === nextSocket && socket === nextSocket) return true;

      s = nextSocket;
      socketRef.current = s;
      
      setSocket(s);

      onConnect = () => setIsConnected(true);
      onDisconnect = () => setIsConnected(false);

      s.on('connect', onConnect);
      s.on('disconnect', onDisconnect);
      setIsConnected(!!s.connected);
      return true;
    };

    const tryGetAndAttach = () => {
      const current = getSocketInstance();
      if (!current) return false;
      return attach(current);
    };

    // In some auth hydration sequences, initSocket initializes the module socket
    // after this effect runs. Poll until it becomes available so consumers can subscribe.
    if (!tryGetAndAttach()) {
      setSocket(null);
      setIsConnected(false);
    }
    if (!pollTimerRef.current) {
      pollTimerRef.current = setInterval(() => {
        if (!mounted) return;
        const current = getSocketInstance();
        if (!current) return;
        // Attach when the module socket becomes available or changes.
        if (socketRef.current !== current) attach(current);
      }, 500);
    }

    return () => {
      mounted = false;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (s && onConnect) s.off('connect', onConnect);
      if (s && onDisconnect) s.off('disconnect', onDisconnect);
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
    };
  }, [user?._id, user?.uid]);

  const subscribeToEvent = useCallback((eventName, callback) => {
    const s = socketRef.current || socket;
    if (!s || typeof s.on !== 'function') return () => {};
    s.on(eventName, callback);
    return () => {
      try {
        s.off(eventName, callback);
      } catch (e) {
        // ignore
      }
    };
  }, [socket]);

  const value = {
    socket,
    isConnected,
    subscribeToEvent,
    chatMessageSentEvent: ChatSocketEvents.messageSent,
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
