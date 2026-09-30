'use client';

import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useCallback, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchSingleHost, clearSingleHost } from '@/store/slices/hostsSlice';
import { openLoginModal } from '@/store/slices/uiSlice';
import { fetchFollowingList } from '@/store/slices/followingListSlice';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageCircle,
  Video,
  Phone,
  Share2,
  Flag,
  Circle,
  PlayCircle,
  X,
  Gift,
} from 'lucide-react';
import { buildFlagImageUrl, buildImageUrl } from '@/lib/api';
import httpClient from '@/lib/httpClient';
import HostProfileHeader from '@/components/profile/HostProfileHeader';
import HostProfileAbout from '@/components/profile/HostProfileAbout';
import HostProfileRates from '@/components/profile/HostProfileRates';
import HostProfileGallery from '@/components/profile/HostProfileGallery';
import { resolveLanguageLabel } from '@/lib/languages';
import { useT } from '@/lib/translate';
import { useCall } from '@/contexts/CallContext';
import SvgaPlayer from '@/components/SvgaPlayer';
import Image from 'next/image';

function ImageWithFallback({ src, alt, className, ...rest }) {
  const [error, setError] = useState(false);
  const effectiveSrc = error ? '/images/noData.png' : src;
  return (
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      onError={() => setError(true)}
      {...rest}
    />
  );
}

