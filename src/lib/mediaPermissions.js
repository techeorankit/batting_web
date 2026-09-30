function supportsMediaDevices() {
  return (
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.enumerateDevices === 'function' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export async function queryMediaPermissionStates() {
  if (typeof navigator === 'undefined' || !navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return { camera: 'unknown', microphone: 'unknown' };
  }
  try {
    const mic = await navigator.permissions.query({ name: 'microphone' });
    const cam = await navigator.permissions.query({ name: 'camera' });
    return { camera: cam?.state || 'unknown', microphone: mic?.state || 'unknown' };
  } catch {
    return { camera: 'unknown', microphone: 'unknown' };
  }
}

export async function checkDeviceAvailability() {
  if (!supportsMediaDevices()) {
    return { supported: false, hasMic: false, hasCam: false, devices: [] };
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const hasMic = devices.some((d) => d && d.kind === 'audioinput');
    const hasCam = devices.some((d) => d && d.kind === 'videoinput');
    return { supported: true, hasMic, hasCam, devices };
  } catch {
    return { supported: true, hasMic: false, hasCam: false, devices: [] };
  }
}

export async function ensurePermissions(callType) {
  const availability = await checkDeviceAvailability();
  if (!availability.supported) {
    return { ok: false, reason: 'unsupported', ...availability };
  }

  const needsVideo = callType === 'video';
  if (!availability.hasMic) {
    return { ok: false, reason: 'no_mic', ...availability };
  }
  if (needsVideo && !availability.hasCam) {
    return { ok: false, reason: 'no_camera', ...availability };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: needsVideo,
    });
    // We only need permission; tracks will be created by Agora later.
    try {
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    return { ok: true, reason: null, ...availability };
  } catch (e) {
    return { ok: false, reason: 'permission_denied', error: e, ...availability };
  }
}

