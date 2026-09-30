let AgoraRTC = null;
let agoraClient = null;
let agoraCallClient = null;
let agoraHostLiveClient = null;
let localAudioTrack = null;
let localVideoTrack = null;
let hostLiveAudioTrack = null;
let hostLiveVideoTrack = null;
let hostLiveTracksRequestVersion = 0;

const CALL_DEVICE_PREFS_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_call_device_prefs_v1`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeAgoraError(err) {
  const name = err?.name || err?.code || '';
  const message = err?.message || '';
  const reason = err?.reason || '';
  const raw = String(message || reason || name || 'unknown');
  const lowered = raw.toLowerCase();

  const isNotReadable =
    lowered.includes('notreadableerror') ||
    lowered.includes('not_readable') ||
    lowered.includes('could not start audio source') ||
    lowered.includes('could not start video source') ||
    lowered.includes('starting audio') ||
    lowered.includes('starting video');

  if (isNotReadable) {
    return {
      code: 'not_readable',
      userMessage: "Couldn't switch to that device. It may be in use by another app or unavailable. Try again or choose a different device.",
      raw,
    };
  }

  const isNotAllowed = lowered.includes('notallowederror') || lowered.includes('permission');
  if (isNotAllowed) {
    return {
      code: 'not_allowed',
      userMessage: "We couldn't access that device. Please check browser permissions and try again.",
      raw,
    };
  }

  return {
    code: 'unknown',
    userMessage: "Couldn't switch devices right now. Please try again.",
    raw,
  };
}

async function ensureAgoraLib() {
  if (AgoraRTC) return AgoraRTC;
  if (typeof window === 'undefined') return null;
  const mod = await import('agora-rtc-sdk-ng');
  AgoraRTC = mod.default || mod;
  return AgoraRTC;
}

function safeParseJson(s) {
  if (!s || typeof s !== 'string') return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function getCallDevicePrefs() {
  if (typeof window === 'undefined') return { micId: '', camId: '', speakerId: '' };
  try {
    const raw = window.localStorage?.getItem(CALL_DEVICE_PREFS_KEY);
    const parsed = safeParseJson(raw);
    return {
      micId: parsed?.micId || '',
      camId: parsed?.camId || '',
      speakerId: parsed?.speakerId || '',
    };
  } catch {
    return { micId: '', camId: '', speakerId: '' };
  }
}

export function setCallDevicePrefs(next) {
  if (typeof window === 'undefined') return false;
  try {
    const current = getCallDevicePrefs();
    const merged = {
      micId: typeof next?.micId === 'string' ? next.micId : current.micId,
      camId: typeof next?.camId === 'string' ? next.camId : current.camId,
      speakerId: typeof next?.speakerId === 'string' ? next.speakerId : current.speakerId,
    };
    window.localStorage?.setItem(CALL_DEVICE_PREFS_KEY, JSON.stringify(merged));
    return true;
  } catch {
    return false;
  }
}

function pickPreferredDeviceId(devices, preferredId) {
  if (!Array.isArray(devices) || devices.length === 0) return '';
  if (preferredId && devices.some((d) => d?.deviceId === preferredId)) return preferredId;
  const def = devices.find((d) => d?.deviceId === 'default');
  if (def?.deviceId) return def.deviceId;
  const labeled = devices.find((d) => d?.label && String(d.label).trim().length > 0);
  if (labeled?.deviceId) return labeled.deviceId;
  const first = devices[0];
  return first?.deviceId || '';
}

export function getAgoraClient() {
  return agoraClient;
}

export async function initAgoraClient() {
  if (typeof window === 'undefined') return null;
  if (agoraClient) return agoraClient;

  const Agora = await ensureAgoraLib();
  if (!Agora) return null;

  agoraClient = Agora.createClient({
    mode: 'live',
    codec: 'vp8',
  });

  await agoraClient.setClientRole('audience', { level: 2 });

  return agoraClient;
}

export async function destroyAgoraClient() {
  agoraClient = await leaveAndDisposeClient(agoraClient);
}

export function getAgoraCallClient() {
  return agoraCallClient;
}

export function getAgoraCallLocalTracks() {
  return { localAudioTrack, localVideoTrack };
}

export async function initAgoraCallClient() {
  if (typeof window === 'undefined') return null;
  if (agoraCallClient) return agoraCallClient;

  const Agora = await ensureAgoraLib();
  if (!Agora) return null;

  agoraCallClient = Agora.createClient({
    mode: 'rtc',
    codec: 'vp8',
  });

  return agoraCallClient;
}

export async function getAgoraCallDeviceLists() {
  const Agora = await ensureAgoraLib();
  if (!Agora) return { microphones: [], cameras: [], speakers: [] };

  let microphones = [];
  let cameras = [];
  try {
    microphones = await Agora.getMicrophones();
  } catch {}
  try {
    cameras = await Agora.getCameras();
  } catch {}

  let speakers = [];
  try {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      const all = await navigator.mediaDevices.enumerateDevices();
      speakers = (all || []).filter((d) => d && d.kind === 'audiooutput');
    }
  } catch {}

  return { microphones: microphones || [], cameras: cameras || [], speakers: speakers || [] };
}

export async function createAgoraCallLocalTracks(callType, opts = {}) {
  const Agora = await ensureAgoraLib();
  if (!Agora) return { audioTrack: null, videoTrack: null };

  const { microphones, cameras } = await getAgoraCallDeviceLists();
  const prefs = getCallDevicePrefs();
  const preferredMicId = typeof opts?.micId === 'string' && opts.micId ? opts.micId : prefs.micId;
  const preferredCamId = typeof opts?.camId === 'string' && opts.camId ? opts.camId : prefs.camId;

  const micId = pickPreferredDeviceId(microphones, preferredMicId);
  const camId = pickPreferredDeviceId(cameras, preferredCamId);

  // If we pass an invalid/empty id, let Agora/browser choose the default.
  const micOptions = micId ? { microphoneId: micId } : undefined;
  try {
    localAudioTrack = await Agora.createMicrophoneAudioTrack(micOptions);
  } catch (e) {
    // If a specific mic fails (NOT_READABLE / device busy), fall back to system default once.
    if (micOptions) {
      try {
        localAudioTrack = await Agora.createMicrophoneAudioTrack();
      } catch {
        throw e;
      }
    } else {
      throw e;
    }
  }

  if (callType === 'video') {
    const camOptions = camId ? { cameraId: camId } : undefined;
    try {
      localVideoTrack = await Agora.createCameraVideoTrack(camOptions);
    } catch (e) {
      if (camOptions) {
        try {
          localVideoTrack = await Agora.createCameraVideoTrack();
        } catch {
          throw e;
        }
      } else {
        throw e;
      }
    }
  }

  return { audioTrack: localAudioTrack, videoTrack: localVideoTrack };
}

export async function joinAgoraCall({ appId, channel, token, uid }) {
  const client = await initAgoraCallClient();
  if (!client) return null;
  await client.join(appId, String(channel), token || null, uid ?? null);
  return client;
}

export async function publishAgoraCallTracks({ audioTrack, videoTrack }) {
  const client = await initAgoraCallClient();
  if (!client) return false;
  const tracks = [audioTrack, videoTrack].filter(Boolean);
  console.warn('tracks', tracks)
  if (tracks.length === 0) return true;
  await client.publish(tracks);
  return true;
}

function isAudioTrackPublishedOnClient(client, track) {
  if (!client || !track) return false;
  try {
    const list = client.localTracks || client._localTracks || [];
    if (Array.isArray(list) && list.includes(track)) return true;
  } catch {}
  try {
    const list = client.publishedLocalTracks || client._publishedLocalTracks || [];
    if (Array.isArray(list) && list.includes(track)) return true;
  } catch {}
  try {
    const list = client._publishedTracks || [];
    if (Array.isArray(list) && list.includes(track)) return true;
  } catch {}
  return false;
}

export async function ensureAgoraCallAudioPublished() {
  const client = await initAgoraCallClient();
  if (!client) return { ok: false, code: 'no_client', didPublish: false, message: '' };
  if (!localAudioTrack) return { ok: false, code: 'no_track', didPublish: false, message: '' };

  // If SDK exposes local tracks list, avoid double-publish.
  if (isAudioTrackPublishedOnClient(client, localAudioTrack)) {
    return { ok: true, code: 'already_published', didPublish: false, message: '' };
  }

  try {
    console.warn('localAudioTrack', localAudioTrack)
    await client.publish([localAudioTrack]);
    return { ok: true, code: 'published', didPublish: true, message: '' };
  } catch (e) {
    console.warn('error', e)
    return {
      ok: false,
      code: 'publish_failed',
      didPublish: false,
      message: e?.message || 'publish_failed',
    };
  }
}

async function safePublishTrack(client, track) {
  if (!client || !track) return false;
  try {
    await client.publish([track]);
    return true;
  } catch {
    return false;
  }
}

async function safeUnpublishTrack(client, track) {
  if (!client || !track) return false;
  try {
    await client.unpublish([track]);
    return true;
  } catch {
    return false;
  }
}

function safeStopCloseTrack(track) {
  if (!track) return;
  try {
    track.stop?.();
  } catch {}
  try {
    track.close?.();
  } catch {}
}

function clearCallLocalTracks() {
  safeStopCloseTrack(localAudioTrack);
  safeStopCloseTrack(localVideoTrack);
  localAudioTrack = null;
  localVideoTrack = null;
}

function clearHostLiveLocalTracks() {
  safeStopCloseTrack(hostLiveAudioTrack);
  safeStopCloseTrack(hostLiveVideoTrack);
  hostLiveAudioTrack = null;
  hostLiveVideoTrack = null;
}

async function leaveAndDisposeClient(client) {
  if (!client) return null;
  try {
    await client.leave();
  } catch {
    // swallow – likely already left
  }
  try {
    client.removeAllListeners?.();
  } catch {}
  return null;
}

export async function switchAgoraCallMicrophone(nextMicId) {
  const Agora = await ensureAgoraLib();
  if (!Agora) return { ok: false, code: 'no_agora', userMessage: "Couldn't switch microphone right now." };
  const client = await initAgoraCallClient();
  if (!client) return { ok: false, code: 'no_client', userMessage: "Couldn't switch microphone right now." };
  if (!localAudioTrack) return { ok: false, code: 'no_track', userMessage: "Couldn't switch microphone right now." };

  const nextId = typeof nextMicId === 'string' ? nextMicId : '';
  if (!nextId) return { ok: false, code: 'no_device', userMessage: "Couldn't switch microphone right now." };

  // Prefer in-place device switch.
  if (typeof localAudioTrack.setDevice === 'function') {
    try {
      await localAudioTrack.setDevice(nextId);
      return { ok: true, code: 'ok', userMessage: '' };
    } catch (e) {
      const info = normalizeAgoraError(e);
      if (info.code === 'not_readable') {
        try {
          await sleep(350);
          await localAudioTrack.setDevice(nextId);
          return { ok: true, code: 'ok', userMessage: '' };
        } catch (e2) {
          const info2 = normalizeAgoraError(e2);
          return { ok: false, code: info2.code, userMessage: info2.userMessage, raw: info2.raw };
        }
      }
      return { ok: false, code: info.code, userMessage: info.userMessage, raw: info.raw };
    }
  }

  // Transactional recreate: create+publish new track first, then unpublish/close old.
  const oldTrack = localAudioTrack;
  let newTrack = null;

  const attempt = async () => {
    newTrack = await Agora.createMicrophoneAudioTrack({ microphoneId: nextId });
    const published = await safePublishTrack(client, newTrack);
    if (!published) throw new Error('publish_failed');
  };

  try {
    await attempt();
  } catch (e) {
    const info = normalizeAgoraError(e);
    if (info.code === 'not_readable') {
      safeStopCloseTrack(newTrack);
      newTrack = null;
      try {
        await sleep(350);
        await attempt();
      } catch (e2) {
        safeStopCloseTrack(newTrack);
        return { ok: false, code: normalizeAgoraError(e2).code, userMessage: normalizeAgoraError(e2).userMessage, raw: normalizeAgoraError(e2).raw };
      }
    } else {
      safeStopCloseTrack(newTrack);
      return { ok: false, code: info.code, userMessage: info.userMessage, raw: info.raw };
    }
  }

  localAudioTrack = newTrack;
  await safeUnpublishTrack(client, oldTrack);
  safeStopCloseTrack(oldTrack);

  return { ok: true, code: 'ok', userMessage: '' };
}

export async function switchAgoraCallCamera(nextCamId) {
  const Agora = await ensureAgoraLib();
  if (!Agora) return { ok: false, code: 'no_agora', userMessage: "Couldn't switch camera right now." };
  const client = await initAgoraCallClient();
  if (!client) return { ok: false, code: 'no_client', userMessage: "Couldn't switch camera right now." };
  if (!localVideoTrack) return { ok: false, code: 'no_track', userMessage: "Couldn't switch camera right now." };

  const nextId = typeof nextCamId === 'string' ? nextCamId : '';
  if (!nextId) return { ok: false, code: 'no_device', userMessage: "Couldn't switch camera right now." };

  if (typeof localVideoTrack.setDevice === 'function') {
    try {
      await localVideoTrack.setDevice(nextId);
      return { ok: true, code: 'ok', userMessage: '' };
    } catch (e) {
      const info = normalizeAgoraError(e);
      if (info.code === 'not_readable') {
        try {
          await sleep(350);
          await localVideoTrack.setDevice(nextId);
          return { ok: true, code: 'ok', userMessage: '' };
        } catch (e2) {
          const info2 = normalizeAgoraError(e2);
          return { ok: false, code: info2.code, userMessage: info2.userMessage, raw: info2.raw };
        }
      }
      return { ok: false, code: info.code, userMessage: info.userMessage, raw: info.raw };
    }
  }

  const oldTrack = localVideoTrack;
  let newTrack = null;

  const attempt = async () => {
    newTrack = await Agora.createCameraVideoTrack({ cameraId: nextId });
    const published = await safePublishTrack(client, newTrack);
    if (!published) throw new Error('publish_failed');
  };

  try {
    await attempt();
  } catch (e) {
    const info = normalizeAgoraError(e);
    if (info.code === 'not_readable') {
      safeStopCloseTrack(newTrack);
      newTrack = null;
      try {
        await sleep(350);
        await attempt();
      } catch (e2) {
        safeStopCloseTrack(newTrack);
        return { ok: false, code: normalizeAgoraError(e2).code, userMessage: normalizeAgoraError(e2).userMessage, raw: normalizeAgoraError(e2).raw };
      }
    } else {
      safeStopCloseTrack(newTrack);
      return { ok: false, code: info.code, userMessage: info.userMessage, raw: info.raw };
    }
  }

  localVideoTrack = newTrack;
  await safeUnpublishTrack(client, oldTrack);
  safeStopCloseTrack(oldTrack);

  return { ok: true, code: 'ok', userMessage: '' };
}

export async function leaveAgoraCall() {
  if (!agoraCallClient) return;
  try {
    await agoraCallClient.leave();
  } catch {}
}

export async function destroyAgoraCallClient() {
  clearCallLocalTracks();
  agoraCallClient = await leaveAndDisposeClient(agoraCallClient);
}

// =====================
// Host-side LIVE broadcasting (separate client from the audience `agoraClient`).
// Used by /my-stream when a host goes live: live mode + host role + publish own tracks.
// =====================

export function getAgoraHostLiveClient() {
  return agoraHostLiveClient;
}

export function getHostLiveLocalTracks() {
  return { hostLiveAudioTrack, hostLiveVideoTrack };
}

export async function initAgoraHostLiveClient() {
  if (typeof window === 'undefined') return null;
  if (agoraHostLiveClient) return agoraHostLiveClient;

  const Agora = await ensureAgoraLib();
  if (!Agora) return null;

  agoraHostLiveClient = Agora.createClient({
    mode: 'live',
    codec: 'vp8',
  });

  await agoraHostLiveClient.setClientRole('host');

  return agoraHostLiveClient;
}

export async function createHostLiveTracks(opts = {}) {
  const requestVersion = ++hostLiveTracksRequestVersion;
  const Agora = await ensureAgoraLib();
  if (!Agora) return { audioTrack: null, videoTrack: null };

  const { microphones, cameras } = await getAgoraCallDeviceLists();
  const prefs = getCallDevicePrefs();
  const preferredMicId = typeof opts?.micId === 'string' && opts.micId ? opts.micId : prefs.micId;
  const preferredCamId = typeof opts?.camId === 'string' && opts.camId ? opts.camId : prefs.camId;

  const micId = pickPreferredDeviceId(microphones, preferredMicId);
  const camId = pickPreferredDeviceId(cameras, preferredCamId);

  let nextHostLiveAudioTrack = null;
  let nextHostLiveVideoTrack = null;

  try {
    const micOptions = micId ? { microphoneId: micId } : undefined;
    try {
      nextHostLiveAudioTrack = await Agora.createMicrophoneAudioTrack(micOptions);
    } catch (e) {
      if (micOptions) {
        nextHostLiveAudioTrack = await Agora.createMicrophoneAudioTrack();
      } else {
        throw e;
      }
    }

    const camOptions = camId ? { cameraId: camId } : undefined;
    try {
      nextHostLiveVideoTrack = await Agora.createCameraVideoTrack(camOptions);
    } catch (e) {
      if (camOptions) {
        nextHostLiveVideoTrack = await Agora.createCameraVideoTrack();
      } else {
        throw e;
      }
    }
  } catch (e) {
    safeStopCloseTrack(nextHostLiveAudioTrack);
    safeStopCloseTrack(nextHostLiveVideoTrack);
    if (requestVersion === hostLiveTracksRequestVersion) {
      hostLiveAudioTrack = null;
      hostLiveVideoTrack = null;
    }
    throw e;
  }

  // If a newer request started while this one was async, close stale tracks immediately.
  if (requestVersion !== hostLiveTracksRequestVersion) {
    safeStopCloseTrack(nextHostLiveAudioTrack);
    safeStopCloseTrack(nextHostLiveVideoTrack);
    return { audioTrack: hostLiveAudioTrack, videoTrack: hostLiveVideoTrack };
  }

  safeStopCloseTrack(hostLiveAudioTrack);
  safeStopCloseTrack(hostLiveVideoTrack);
  hostLiveAudioTrack = nextHostLiveAudioTrack;
  hostLiveVideoTrack = nextHostLiveVideoTrack;

  return { audioTrack: hostLiveAudioTrack, videoTrack: hostLiveVideoTrack };
}

export async function joinAgoraHostLive({ appId, channel, token, uid }) {
  const client = await initAgoraHostLiveClient();
  if (!client) return null;
  await client.join(appId, String(channel), token || null, uid ?? null);
  return client;
}

export async function publishHostLiveTracks() {
  const client = await initAgoraHostLiveClient();
  if (!client) return false;
  const tracks = [hostLiveAudioTrack, hostLiveVideoTrack].filter(Boolean);
  if (tracks.length === 0) return true;
  await client.publish(tracks);
  return true;
}

export async function leaveAgoraHostLive() {
  if (!agoraHostLiveClient) return;
  try {
    await agoraHostLiveClient.leave();
  } catch {
    // swallow
  }
}

export async function destroyAgoraHostLiveClient() {
  // Invalidate in-flight createHostLiveTracks() calls so stale results self-close.
  hostLiveTracksRequestVersion += 1;

  clearHostLiveLocalTracks();
  agoraHostLiveClient = await leaveAndDisposeClient(agoraHostLiveClient);
}

export async function destroyAllAgoraMediaClients() {
  await Promise.allSettled([
    destroyAgoraCallClient(),
    destroyAgoraHostLiveClient(),
    destroyAgoraClient(),
  ]);
}