export default function ProfilePage() {
  const t = useT();
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const hostId = params?.hostId;
  const isLive = searchParams?.get('isLive') === 'true';
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const { singleHost, singleHostLoading, singleHostError, singleHostReceivedGifts } = useSelector((s) => s.hosts);
  const followingItems = useSelector((s) => s.followingList.items);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const authUser = useSelector((s) => s.auth.user);
  const { startCall, startFakeCall } = useCall();

  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockLoading, setBlockLoading] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [languagesCatalog, setLanguagesCatalog] = useState({});
  const host = singleHost;

  useEffect(() => {
    let cancelled = false;
    fetch('/languages.json', { cache: 'force-cache' })
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        if (!cancelled && data && typeof data === 'object') setLanguagesCatalog(data);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChatClick = useCallback(
    (host) => {
      if (!isAuthenticated) {
        dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
        return;
      }
      const receiverId = host._id || host.id;
      if (!receiverId) return;
      const name = host.name || host.username || host.hostName || '';
      const image = host.image || host.profileImage || host.avatar || '';
      const query = new URLSearchParams({
        receiverId,
        receiverName: name,
        receiverImage: image,
      }).toString();
      router.push(`/chat?${query}`);
    },
    [router, hostId, isAuthenticated, dispatch],
  );

  const handleStartVideoCall = useCallback(() => {
    if (!host) return;
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
      return;
    }
    const receiverId = host._id || host.id;
    if (!receiverId) return;
    const receiverName = host.name || host.username || host.hostName || '';
    const receiverImage = host.image || host.profileImage || host.avatar || '';
    if (host?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'video',
        fakeVideos: host?.video || [],
      });
      return;
    }
    const hostCharges = {
      audioCallCharge: host.audioCallCharge ?? host.audioCallRate ?? 0,
      videoCallCharge: host.videoCallCharge ?? host.privateCallRate ?? 0,
    };
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'video',
      hostCharges,
      isFollow: isFollowing,
    });
  }, [dispatch, host, hostId, isAuthenticated, isFollowing, startCall, startFakeCall]);

  const handleStartAudioCall = useCallback(() => {
    if (!host) return;
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
      return;
    }
    const receiverId = host._id || host.id;
    if (!receiverId) return;
    const receiverName = host.name || host.username || host.hostName || '';
    const receiverImage = host.image || host.profileImage || host.avatar || '';
    if (host?.isFake) {
      startFakeCall({
        receiverId,
        receiverName,
        receiverImage,
        callType: 'audio',
        fakeVideos: host?.video || [],
      });
      return;
    }
    const hostCharges = {
      audioCallCharge: host.audioCallCharge ?? host.audioCallRate ?? 0,
      videoCallCharge: host.videoCallCharge ?? host.privateCallRate ?? 0,
    };
    startCall({
      receiverId,
      receiverName,
      receiverImage,
      callType: 'audio',
      hostCharges,
      isFollow: isFollowing,
    });
  }, [dispatch, host, hostId, isAuthenticated, isFollowing, startCall, startFakeCall]);

  useEffect(() => {
    if (hostId) {
      dispatch(fetchSingleHost(hostId));
    }
    return () => dispatch(clearSingleHost());
  }, [hostId, dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    dispatch(fetchFollowingList());
  }, [dispatch, isAuthenticated]);


  const isOwnProfile = useMemo(() => {
    if (!isAuthenticated || !host) return false;
    const hid = host._id || host.id;
    if (!hid) return false;
    const vid =
      profileUser?._id ||
      profileUser?.id ||
      authUser?._id ||
      authUser?.id;
    if (!vid) return false;
    return String(hid) === String(vid);
  }, [isAuthenticated, host, profileUser, authUser]);

  const isFollowingFromList = useMemo(() => {
    if (!host || !Array.isArray(followingItems)) return false;
    const targetId = host._id || host.id;
    if (!targetId) return false;

    return followingItems.some((item) => {
      const followingId = item?.followingId;
      if (!followingId) return false;
      if (typeof followingId === 'string') {
        return followingId === targetId;
      }
      return followingId?._id === targetId;
    });
  }, [host, followingItems]);
  const imageUrl = host
    ? buildImageUrl(host.profileImage || host.image || host.avatar, '/images/noData.png')
    : '';
  const name = host?.name || host?.username || host?.hostName || 'Unknown';
  const age = host?.age ?? '';
  const country = host?.country || 'Unknown';
  const countryFlag = host?.countryFlag || '🌍';
  const isOnline = host ? (host.isLive ?? host.isOnline ?? isLive) : false;
  const languagesRaw = host?.language ?? host?.languages;
  const languageCodes = useMemo(() => {
    if (Array.isArray(languagesRaw)) return languagesRaw.map(String).map((s) => s.trim()).filter(Boolean);
    if (typeof languagesRaw === 'string')
      return languagesRaw.split(',').map((l) => l.trim()).filter(Boolean);
    return [];
  }, [languagesRaw]);
  const languages = useMemo(
    () => languageCodes.map((code) => resolveLanguageLabel(code, languagesCatalog)),
    [languageCodes, languagesCatalog],
  );

  const impressionsRaw = host?.impression ?? host?.impressions;
  const impressions = useMemo(() => {
    if (Array.isArray(impressionsRaw))
      return impressionsRaw.map((x) => String(x || '').trim()).filter(Boolean);
    if (typeof impressionsRaw === 'string')
      return impressionsRaw.split(',').map((x) => x.trim()).filter(Boolean);
    return [];
  }, [impressionsRaw]);

  const about = host?.bio || host?.about || host?.selfIntro || host?.description || '';
  const rates = host?.rates ?? {
    message: 10,
    video: 50,
    audio: 30,
  };

  const gallery = useMemo(() => {
    if (!host) return [];
    const photos = (host.photoGallery || []).map((p, i) => ({
      id: `p-${i}`,
      type: 'image',
      url: buildImageUrl(p),
      thumbnail: buildImageUrl(p),
    }));
    const videoSources = [
      ...(host.profileVideo || []),
      ...(host.video || []),
      ...(host.liveVideo || []),
    ];
    const videos = videoSources.map((v, i) => ({
      id: `v-${i}`,
      type: 'video',
      url: buildImageUrl(v),
      thumbnail: buildImageUrl(v),
    }));
    return [...photos, ...videos];
  }, [host]);

  useEffect(() => {
    if (!host) return;
    const baseFollowers = host.followers ?? host.followerCount ?? 0;
    setFollowersCount(typeof baseFollowers === 'number' ? baseFollowers : 0);
    if (typeof host.isBlocked === 'boolean') {
      setIsBlocked(host.isBlocked);
    }
  }, [host]);

  useEffect(() => {
    if (!host) return;
    setIsFollowing(isFollowingFromList);
  }, [host, isFollowingFromList]);

  const handleFollowClick = useCallback(async () => {
    if (!host) return;
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
      return;
    }
    if (followLoading) return;

    setFollowLoading(true);
    setActionError(null);

    const prevFollowing = isFollowing;
    const prevCount = followersCount;

    setIsFollowing(!prevFollowing);
    setFollowersCount((current) =>
      Math.max(0, current + (prevFollowing ? -1 : 1)),
    );

    try {
      await httpClient.post(
        '/api/client/followerFollowing/handleFollowUnfollow',
        null,
        {
          params: { followingId: host._id },
        },
      );
      dispatch(fetchFollowingList());
    } catch (err) {
      setIsFollowing(prevFollowing);
      setFollowersCount(prevCount);
      setActionError(
        err?.response?.data?.message ||
        err.message ||
        'Failed to update follow status.',
      );
    } finally {
      setFollowLoading(false);
    }
  }, [dispatch, host, hostId, isAuthenticated, followLoading, isFollowing, followersCount]);

  const handleBlockClick = useCallback(async () => {
    if (!host) return;
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostId}` }));
      return;
    }
    if (blockLoading) return;

    setBlockLoading(true);
    setActionError(null);

    const prevBlocked = isBlocked;
    setIsBlocked(!prevBlocked);

    try {
      await httpClient.post('/api/client/block/blockHost', null, {
        params: { hostId: host._id },
      });
    } catch (err) {
      setIsBlocked(prevBlocked);
      setActionError(
        err?.response?.data?.message ||
        err.message ||
        'Failed to update block status.',
      );
    } finally {
      setBlockLoading(false);
    }
  }, [dispatch, host, hostId, isAuthenticated, blockLoading, isBlocked]);

  if (!hostId) {
    return (
      <main className="min-h-screen max-w-[1240px] mx-auto mt-24 sm:mt-28 px-4 sm:px-6 flex flex-col items-center justify-center">
        <p className="text-foreground-secondary mb-4">{t('host_id_not_found')}</p>
        <Link href="/" className="text-[#7E3FFF] font-medium hover:underline">
          {t('back_to_discover')}
        </Link>
      </main>
    );
  }

  if (singleHostLoading && !singleHost) {
    return (
      <main className="min-h-screen max-w-[1240px] mx-auto mt-24 sm:mt-28 px-4 sm:px-6 flex flex-col items-center justify-center py-16">
        <div className="w-14 h-14 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin mb-4" />
        <p className="text-foreground-secondary">{t('loading_profile')}</p>
      </main>
    );
  }

  if (singleHostError || !singleHost) {
    return (
      <main className="min-h-screen max-w-[1240px] mx-auto mt-24 sm:mt-28 px-4 sm:px-6 flex flex-col items-center justify-center py-16">
        <p className="text-red-600 text-lg mb-4">
          {singleHostError || t('no_profile_data')}
        </p>
        <Link
          href="/"
          className="px-6 py-3 rounded-2xl gradient-purple text-white font-semibold hover:shadow-lg transition-all"
        >
          {t('back_to_discover')}
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen pb-24 lg:pb-0 overflow-x-hidden">
      <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 md:py-6 sm:pt-[96px]">
        {/* Back Button */}
        <button
          type="button"
          onClick={() => router.back()}
          className="relative z-10 w-fit flex items-center gap-2 text-white/75 hover:text-white transition-colors mb-4 md:mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-base md:text-sm">{t('back')}</span>
        </button>

        <HostProfileHeader
          host={host}
          name={name}
          age={age}
          country={country}
          isOnline={isOnline}
          followersCount={followersCount}
          languages={languages}
          imageUrl={imageUrl}
          showBlock
          onBlockClick={handleBlockClick}
          blockLoading={blockLoading}
          isBlocked={isBlocked}
          showFollowButton={!isOwnProfile}
          isFollowing={isFollowing}
          followLoading={followLoading}
          onFollowClick={handleFollowClick}
          ImageComponent={ImageWithFallback}
          leftColumnAfterImage={
            <div className="hidden lg:flex flex-col gap-3 md:gap-4 mt-4 md:mt-6 w-full min-w-0">
              <HostProfileRates host={host} variant="sidebar" />
              {!isHost ? (
                <div className="grid grid-cols-3 gap-1.5 w-full min-w-0">
                  <button
                    type="button"
                    onClick={() => handleChatClick(host)}
                    className="min-w-0 gradient-messages gap-1 text-xs font-medium py-2.5 px-1.5 rounded-xl transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/25 text-white cursor-pointer leading-tight"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate text-center">{t('message')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStartVideoCall}
                    className="min-w-0 gradient-video gap-1 text-xs font-medium py-2.5 px-1.5 rounded-xl transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/25 text-white cursor-pointer leading-tight"
                  >
                    <Video className="w-4 h-4 shrink-0" />
                    <span className="truncate text-center">{t('video')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStartAudioCall}
                    className="min-w-0 gradient-audio gap-1 text-xs font-medium py-2.5 px-1.5 rounded-xl transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/25 text-white cursor-pointer leading-tight"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span className="truncate text-center">{t('audio')}</span>
                  </button>
                </div>
              ) : null}
            </div>
          }
        >
          <HostProfileAbout about={about} impressions={impressions} />
          <div className="lg:hidden">
            <HostProfileRates host={host} />
          </div>
          <HostProfileGallery
            host={host}
            name={name}
            gallery={gallery}
            ImageComponent={ImageWithFallback}
          />

          {Array.isArray(singleHostReceivedGifts) && singleHostReceivedGifts.length > 0 && (
            <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
              <div className="flex items-center gap-2 mb-3 md:mb-4">
                <Gift className="w-4 h-4 text-white" />
                <h2 className="font-semibold text-base md:text-lg text-white">{t('received_gifts')}</h2>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2 md:gap-3">
                {singleHostReceivedGifts.map((gift) => {
                  const thumbSrc = buildImageUrl(gift.giftImage);
                  const isSVGA = gift.giftImage.endsWith('.svga');
                  return (
                    <div
                      key={gift.giftId}
                      className="flex flex-col items-center gap-1.5 glass-2 rounded-xl p-2 border"
                    >
                      <div className="relative w-full aspect-square rounded-lg overflow-hidden flex items-center justify-center">
                        {isSVGA ? <SvgaPlayer url={thumbSrc} width={100} height={100} /> : <ImageWithFallback
                          src={thumbSrc}
                          alt="gift"
                          className="w-full h-full object-contain"
                        />}
                        {gift.totalReceived > 1 && (
                          <span className="absolute bottom-0.5 right-0.5 text-[10px] font-semibold bg-black/60 text-white px-1 rounded-md leading-tight">
                            ×{gift.totalReceived}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-yellow-400 font-medium leading-tight flex items-center gap-1">
                        {gift.giftCoin} <Image width={12} height={12} src="/images/giftcoin.png" alt="Gift Coin" className="w-3 h-3" onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = '/images/noData.png';
                        }} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Buttons - Sticky on Mobile */}
          {!isHost && <div className="lg:hidden fixed bottom-20 left-0 right-0 z-40 px-4 pb-3 pt-2 bg-linear-to-t from-[#1A0033] via-[#1A0033]/95 to-transparent backdrop-blur-sm">
            <div className="grid grid-cols-3 gap-2 max-w-[1240px] mx-auto">
              <button
                type="button"
                onClick={() => handleChatClick(host)}
                className="w-full gradient-messages gap-1.5 text-sm py-3 px-3 rounded-xl font-medium transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/30 text-white cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="text-xs md:text-base">{t('chat')}</span>
              </button>
              <button
                type="button"
                onClick={handleStartVideoCall}
                className="w-full gradient-video gap-1.5 text-sm py-3 px-3 rounded-xl font-medium transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/30 text-white cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span className="text-xs md:text-base">{t('video')}</span>
              </button>
              <button
                type="button"
                onClick={handleStartAudioCall}
                className="w-full gradient-audio gap-1.5 text-sm py-3 px-3 rounded-xl font-medium transition-all hover:opacity-90 flex items-center justify-center shadow-lg shadow-purple-500/30 text-white cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                <span className="text-xs md:text-base">{t('audio')}</span>
              </button>
            </div>
          </div>}
        </HostProfileHeader>
      </div>
    </div>
  );
}
