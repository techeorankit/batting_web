'use client';

import { buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';

export function getChatMessageAudioSrc(msg) {
  const t = useT();
  const audio = msg.audio || msg.voice || msg.message;
  if (audio == null || audio === '') return null;
  if (typeof audio === 'string' && /^https?:\/\//i.test(audio)) return audio;
  return buildImageUrl(audio);
}

export default function ChatMessageAudio({ msg, className = '' }) {
  const src = getChatMessageAudioSrc(msg);

  if (!src) {
    return <span className={`text-xs text-white/60 block py-2 ${className}`}>{t('audio_unavailable')}</span>;
  }

  return (
    <audio
      data-chat-audio
      controls
      preload="metadata"
      src={src}
      className={`w-[250px] lg:w-[320px] ${className}`}
    />
  );
}

