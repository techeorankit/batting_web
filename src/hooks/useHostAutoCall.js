import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSocket } from '@/contexts/SocketContext';
import { useCall } from '@/contexts/CallContext';
import { getRandomAvailableUser } from '@/lib/hostAutoCallApi';
import { resolveHostCallCharges, resolveMyHostId } from '@/lib/resolveMyHostId';
import { fetchHostInfo } from '@/store/slices/hostProfileSlice';

const LS_NEXT_AT = 'hostAutoCall.nextAt';
const LS_QUEUED_DUE = 'hostAutoCall.queuedDue';

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getStoredNextAt() {
  if (typeof window === 'undefined') return 0;
  const raw = window.localStorage.getItem(LS_NEXT_AT);
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function setStoredNextAt(value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_NEXT_AT, String(value || 0));
  } catch {}
}

function getStoredQueuedDue() {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(LS_QUEUED_DUE) === '1';
}

function setStoredQueuedDue(value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_QUEUED_DUE, value ? '1' : '0');
  } catch {}
}

export function useHostAutoCall() {
  const dispatch = useDispatch();
  const { isConnected } = useSocket();
  const { state: callState, startHostCall } = useCall();

  const user = useSelector((s) => s.auth.user);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const hostProfile = useSelector((s) => s.hostProfile?.host);
  const hostId = useMemo(() => resolveMyHostId(profileUser, user), [profileUser, user]);

  const liveSession = useSelector((s) => s.liveBroadcast?.liveSession);
  const liveStarting = useSelector((s) => s.liveBroadcast?.starting);

  const isBusy = callState !== 'idle' || !!liveSession || !!liveStarting;

  const hostVideoCharge = useMemo(() => {
    const { videoCallCharge } = resolveHostCallCharges(hostProfile);
    return safeNumber(videoCallCharge, 0);
  }, [hostProfile]);

  useEffect(() => {
    if (!hostId || !isHost) return;
    if (hostProfile) return;
    dispatch(fetchHostInfo(hostId));
  }, [dispatch, hostId, hostProfile, isHost]);

  const [pillOpen, setPillOpen] = useState(false);
  const [pillSecondsLeft, setPillSecondsLeft] = useState(0);
  const [candidate, setCandidate] = useState(null);

  const tickRef = useRef(null);
  const attemptInFlightRef = useRef(false);
  const pillTimerRef = useRef(null);
  const pillDeadlineRef = useRef(0);

  const scheduleNext = useCallback((ms = 60 * 1000) => {
    const nextAt = Date.now() + ms;
    setStoredNextAt(nextAt);
    setStoredQueuedDue(false);
    return nextAt;
  }, []);

  const closePill = useCallback(() => {
    setPillOpen(false);
    setPillSecondsLeft(0);
    setCandidate(null);
    pillDeadlineRef.current = 0;
    if (pillTimerRef.current) window.clearInterval(pillTimerRef.current);
    pillTimerRef.current = null;
  }, []);

  const cancelPendingCall = useCallback(() => {
    closePill();
    scheduleNext();
  }, [closePill, scheduleNext]);

  const openPill = useCallback((nextCandidate) => {
    setCandidate(nextCandidate || null);
    setPillOpen(true);
    const deadline = Date.now() + 10 * 1000;
    pillDeadlineRef.current = deadline;
    setPillSecondsLeft(10);
    if (pillTimerRef.current) window.clearInterval(pillTimerRef.current);
    pillTimerRef.current = window.setInterval(() => {
      const leftMs = Math.max(0, pillDeadlineRef.current - Date.now());
      const left = Math.ceil(leftMs / 1000);
      setPillSecondsLeft(left);
      if (left <= 0) {
        if (pillTimerRef.current) window.clearInterval(pillTimerRef.current);
        pillTimerRef.current = null;
      }
    }, 250);
  }, []);

  const finalizePillTimeout = useCallback(async () => {
    const current = candidate;
    closePill();
    if (!current?.userId) {
      scheduleNext();
      return;
    }
    await startHostCall({
      receiverId: current.userId,
      receiverName: current.username,
      receiverImage: current.userImage,
      isFollow: current.isFollowing,
    });
  }, [candidate, closePill, scheduleNext, startHostCall]);

  useEffect(() => {
    if (!pillOpen) return;
    if (!pillDeadlineRef.current) return;
    const timeoutId = window.setTimeout(() => {
      finalizePillTimeout();
    }, Math.max(0, pillDeadlineRef.current - Date.now()));
    return () => window.clearTimeout(timeoutId);
  }, [finalizePillTimeout, pillOpen]);

  const runAttempt = useCallback(async () => {
    if (!hostId || !isHost) return;
    if (!isConnected) return;
    if (!hostProfile) return;
    if (isBusy) return;
    if (attemptInFlightRef.current) return;
    attemptInFlightRef.current = true;

    try {
      const res = await getRandomAvailableUser(hostId);
      if (!res?.status) {
        scheduleNext();
        return;
      }
      const data = res?.data || null;
      const opponentId = data?.userId || null;
      if (!opponentId) {
        scheduleNext();
        return;
      }

      const userCoin = safeNumber(data?.userCoin ?? 0, 0);
      if (userCoin < hostVideoCharge) {
        scheduleNext();
        return;
      }

      openPill(data);
    } catch {
      scheduleNext();
    } finally {
      attemptInFlightRef.current = false;
    }
  }, [hostId, hostProfile, hostVideoCharge, isBusy, isConnected, isHost, openPill, scheduleNext]);

  useEffect(() => {
    if (!hostId || !isHost || !isConnected) return;

    const existingNextAt = getStoredNextAt();
    if (!existingNextAt || existingNextAt < 1) {
      scheduleNext();
    }

    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = window.setInterval(() => {
      if (!hostId || !isHost || !isConnected) return;
      if (pillOpen) return;
      const nextAt = getStoredNextAt();
      const queuedDue = getStoredQueuedDue();
      const due = queuedDue || (nextAt > 0 && Date.now() >= nextAt);
      if (!due) return;

      if (isBusy) {
        setStoredQueuedDue(true);
        return;
      }

      setStoredQueuedDue(false);
      runAttempt();
    }, 1250);

    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [hostId, isBusy, isConnected, isHost, pillOpen, runAttempt, scheduleNext]);

  const prevCallStateRef = useRef(callState);
  useEffect(() => {
    const prev = prevCallStateRef.current;
    prevCallStateRef.current = callState;
    if (!hostId || !isHost || !isConnected) return;
    if (prev !== 'idle' && callState === 'idle') {
      scheduleNext();
    }
  }, [callState, hostId, isConnected, isHost, scheduleNext]);

  return {
    pillOpen,
    pillSecondsLeft,
    candidate,
    cancelPendingCall,
  };
}

