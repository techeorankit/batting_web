"use client";

import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useT } from "@/lib/translate";

const ANNOUNCEMENT_KEY = "stream_announcement";

/**
 * Pinned stream chat announcement from language JSON (`stream_announcement` key).
 */
export default function StreamChatAnnouncement({ variant = "desktop" }) {
  const t = useT();
  const selectedLanguageCode = useSelector((s) => s.translation?.selectedLanguageCode);
  const translationsByLanguageCode = useSelector(
    (s) => s.translation?.translationsByLanguageCode,
  );

  const text = useMemo(() => {
    const dict =
      (selectedLanguageCode &&
        translationsByLanguageCode?.[selectedLanguageCode]) ||
      {};
    const raw = dict[ANNOUNCEMENT_KEY];
    if (raw == null || String(raw).trim() === "") return null;
    return t(ANNOUNCEMENT_KEY);
  }, [selectedLanguageCode, translationsByLanguageCode, t]);

  if (!text) return null;

  const isMobile = variant === "mobile";

  return (
    <div
      className={
        isMobile
          ? "rounded-xl border border-accent-gold/25 bg-accent-gold/10 px-4 py-2 text-xs wrap-break-word min-w-0"
          : "rounded-xl border border-accent-gold/25 bg-accent-gold/10 px-3 py-2 text-sm wrap-break-word min-w-0"
      }
    >
      <p className="text-accent-gold/95 whitespace-pre-wrap wrap-break-word break-all">
        {text}
      </p>
    </div>
  );
}
