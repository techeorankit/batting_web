"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, Eye, Gift, Send, Users, Volume2, VolumeX } from "lucide-react";
import LiveGiftDrawer from "./LiveGiftDrawer";
import LiveStreamGiftOverlaySlot from "./host-live/LiveStreamGiftOverlaySlot";
import { buildImageUrl } from "@/lib/api";
import { fetchGiftCategories, fetchGiftsByCategory } from "@/store/slices/giftSlice";
import { fetchSingleHost } from "@/store/slices/hostsSlice";
import { useT } from "@/lib/translate";
import Link from "next/link";
import useLiveStreamGifts from "@/hooks/useLiveStreamGifts";
import useStreamGiftAudioSuppression from "@/hooks/useStreamGiftAudioSuppression";
import StreamChatAnnouncement from "@/components/StreamChatAnnouncement";

const HOST_STORAGE_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}_current_host`;

const MOCK_USERNAMES = [
  "Alex", "Mia", "Jordan", "Sam", "Riley",
  "Casey", "Jamie", "Quinn", "Sky", "River",
  "Taylor", "Morgan", "Avery", "Charlie", "Finley",
  "Parker", "Reese", "Dakota", "Cameron", "Hayden",
];

const MOCK_MESSAGES = [
  "Where is everyone from?",
  "Back again with the good vibes",
  "So much fun here",
  "Love this stream!",
  "Hey from the UK",
  "This is so good",
  "Anyone else just got here?",
  "Best stream tonight",
  "Sending love to the host",
  "Can't believe I found this",
  "So relaxing to watch",
  "Hello from Canada",
  "The energy here is amazing",
  "Who else is watching late?",
  "This made my day",
  "Host is so talented",
  "First time here, loving it",
  "Came back for more",
  "So glad I clicked",
  "Vibes are immaculate",
  "Need more streams like this",
  "Hello everyone",
  "What a mood",
  "Host deserves all the love",
  "From the other side of the world",
  "Can't stop watching",
  "This is everything",
  "So good",
  "Thank you for streaming",
  "Feeling the vibes",
  "Who's been here from the start?",
  "Absolutely love this",
  "Host is amazing",
  "So chill",
  "Best part of my evening",
  "Hello from Australia",
  "This is the one",
  "So much talent",
  "Never leaving",
  "Found my new favorite",
  "Sending positive energy",
  "So glad I'm here",
  "This hits different",
  "Host is incredible",
  "What a stream",
  "Living for this",
  "So good to be here",
  "Everyone say hi",
  "This is fire",
  "Can't get enough",
  "So blessed to watch",
  "Host is a star",
  "More people need to see this",
  "Absolutely vibing",
  "This is the content I needed",
];

const MOCK_GIFT_SENDERS = [
  { name: "Maya Chen", handle: "maya_adventur" },
  { name: "William", handle: "william_fan" },
  { name: "Charlotte", handle: "charlotte_live" },
  { name: "Lucas", handle: "lucas_stream" },
  { name: "Amelia", handle: "amelia_watch" },
  { name: "Henry", handle: "henry_tokyo" },
  { name: "Evelyn", handle: "evelyn_vibes" },
  { name: "Alexander", handle: "alex_good" },
  { name: "Harper", handle: "harper_how" },
  { name: "Sebastian", handle: "seb_first" },
  { name: "Sophia", handle: "sophia_brown" },
  { name: "Benjamin", handle: "ben_flags" },
  { name: "Mia", handle: "mia_star" },
  { name: "James", handle: "james_music" },
];

function pickStableIndex(seed, length) {
  if (!length || length < 1) return 0;
  const value = String(seed || "");
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

const StreamViewClient = ({ hostId }) => {
  const router = useRouter();
  const t = useT();
  const dispatch = useDispatch();
  const videoRef = useRef(null);
  const [comments, setComments] = useState([]);
  const [commentInput, setCommentInput] = useState("");
  const [joinerCount] = useState(() => 10 + Math.floor(Math.random() * 41));
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showUI, setShowUI] = useState(true);

  const commentsListRef = useRef(null);
  const commentsListMobileRef = useRef(null);
  const {
    activeGiftOverlay,
    enqueueGiftFromPayload,
    finishCurrentGiftOverlay,
    clearGiftOverlayQueue,
  } = useLiveStreamGifts({ enabled: true });

  useStreamGiftAudioSuppression(isMuted);

  const { categories, giftsByCategory } = useSelector((s) => s.gifts);
  const singleHost = useSelector((s) => s.hosts.singleHost);
  const user = useSelector((s) => s.auth.user);

  const firstCategory = categories?.[0];
  const firstCategoryGifts = firstCategory ? giftsByCategory[firstCategory._id] || [] : [];

  // Resolve host: localStorage first (matching hostId), else Redux singleHost
  const host = useMemo(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(HOST_STORAGE_KEY);
        if (raw) {
          const stored = JSON.parse(raw);
          const id = stored?._id || stored?.id || stored?.hostId;
          if (id === hostId) return stored;
        }
      } catch {
        // ignore
      }
    }

    if (singleHost && (singleHost._id === hostId || singleHost.id === hostId)) {
      return singleHost;
    }

    return null;
  }, [hostId, singleHost]);

  const hostInfo = host;
  const hostProfileId = hostInfo?._id || hostInfo?.hostId || hostInfo?.id || null;
  const hostBannerUrl = useMemo(
    () => buildImageUrl(host?.image || host?.profileImage),
    [host?.image, host?.profileImage],
  );
  const videoUrl = useMemo(() => {
    if (!host) return null;
    const paths = [
      ...(host.profileVideo || []),
      ...(host.video || []),
      ...(host.liveVideo || []),
    ].filter(Boolean);
    const urls = paths.map((p) => buildImageUrl(p)).filter((u) => u);
    if (urls.length === 0) return null;
    const stableHostSeed = host._id || host.id || host.hostId || host.username || host.name || "host";
    return urls[pickStableIndex(stableHostSeed, urls.length)];
  }, [host]);
  const isConnecting = Boolean(videoUrl) && !videoReady;

  // Fetch host by id if not in localStorage
  useEffect(() => {
    if (host) return;
    dispatch(fetchSingleHost(hostId));
  }, [hostId, host, dispatch]);

  // Load gift categories and first category
  useEffect(() => {
    dispatch(fetchGiftCategories());
  }, [dispatch]);

  useEffect(() => {
    if (firstCategory && !giftsByCategory[firstCategory._id]) {
      dispatch(fetchGiftsByCategory(firstCategory._id));
    }
  }, [firstCategory, giftsByCategory, dispatch]);

  // Mock comments loop
  useEffect(() => {
    let active = true;
    const loop = () => {
      if (!active) return;
      const delay = 1000 + Math.random() * 4000;
      const t = setTimeout(() => {
        if (!active) return;
        const u = MOCK_USERNAMES[Math.floor(Math.random() * MOCK_USERNAMES.length)];
        const message = MOCK_MESSAGES[Math.floor(Math.random() * MOCK_MESSAGES.length)];
        setComments((prev) => {
          const next = [
            ...prev,
            { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, user: u, message },
          ];
          return next.slice(-50);
        });
        loop();
      }, delay);
      return () => clearTimeout(t);
    };
    loop();
    return () => {
      active = false;
    };
  }, []);

  // Auto gift overlay at random intervals
  useEffect(() => {
    const allGifts = firstCategory ? (giftsByCategory[firstCategory._id] || []) : [];
    if (allGifts.length === 0) return;

    let active = true;
    const schedule = () => {
      if (!active) return;
      const delay = 10000 + Math.random() * 20000;
      const t = setTimeout(() => {
        if (!active) return;
        const gift = allGifts[Math.floor(Math.random() * allGifts.length)];
        if (gift) {
          const sender = MOCK_GIFT_SENDERS[Math.floor(Math.random() * MOCK_GIFT_SENDERS.length)];
          enqueueGiftFromPayload({
            gift,
            sender: { name: sender.name },
            giftCount: 1,
          });
        }
        schedule();
      }, delay);
      return () => clearTimeout(t);
    };
    schedule();
    return () => {
      active = false;
      clearGiftOverlayQueue();
    };
  }, [firstCategory, giftsByCategory, clearGiftOverlayQueue, enqueueGiftFromPayload]);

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

  // Keep fake stream video in sync with mute toggle (browsers may block unmuted autoplay until play() is retried).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    if (!isMuted) {
      video.play().catch(() => {});
    }
  }, [isMuted, videoUrl, videoReady]);

  const handleBack = () => {
    clearGiftOverlayQueue();
    router.back();
  };
  const handleToggleUI = () => setShowUI((s) => !s);
  const handleMuteToggle = () => setIsMuted((m) => !m);
  const safeTopPadding = { paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" };
  const safeTopOffset = { top: "calc(env(safe-area-inset-top, 0px) + 5rem)" };
  const safeBottomPadding = { paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)" };

  const handleSendComment = () => {
    const text = commentInput.trim();
    if (!text) return;
    const displayName = user?.name || user?.username || user?.displayName || "Guest";
    setComments((prev) => {
      const next = [
        ...prev,
        {
          id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          user: displayName,
          message: text,
        },
      ];
      return next.slice(-50);
    });
    setCommentInput("");
  };

  const handleSendGift = (payload) => {
    const gift = payload?.gift ?? payload;
    const senderName =
      user?.name || user?.username || user?.displayName || "";
    enqueueGiftFromPayload({
      gift,
      sender: senderName ? { name: senderName } : null,
      giftCount: 1,
    });
    setGiftDrawerOpen(false);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] bg-background z-50 flex flex-col lg:flex-row overflow-hidden">
      {/* Main video / profile area (≈70%) */}
      <div className="flex-1 relative">
        {/* Background host image with gradient overlay */}
        <div className="absolute inset-0">
          {/* black tansparent color overlay */}
          <div className="absolute inset-0 bg-black/60" />
          <img
            src={hostBannerUrl || "/images/place_holder.webp"}
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 backdrop-blur-xl bg-linear-to-b from-black/60 via-transparent to-black/80" />
        </div>

        {isConnecting && (
          <div className="absolute inset-0 bg-linear-to-br from-[#1A0033] via-purple-900/95 to-[#1A0033] z-20 flex items-center justify-center">
            <div className="text-center px-4">
              <div className="relative inline-block mb-8">
                <div className="w-32 h-32 md:w-40 md:h-40 rounded-full overflow-hidden ring-4 ring-accent-error/50 animate-pulse">
                  <img
                    src={buildImageUrl(hostInfo?.profileImage || hostInfo?.image) || hostBannerUrl || "/images/place_holder.webp"}
                    alt={hostInfo?.name || hostInfo?.username || hostInfo?.hostName || "Host"}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute inset-0 rounded-full border-4 border-accent-error/30 animate-ping" />
                <div className="absolute -top-2 -right-2 bg-accent-error px-3 py-1 rounded-full flex items-center gap-1.5 shadow-lg">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  <span className="text-xs font-bold uppercase text-white">{t('live')}</span>
                </div>
              </div>

              <h2 className="text-2xl md:text-3xl font-bold mb-2">
                {hostInfo?.name || hostInfo?.username || hostInfo?.hostName || "Connecting"}
              </h2>

              <div className="flex items-center justify-center gap-2 mb-8">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-accent-error rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <p className="text-lg md:text-xl text-foreground-secondary ml-2">
                  {t('connecting_to_live')}
                </p>
              </div>

              <button
                type="button"
                onClick={handleBack}
                className="px-8 py-3 rounded-xl glass hover:bg-white/10 transition-all font-semibold text-white cursor-pointer"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}

        {/* Top Bar (back, LIVE, viewers, UI/mute) */}
        {showUI && (
          <div style={safeTopPadding} className="absolute top-0 left-0 right-0 z-10 p-4 max-[360px]:px-2.5 max-[360px]:py-3 flex items-center justify-between">
            <div className="flex items-center gap-3 max-[360px]:gap-2 z-10">
              <button
                type="button"
                onClick={handleBack}
                className="glass p-2.5 max-[360px]:p-2 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 max-[360px]:w-4 max-[360px]:h-4" />
              </button>

              {hostInfo && (
                <div className="hidden md:flex items-center gap-3 z-10">
                  <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-purple-primary-from">
                    {hostProfileId ? (
                      <Link href={`/profile/${hostProfileId}`}>
                        <img
                          src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                          alt={hostInfo.name || hostInfo.username || "Host"}
                          className="w-full h-full object-cover"
                        />
                      </Link>
                    ) : (
                      <img
                        src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                        alt={hostInfo.name || hostInfo.username || "Host"}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    {hostProfileId ? (
                      <Link href={`/profile/${hostProfileId}`}>
                        <h2 className="font-semibold text-lg text-white">
                          {hostInfo.name || hostInfo.username || hostInfo.hostName || "Host"}
                        </h2>
                      </Link>
                    ) : (
                      <h2 className="font-semibold text-lg text-white">
                        {hostInfo.name || hostInfo.username || hostInfo.hostName || "Host"}
                      </h2>
                    )}
                    <p className="text-sm text-foreground-secondary">
                      {t('live_now')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 max-[360px]:gap-1.5">
              <div className="bg-accent-error px-4 py-2 max-[360px]:px-2 max-[360px]:py-1 rounded-full flex items-center gap-2 max-[360px]:gap-1">
                <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                <span className="text-sm max-[360px]:text-[10px] font-semibold uppercase text-white">{t('live')}</span>
              </div>
              <div className="glass px-4 py-2 max-[360px]:px-2 max-[360px]:py-1 rounded-full flex items-center gap-2 max-[360px]:gap-1 text-white">
                <Eye className="w-4 h-4 max-[360px]:w-3 max-[360px]:h-3" />
                <span className="font-semibold max-[360px]:text-[10px]">
                  {joinerCount}
                </span>
              </div>
              <button
                type="button"
                onClick={handleMuteToggle}
                className="glass p-2.5 max-[360px]:p-2 rounded-full hover:bg-white/10 transition-colors text-white cursor-pointer"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              {/* <div className="hidden md:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleUI}
                  className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer"
                  aria-label={showUI ? "Hide UI" : "Show UI"}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    {showUI ? (
                      <>
                        <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="12" cy="12" r="3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </>
                    ) : (
                      <>
                        <path d="M17.94 17.94C16.2306 19.243 14.1491 20.4641 12 20.4641C5 20.4641 1 12 1 12C2.24389 9.68192 3.96914 7.65661 6.06 6.06M14.12 14.12C13.8454 14.4148 13.5141 14.6512 13.1462 14.8151C12.7782 14.9791 12.3809 15.0673 11.9781 15.0744C11.5753 15.0815 11.1751 15.0074 10.8016 14.8565C10.4281 14.7056 10.0887 14.4811 9.80385 14.1962C9.51897 13.9113 9.29439 13.5719 9.14351 13.1984C8.99262 12.8249 8.91853 12.4247 8.92563 12.0219C8.93274 11.6191 9.02091 11.2218 9.18488 10.8538C9.34884 10.4859 9.58525 10.1546 9.88 9.88M1 1L23 23M14.12 14.12L9.88 9.88M14.12 14.12L17.94 17.94M9.88 9.88L6.06 6.06" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </>
                    )}
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={handleMuteToggle}
                  className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer"
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M19.07 4.93C20.9447 6.80759 21.9979 9.34823 21.9979 12C21.9979 14.6518 20.9447 17.1924 19.07 19.07M15.54 8.46C16.4774 9.39764 17.0039 10.6692 17.0039 12C17.0039 13.3308 16.4774 14.6024 15.54 15.54" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="2" y1="2" x2="22" y2="22" stroke="white" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M19.07 4.93C20.9447 6.80759 21.9979 9.34823 21.9979 12C21.9979 14.6518 20.9447 17.1924 19.07 19.07M15.54 8.46C16.4774 9.39764 17.0039 10.6692 17.0039 12C17.0039 13.3308 16.4774 14.6024 15.54 15.54" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </div> */}
            </div>
          </div>
        )}

        {/* Host info */}
        {hostInfo && (
          <div style={safeTopOffset} className="absolute left-4 md:left-6 max-[360px]:left-2.5 flex md:hidden items-center gap-3 max-[360px]:gap-2 z-10 max-w-[calc(100%-1.25rem)]">
            <div className="w-12 h-12 max-[360px]:w-9 max-[360px]:h-9 rounded-full overflow-hidden border-2 border-purple-primary-from shrink-0">
              {hostProfileId ? (
                <Link href={`/profile/${hostProfileId}`}>
                  <img
                    src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                    alt={hostInfo.name || hostInfo.username || "Host"}
                    className="w-full h-full object-cover"
                  />
                </Link>
              ) : (
                <img
                  src={buildImageUrl(hostInfo.profileImage || hostInfo.image)}
                  alt={hostInfo.name || hostInfo.username || "Host"}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0">
              {hostProfileId ? (
                <Link href={`/profile/${hostProfileId}`}>
                  <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">
                    {hostInfo.name || hostInfo.username || hostInfo.hostName || "Host"}
                  </h2>
                </Link>
              ) : (
                <h2 className="font-semibold text-lg max-[360px]:text-sm text-white truncate">
                  {hostInfo.name || hostInfo.username || hostInfo.hostName || "Host"}
                </h2>
              )}
              <p className="text-sm max-[360px]:text-xs text-foreground-secondary">
                {t('live_now')}
              </p>
            </div>
          </div>
        )}


        {/* Centered video inside the main (profile) area — same frame as real live for gift overlay */}
        <div className="relative z-0 flex items-center justify-center h-full md:px-8">
          <div className="relative h-[100dvh] overflow-hidden z-10">
            <div className="relative w-screen md:w-[500px] h-[100dvh] bg-black">
              {videoUrl ? (
                <video
                  key={videoUrl}
                  ref={videoRef}
                  src={videoUrl}
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  controls={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  onLoadStart={() => setVideoReady(false)}
                  onCanPlay={() => setVideoReady(true)}
                />
              ) : (
                <div className="absolute inset-0 flex h-full w-full items-center justify-center">
                  {hostBannerUrl ? (
                    <img src={hostBannerUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <p className="text-sm text-white/60">{t('no_stream_available')}</p>
                  )}
                </div>
              )}
              <LiveStreamGiftOverlaySlot
                overlay={activeGiftOverlay}
                onEnd={finishCurrentGiftOverlay}
              />
            </div>
          </div>
        </div>

        {/* Mobile comments overlay + input / gift controls */}
        {showUI && (
          <div style={safeBottomPadding} className="bg-linear-to-t from-black/80 to-transparent absolute bottom-0 left-0 right-0 z-10">
            <div
              className="lg:hidden   space-y-2 max-h-64 overflow-y-auto overflow-x-hidden py-2 px-4 min-w-0"
              ref={commentsListMobileRef}
            >
              <StreamChatAnnouncement variant="mobile" />
              {comments.length === 0 ? (
                <p className="text-white/70 text-xs py-1">{t('no_comments_yet')}</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="rounded-xl px-4 py-2 text-xs wrap-break-word min-w-0">
                    <span className="font-semibold text-white mr-1">{c.user}:</span>
                    <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                  </div>
                ))
              )}
            </div>

            <div className="lg:hidden backdrop-blur-[2px] p-4">

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGiftDrawerOpen(true)}
                  className="glass p-3 rounded-xl hover:bg-white/10 transition-colors"
                  aria-label="Open gifts"
                >
                  <Gift className="w-5 h-5 text-accent-gold" />
                </button>
                <input
                  type="text"
                  placeholder={t('say_something')}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSendComment();
                    }
                  }}
                  className="flex-1 glass rounded-xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
                />
                <button
                  type="button"
                  onClick={handleSendComment}
                  className="gradient-purple p-3 rounded-xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all text-white"
                  aria-label="Send"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>

            </div>
          </div>
        )}
      </div>

      {/* Right sidebar - chat & gift button (≈30%) */}
      {showUI && (
        <div className="hidden lg:flex flex-col w-96 glass border-l border-card-border">
          <div className="flex flex-col h-full">
            <div className="p-4 border-b border-card-border flex items-center gap-2 text-white">
              <Users className="w-5 h-5" />
              <h3 className="font-semibold">{t('live_chat')}</h3>
            </div>

            <div ref={commentsListRef} className="overflow-y-auto overflow-x-hidden p-4 space-y-3 h-full min-w-0">
              <StreamChatAnnouncement />
              {comments.length === 0 ? (
                <p className="text-foreground-muted text-sm">{t('no_comments_yet_say_something')}</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="text-sm wrap-break-word min-w-0">
                    <span className="font-semibold mr-1 text-white">{c.user}:</span>
                    <span className="text-foreground-secondary whitespace-pre-wrap wrap-break-word break-all">{c.message}</span>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-card-border space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGiftDrawerOpen(true)}
                  className="glass p-3 rounded-2xl hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Open gifts"
                >
                  <Gift className="w-5 h-5 text-accent-gold" />
                </button>
                <input
                  type="text"
                  placeholder={t('say_something')}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSendComment();
                    }
                  }}
                  className="flex-1 glass rounded-2xl px-4 py-3 text-white placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-purple-primary-from/50"
                />
                <button
                  type="button"
                  onClick={handleSendComment}
                  className="gradient-purple p-3 text-white rounded-2xl hover:shadow-lg hover:shadow-purple-primary-from/30 transition-all cursor-pointer"
                  aria-label="Send"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      <LiveGiftDrawer
        open={giftDrawerOpen}
        onClose={() => setGiftDrawerOpen(false)}
        onSendGift={handleSendGift}
      />
    </div>
  );
};

export default StreamViewClient;
