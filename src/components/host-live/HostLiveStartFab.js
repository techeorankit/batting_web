"use client";

import { Radio } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { useT } from "@/lib/translate";

/**
 * Floating "Go Live" button rendered on root and followers pages.
 * Only visible for users with the host role. Fixed at the bottom-right of the
 * viewport and routes the host to /my-stream where they can preview and start
 * their own live broadcast.
 */
const HostLiveStartFab = () => {
  const router = useRouter();
  const t = useT();
  const isAuthenticated = useSelector((s) => s.auth?.isAuthenticated);
  const isHost = useSelector((s) => s.userProfile?.isHost);

  if (!isAuthenticated || !isHost) return null;

  return (
    <button
      type="button"
      onClick={() => router.push("/my-stream")}
      aria-label={t("go_live") || "Go Live"}
      className="fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-40 gradient-purple text-white rounded-full shadow-lg shadow-purple-primary-from/40 hover:shadow-xl hover:shadow-purple-primary-from/50 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 pl-4 pr-5 py-3 cursor-pointer"
    >
      <span className="relative flex items-center justify-center">
        <Radio className="w-5 h-5" />
        <span className="absolute -top-1 -right-1 w-2 h-2 bg-accent-error rounded-full animate-pulse" />
      </span>
      <span className="font-semibold text-sm uppercase tracking-wide">
        {t("GO_LIVE")}
      </span>
    </button>
  );
};

export default HostLiveStartFab;
