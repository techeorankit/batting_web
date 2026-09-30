/**
 * Generate a random 6-digit channel id (matches the length of the example
 * channel `304989` from the HostStreaming API).
 */
export function generateChannelId() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
