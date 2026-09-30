"use client";

import React, { useEffect, useRef } from "react";
import {
  ArrowLeft,
  Eye,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { buildImageUrl } from "@/lib/api";
import { useT } from "@/lib/translate";
import LiveStreamGiftOverlaySlot from "./LiveStreamGiftOverlaySlot";
import StreamChatAnnouncement from "@/components/StreamChatAnnouncement";

/**
 * Live broadcasting view shown after the host successfully starts a stream.
 *
 * Layout:
 * - Top bar: back arrow on the left, LIVE badge + viewer count on the right.
 *   On mobile only, three small control buttons (camera, mic, end) appear
 *   inline next to the LIVE / viewer cluster.
 * - On desktop, the same three controls live as a centered floating cluster
 *   at the bottom of the video area with larger round icons.
 * - Profile chip below the top bar, centered own-video (mirrored), mobile
 *   bottom comments + input bar, and a desktop right-side `glass` chat
 *   sidebar.
 *
 * Differences vs the audience view:
 * - Plays the host's own local video track (no Agora subscribe).
 * - Chat input has no gift icon (hosts receive gifts, never send to themselves).
 * - Both the back arrow and the explicit End button trigger `onEnd` so the
 *   parent can emit liveStreamEnd before router.back().
 */
const HostLiveBroadcastView = ({
  host,
  videoTrack,
  joinerCount,
  comments,
  commentInput,
  onCommentInputChange,
  onSendComment,
  activeGiftOverlay,
  onGiftOverlayEnd,
  videoMuted,
  audioMuted,
  onToggleVideo,
  onToggleAudio,
  onEnd,
}) => {
  const t = useT();
  const videoContainerRef = useRef(null);
  const commentsListRef = useRef(null);
  const commentsListMobileRef = useRef(null);

  useEffect(() => {
    if (!videoTrack || !videoContainerRef.current) return;
    try {
      videoContainerRef.current.replaceChildren();
      videoTrack.play(videoContainerRef.current, { mirror: true });
    } catch {
      // ignore play errors
    }
  }, [videoTrack]);

  useEffect(() => {
    const shouldStickToBottom = (el) => {
      if (!el) return false;
      const distanceFromBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight;
      return distanceFromBottom <= 48;
    };
    const list = commentsListRef.current;
    const listMobile = commentsListMobileRef.current;
    if (shouldStickToBottom(list)) list.scrollTop = list.scrollHeight;
    if (shouldStickToBottom(listMobile))
      listMobile.scrollTop = listMobile.scrollHeight;
  }, [comments]);

  const hostName = host?.name || host?.username || host?.hostName || "";
  const hostImage = buildImageUrl(host?.profileImage || host?.image);
  const safeTopPadding = { paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" };
  const safeTopOffset = { top: "calc(env(safe-area-inset-top, 0px) + 5rem)" };
  const safeTopMutedOffset = { top: "calc(env(safe-area-inset-top, 0px) + 5.5rem)" };
  const safeBottomPadding = { paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)" };

  return (
    <div className="fixed inset-0 h-[100dvh] bg-background z-50 flex flex-col lg:flex-row overflow-hidden">
      <div className="flex-1 relative">
        <div className="absolute inset-0 backdrop-blur-2xl">
          <img
            src={hostImage || "/images/place_holder.webp"}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 backdrop-blur-xl bg-linear-to-b from-black/60 via-transparent to-black/80" />
        </div>

        <div style={safeTopPadding} className="absolute top-0 left-0 right-0 z-10 p-4 max-[360px]:px-2.5 max-[360px]:py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 max-[360px]:gap-2 min-w-0">
            <button
              type="button"
              onClick={onEnd}
              className="glass p-2.5 max-[360px]:p-2 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer shrink-0"
              aria-label={t("go_back") || "Go back"}
            >
              <ArrowLeft className="w-5 h-5 max-[360px]:w-4 max-[360px]:h-4" />
            </button>
            {hostName && (
              <div className="md:flex items-center gap-3 max-[360px]:gap-2 min-w-0 hidden">
                <div className="w-12 h-12 max-[360px]:w-9 max-[360px]:h-9 rounded-full overflow-hidden border-2 border-purple-primary-from shrink-0">
                  <img
                    src={hostImage || "/images/default-avatar.png"}
                    alt={hostName}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = "/images/default-avatar.png";
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">{hostName}</h2>
                  <p className="text-sm max-[360px]:text-xs text-foreground-secondary">
                    {t("live_now")}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 lg:gap-3 max-[360px]:gap-1.5 shrink-0">
            <div className="bg-accent-error px-3 py-1 max-[360px]:px-2 max-[360px]:py-1 lg:px-4 lg:py-2 rounded-full md:flex items-center gap-1.5 lg:gap-2 max-[360px]:gap-1 hidden">
              <div className="w-1.5 h-1.5 lg:w-2 lg:h-2 bg-white rounded-full animate-pulse" />
              <span className="text-xs max-[360px]:text-[10px] lg:text-sm font-semibold uppercase text-white">
                {t("live")}
              </span>
            </div>
            <div className="glass px-3 py-1 max-[360px]:px-2 max-[360px]:py-1 lg:px-4 lg:py-2 rounded-full flex items-center gap-1.5 lg:gap-2 max-[360px]:gap-1 text-white">
              <Eye className="w-3.5 h-3.5 max-[360px]:w-3 max-[360px]:h-3 lg:w-4 lg:h-4" />
              <span className="text-xs max-[360px]:text-[10px] lg:text-sm font-semibold">
                {joinerCount ?? 0}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleVideo}
              className="lg:hidden glass p-2 max-[360px]:p-1.5 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
              aria-label={t("toggle_camera") || "Toggle camera"}
            >
              {videoMuted ? (
                <VideoOff className="w-4 h-4" />
              ) : (
                <Video className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleAudio}
              className="lg:hidden glass p-2 max-[360px]:p-1.5 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
              aria-label={t("toggle_mic") || "Toggle mic"}
            >
              {audioMuted ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onEnd}
              className="lg:hidden bg-accent-error/90 hover:bg-accent-error p-2 max-[360px]:p-1.5 rounded-full transition-colors text-white cursor-pointer"
              aria-label={t("end_live") || "End live"}
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        </div>

        {hostName && (
          <div style={safeTopOffset} className="absolute left-4 md:left-6 max-[360px]:left-2.5 flex md:hidden items-center gap-3 max-[360px]:gap-2 z-10 max-w-[calc(100%-1.25rem)]">
            <div className="w-12 h-12 max-[360px]:w-9 max-[360px]:h-9 rounded-full overflow-hidden border-2 border-purple-primary-from shrink-0">
              <img
                src={hostImage || "/images/default-avatar.png"}
                alt={hostName}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = "/images/default-avatar.png";
                }}
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">{hostName}</h2>
              <p className="text-sm max-[360px]:text-xs text-foreground-secondary">
                {t("live_now")}
              </p>
            </div>
          </div>
        )}

        <div className="relative z-0 flex items-center justify-center h-full md:px-8">
          <div className="relative h-[100dvh] overflow-hidden z-10">
            <div className="relative w-screen md:w-[500px] h-[100dvh] bg-black">
              <div
                ref={videoContainerRef}
                className="absolute inset-0 object-cover"
              />
              <LiveStreamGiftOverlaySlot
                overlay={activeGiftOverlay}
                onEnd={onGiftOverlayEnd}
              />
            </div>
            {videoMuted && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                <div className="mx-4 w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 p-6 text-center text-white backdrop-blur-md">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/10">
                    <VideoOff className="h-8 w-8 text-white" />
                  </div>
                  <p className="mt-4 text-lg font-semibold">
                    {t("live_camera_off_you_title") || "Camera is turned off"}
                  </p>
                  {/* <p className="mt-1 text-sm text-white/80">
                    {t("live_camera_off_you_description") || "Your camera is currently off for viewers."}
                  </p> */}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="hidden lg:flex absolute bottom-6 left-1/2 -translate-x-1/2 z-10 items-center gap-3">
          <button
            type="button"
            onClick={onToggleVideo}
            className="glass w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors text-white cursor-pointer"
            aria-label={t("toggle_camera") || "Toggle camera"}
          >
            {videoMuted ? (
              <VideoOff className="w-5 h-5" />
            ) : (
              <Video className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors text-white cursor-pointer ${audioMuted ? "bg-red-500/85 hover:bg-red-500" : "hover:bg-white/10 glass"}`}
            aria-label={t("toggle_mic") || "Toggle mic"}
          >
            {audioMuted ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onEnd}
            className="bg-accent-error hover:bg-accent-error/90 w-12 h-12 rounded-full flex items-center justify-center transition-colors text-white cursor-pointer"
            aria-label={t("end_live") || "End live"}
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>

        <div style={safeBottomPadding} className="bg-linear-to-t from-black/80 to-transparent absolute bottom-0 left-0 right-0 z-10">
          <div
            className="lg:hidden space-y-2 max-h-64 overflow-y-auto overflow-x-hidden py-2 px-4 min-w-0"
            ref={commentsListMobileRef}
          >
            <StreamChatAnnouncement variant="mobile" />
            {comments.length === 0 ? (
              <p className="text-white/70 text-xs py-1">
                {t("no_comments_yet")}
              </p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-xl px-4 py-2 text-xs wrap-break-word min-w-0">
                  <span className="font-semibold text-white mr-1">
                    {c.user}:
                  </span>
                  <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                </div>
              ))
            )}
          </div>

          <div className="lg:hidden backdrop-blur-[2px] p-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder={t("say_something")}
                value={commentInput}
                onChange={(e) => onCommentInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onSendComment();
                  }
                }}
                className="flex-1 glass rounded-xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
              />
              <button
                type="button"
                onClick={onSendComment}
                className="gradient-purple p-3 rounded-xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all text-white cursor-pointer"
                aria-label={t("send") || "Send"}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex flex-col w-96 glass border-l border-card-border">
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-card-border flex items-center gap-2 text-white">
            <Users className="w-5 h-5" />
            <h3 className="font-semibold">{t("live_chat")}</h3>
          </div>

          <div
            ref={commentsListRef}
            className="overflow-y-auto overflow-x-hidden p-4 space-y-3 h-full min-w-0"
          >
            <StreamChatAnnouncement />
            {comments.length === 0 ? (
              <p className="text-foreground-muted text-sm">
                {t("no_comments_yet_say_something")}
              </p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="text-sm wrap-break-word min-w-0">
                  <span className="font-semibold mr-1 text-white">
                    {c.user}:
                  </span>
                  <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-card-border space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder={t("say_something")}
                value={commentInput}
                onChange={(e) => onCommentInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onSendComment();
                  }
                }}
                className="flex-1 glass rounded-xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
              />
              <button
                type="button"
                onClick={onSendComment}
                className="gradient-purple p-3 rounded-xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all text-white cursor-pointer"
                aria-label={t("send") || "Send"}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default HostLiveBroadcastView;
