"use client";

import React, { useEffect, useRef } from "react";
import { ArrowLeft, Loader2, Radio } from "lucide-react";
import { buildImageUrl } from "@/lib/api";
import { useT } from "@/lib/translate";

/**
 * Pre-broadcast camera preview shown at /my-stream.
 *
 * Renders the host's own local video track mirrored, with a header (back button +
 * profile chip) and a centered "Start Live" gradient button. Track lifecycle is
 * owned by the parent (MyStreamClient) so cancel/back can fully clean up.
 */
const HostLiveCameraPreview = ({
  host,
  videoTrack,
  hasMediaError,
  starting,
  startError,
  onStart,
  onBack,
}) => {
  const t = useT();
  const previewRef = useRef(null);

  useEffect(() => {
    if (!videoTrack || !previewRef.current) return;
    try {
      previewRef.current.innerHTML = "";
      videoTrack.play(previewRef.current, { mirror: true });
    } catch {
      // ignore play errors – UI will show fallback
    }
    return () => {
      if (previewRef.current) previewRef.current.innerHTML = "";
    };
  }, [videoTrack]);

  const hostName =
    host?.name || host?.username || host?.hostName || "";
  const hostImage = buildImageUrl(host?.profileImage || host?.image);
  const safeTopPadding = { paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" };
  const safeBottomPadding = { paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)" };

  return (
    <div className="fixed inset-0 h-[100dvh] bg-background z-50 flex flex-col overflow-hidden">
      <div className="flex-1 relative">
        <div className="absolute inset-0">
          <img
            src={hostImage || "/images/place_holder.webp"}
            alt=""
            className="w-full h-full object-cover blur-2xl scale-110"
          />
          <div className="absolute inset-0 bg-linear-to-b from-black/70 via-black/40 to-black/90" />
        </div>

        <div style={safeTopPadding} className="absolute top-0 left-0 right-0 z-10 p-4 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="glass p-2.5 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
            aria-label={t("go_back") || "Go back"}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {hostName && (
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-purple-primary-from">
                <img
                  src={hostImage || "/images/default-avatar.png"}
                  alt={hostName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = "/images/default-avatar.png";
                  }}
                />
              </div>
              <div>
                <h2 className="font-semibold text-lg text-white">{hostName}</h2>
                <p className="text-sm text-foreground-secondary">
                  {t("preview") || "Preview"}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="relative z-0 flex items-center justify-center h-full md:px-8">
          <div className="relative h-[100dvh] overflow-hidden z-10">
            <div
              ref={previewRef}
              className="w-screen md:w-[500px] h-[100dvh] object-cover bg-black"
            />
            {!videoTrack && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center px-4">
                  {hasMediaError ? (
                    <p className="text-white/80 text-sm max-w-xs">
                      {t("camera_permission_required") ||
                        "Camera access is required to start your live stream. Please allow camera and microphone permissions and try again."}
                    </p>
                  ) : (
                    <div className="flex flex-col items-center gap-3 text-white/80">
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <p className="text-sm">
                        {t("preparing_camera") || "Preparing camera..."}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={safeBottomPadding} className="absolute bottom-0 left-0 right-0 z-10 p-6 flex flex-col items-center justify-center gap-3 bg-linear-to-t from-black/80 to-transparent">
          {startError && (
            <p className="text-accent-error text-sm text-center max-w-xs bg-black/40 backdrop-blur-md rounded-xl px-4 py-2">
              {startError}
            </p>
          )}
          <button
            type="button"
            onClick={onStart}
            disabled={starting || !videoTrack}
            className="gradient-purple text-white rounded-full font-semibold tracking-wide flex items-center gap-3 px-8 py-4 shadow-lg shadow-purple-primary-from/40 hover:shadow-xl hover:shadow-purple-primary-from/50 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {starting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <span className="relative flex items-center justify-center">
                <Radio className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-accent-error rounded-full animate-pulse" />
              </span>
            )}
            <span className="text-base">
              {starting
                ? t("starting") || "Starting..."
                : t("start_live") || "Start Live"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default HostLiveCameraPreview;
