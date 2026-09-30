/** Local preview: mirrored so hand movements match user expectation. */
export function playLocalCallVideo(track, container) {
  if (!track || !container) return;
  try {
    container.innerHTML = '';
    track.play(container, { mirror: true });
  } catch {
    // ignore
  }
}

/** Remote participant video: not mirrored (shows their camera as-is). */
export function playRemoteCallVideo(track, container) {
  if (!track || !container) return;
  try {
    container.innerHTML = '';
    track.play(container, { mirror: true });
  } catch {
    // ignore
  }
}
