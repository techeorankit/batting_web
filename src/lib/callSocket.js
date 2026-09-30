import { getSocketInstance } from '@/lib/socketService';
import { CallSocketEvents } from '@/lib/socketCallConstants';

function emitJson(eventName, payload) {
  const socket = getSocketInstance();
  if (!socket) return false;
  try {
    socket.emit(eventName, JSON.stringify(payload || {}));
    return true;
  } catch {
    return false;
  }
}

export function emitCallRinging(payload) {
  return emitJson(CallSocketEvents.callRinging, payload);
}

export function emitCallResponseHandled(payload) {
  return emitJson(CallSocketEvents.callResponseHandled, payload);
}

export function emitCallCancelled(payload) {
  return emitJson(CallSocketEvents.callCancelled, payload);
}

export function emitCallDisconnected(payload) {
  return emitJson(CallSocketEvents.callDisconnected, payload);
}

export function emitCallCoinChargedForFakeCall(payload) {
  return emitJson('callCoinChargedForFakeCall', payload);
}

