'use client';

import { Bell, ChevronDown, Search, Globe, User, Flag, X, Crown } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { openLoginModal } from '@/store/slices/uiSlice';
import { ProfileDropdownNav } from './ProfileDropdownNav';
import ImageWithFallback from './ImageWithFallback';
import Image from 'next/image';
import { buildImageUrl } from '@/lib/api';
import { buildNavbarAvatarSrc, hasNavbarAvatar } from '@/lib/navbarAvatar';
import { fetchActiveLanguages, fetchTranslations, setSelectedLanguage } from '@/store/slices/translationSlice';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';
import { markNotificationRead } from '@/store/slices/notificationsSlice';
import PwaInstallNavButton from '@/components/pwa/PwaInstallNavButton';

export default function AppNavbar() {
  const t = useT();
  const pathname = usePathname() || '/';
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get('q') ?? '';
  const showDiscoverSearch = pathname === '/hosts';
  const [inputValue, setInputValue] = useState(urlQ);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);
  const [flagErrors, setFlagErrors] = useState({});

  const dispatch = useDispatch();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);
  const user = useSelector((s) => s.auth.user);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const profileUserLoading = useSelector((s) => s.userProfile.loading === true);
  const vipPrivilege = useSelector((s) => s.vipPrivilege.privilege);

  const isHost = useSelector((s) => s.userProfile.isHost);
  const hostProfile = useSelector((s) => s.hostProfile.host);

  const coinBalance = useMemo(() => {
    if (!profileUser) return null;
    return (
      profileUser?.coin ??
      profileUser?.coins ??
      profileUser?.coinBalance ??
      null
    );
  }, [profileUser]);

  const hostCoinBalance = useMemo(() => {
    if (!hostProfile) return null;
    return hostProfile?.coin ?? null;
  }, [hostProfile]);

  const [lastKnownCoins, setLastKnownCoins] = useState(null);

  useEffect(() => {
    if (!authHydrationDone || !isAuthenticated) {
      setLastKnownCoins(null);
      return;
    }

    const raw = isHost ? hostCoinBalance : coinBalance;
    // null means profile hasn't loaded yet or was cleared — keep the last known value
    if (raw == null) return;
    const n = Number(raw);
    if (Number.isFinite(n)) {
      setLastKnownCoins(n);
    }
  }, [authHydrationDone, isAuthenticated, isHost, coinBalance, hostCoinBalance, profileUserLoading]);

  const isVipUser = !!profileUser?.vipPlan?.validityType;
  const isVipFlag = profileUser?.isVip === true || isVipUser;
  const vipFrameBadge = vipPrivilege?.vipFrameBadge;

  const languages = useSelector((s) => s.translation.languages);
  const totalLanguages = useSelector((s) => s.translation.totalLanguages);
  const languagesStart = useSelector((s) => s.translation.start);
  const languagesLimit = useSelector((s) => s.translation.limit);
  const loadingLanguages = useSelector((s) => s.translation.loadingLanguages);
  const loadingLanguagesMore = useSelector((s) => s.translation.loadingLanguagesMore);
  const selectedLanguageCode = useSelector((s) => s.translation.selectedLanguageCode);

  const reduxNotifications = useSelector((s) => s.notifications?.items || []);
  const unreadNotificationCount = reduxNotifications.reduce((acc, n) => acc + (n?.unread ? 1 : 0), 0);

  const hasMoreLanguages = (languages?.length || 0) < (totalLanguages || 0);

  const avatarCtx = { isHost, hostProfile, profileUser, user };
  const navbarAvatarSrc = buildNavbarAvatarSrc(avatarCtx);
  const showNavbarAvatar = authHydrationDone && isAuthenticated && hasNavbarAvatar(avatarCtx);

  useEffect(() => {
    setInputValue(urlQ);
  }, [urlQ]);

  useEffect(() => {
    if (!showDiscoverSearch) return;
    const trimmed = inputValue.trim();
    const currentTrimmed = (searchParams.get('q') || '').trim();
    if (trimmed === currentTrimmed) return;
    const id = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) params.set('q', trimmed);
      else params.delete('q');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    }, 300);
    return () => clearTimeout(id);
  }, [inputValue, showDiscoverSearch, pathname, router, searchParams]);

  const handleClearSearch = () => {
    setInputValue('');
    const params = new URLSearchParams(searchParams.toString());
    params.delete('q');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  useEffect(() => {
    if (!showLanguage) return;
    if (loadingLanguages || loadingLanguagesMore) return;
    if ((languages?.length || 0) > 0) return;
    dispatch(fetchActiveLanguages({ start: 1, limit: languagesLimit || 10 }));
  }, [showLanguage, loadingLanguages, loadingLanguagesMore, languages, languagesLimit, dispatch]);

  const handleProfileClick = (e) => {
    if (!authHydrationDone) return;
    if (!isAuthenticated) {
      e.preventDefault();
      dispatch(openLoginModal({ redirectPath: '/profile' }));
      return;
    }
    setShowProfile(!showProfile);
    setShowNotifications(false);
    setShowLanguage(false);
  };

  const handleWalletClick = (e) => {
    if (!authHydrationDone) return;

    if (!isAuthenticated) {
      e.preventDefault();
      dispatch(openLoginModal({ redirectPath: '/wallet' }));
      return;
    }
  };

  const handleVipBadgeClick = (e) => {
    e.stopPropagation();
    router.push('/vip');
  };

  const handleLanguageScroll = (e) => {
    if (loadingLanguages || loadingLanguagesMore) return;
    if (!hasMoreLanguages) return;

    const el = e.currentTarget;
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (remaining > 80) return;

    const nextStart = Number(languagesStart || 1) + 1;
    dispatch(fetchActiveLanguages({ start: nextStart, limit: languagesLimit || 10 }));
  };

  const formatNotificationTime = (createdAt) => {
    const ts = Number(createdAt);
    if (!Number.isFinite(ts)) return '';
    const diffMs = Date.now() - ts;
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  };

  return (
    <header className="glass border-b border-card-border flex-shrink-0 sticky top-0 z-50">
      <div className="px-4 md:px-6 h-[56px] md:h-[60px] flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 md:w-9 md:h-9  rounded-xl flex items-center justify-center">
            <ImageWithFallback src="/icons/icon-72.png" alt={projectName} width={40} height={40} className="rounded-2xl w-full h-full object-cover" />
          </div>
          <span className="text-base md:text-lg font-bold hidden sm:inline text-white">{projectName}</span>
        </Link>

        {showDiscoverSearch ? (
          <div className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-foreground-muted" />
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={t('search_hosts')}
                className="w-full pl-10 pr-10 py-2 bg-white/5 rounded-2xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-sm placeholder:text-foreground-muted hover:bg-white/[0.07] text-white"
                aria-label={t('search_hosts')}
              />
              {inputValue.trim() ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-white/10 transition-colors text-white/75 hover:text-white cursor-pointer"
                  aria-label={t('clear')}
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="hidden md:block flex-1 max-w-xl" aria-hidden />
        )}

        <div className="flex items-center gap-2 md:gap-3">
          <PwaInstallNavButton />

          <Link
            href="/wallet"
            onClick={handleWalletClick}
            className="items-center gap-1.5 md:gap-2 bg-white/5 px-2.5 md:px-3 py-1.5 md:py-2.5 rounded-2xl border border-white/10 hover:border-[#B026FF] hover:bg-white/[0.07] transition-all cursor-pointer hidden md:flex"
          >
            <div className="w-4 h-4 md:w-[18px] md:h-[18px]">
              <Image src="/images/icon_2.webp" alt={t('coins')} fill className="h-full w-full object-cover static!" />
            </div>
            {/* <Coins className="w-4 h-4 md:w-[18px] md:h-[18px] text-accent-gold" /> */}
            {isAuthenticated ? (
              <span className="font-semibold text-[#FFB800] text-sm">
                {Number(lastKnownCoins ?? 0).toLocaleString()}
              </span>
            ) : 0}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowLanguage(!showLanguage);
                setShowNotifications(false);
                setShowProfile(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2.5 rounded-2xl transition-all text-white cursor-pointer hover:bg-white/5"
            >
              <Globe className="w-[18px] h-[18px]" />
              <span className="font-medium text-sm">{(selectedLanguageCode || 'en').toUpperCase()}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showLanguage && (
              <>
                <div
                  className="fixed inset-0 top-[60px] z-40"
                  onClick={() => setShowLanguage(false)}
                  aria-hidden
                />
                <div
                  className="absolute right-0 mt-2 w-56 glass rounded-2xl border border-card-border overflow-hidden z-50 shadow-[0_12px_48px_rgba(0,0,0,0.8)]"
                  style={{ background: '#1A0033' }}
                >
                  <div className="max-h-80 overflow-y-auto" onScroll={handleLanguageScroll}>
                    {(languages || []).map((lang) => (
                      <button
                        key={lang.languageCode}
                        type="button"
                        onClick={() => {
                          const code = String(lang.languageCode || '').trim();
                          if (!code) return;
                          dispatch(setSelectedLanguage(code));
                          dispatch(fetchTranslations({ languageCode: code, module: 'web' }));
                          setShowLanguage(false);
                        }}
                        className={`w-full text-left block px-4 py-2.5 hover:bg-white/10 transition-colors text-[14px] cursor-pointer ${
                          selectedLanguageCode === lang.languageCode
                            ? 'bg-white/5 text-purple-primary-from'
                            : 'text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {lang.localLanguageTitle || lang.languageTitle || lang.languageCode}
                          </span>

                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={buildImageUrl(lang.languageIcon)}
                            alt={lang.languageCode}
                            className="w-4 h-3 object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              setFlagErrors((prev) => ({
                                ...prev,
                                [lang.languageCode]: true,
                              }));
                            }}
                          />

                          {flagErrors[lang.languageCode] ? (
                            <div className="w-4 h-4 rounded-full flex items-center justify-center">
                              <Flag className="w-4 h-4 text-white" />
                            </div>
                          ) : null}
                        </div>
                      </button>
                    ))}

                    {(loadingLanguages || loadingLanguagesMore) && (
                      <div className="px-4 py-2.5 text-[13px] text-foreground-muted">
                        {t('loading')}
                      </div>
                    )}

                    {!loadingLanguages && (languages || []).length === 0 && (
                      <div className="px-4 py-2.5 text-[13px] text-foreground-muted">
                        {t('no_languages')}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>


          {/* <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfile(false);
                setShowLanguage(false);
              }}
              className="relative p-2 rounded-2xl hover:bg-white/5 transition-colors text-white cursor-pointer"
            >
              <Bell className="w-[20px] h-[20px]" />
              {unreadNotificationCount > 0 ? (
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#FF006E] rounded-full" />
              ) : null}
            </button>

            {showNotifications && (
              <>
                <div
                  className="fixed inset-0 top-[60px] z-40"
                  onClick={() => setShowNotifications(false)}
                  aria-hidden
                />
                <div
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] glass rounded-2xl border border-card-border overflow-hidden max-h-96 overflow-y-auto z-50 shadow-[0_12px_48px_rgba(0,0,0,0.8)]"
                  style={{ background: '#1A0033' }}
                >
                  <div className="p-4 border-b border-card-border">
                    <h3 className="font-semibold text-[15px] text-white">{t('notifications')}</h3>
                  </div>
                  {reduxNotifications.length === 0 ? (
                    <div className="px-4 py-3 text-[13px] text-foreground-muted">
                      No notifications
                    </div>
                  ) : (
                    reduxNotifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => {
                          dispatch(markNotificationRead(notification.id));
                          if (notification.url) window.open(notification.url, '_blank', 'noopener,noreferrer');
                        }}
                        className={`w-full text-left px-4 py-3 border-b border-card-border-50 last:border-0 text-white
                         ${notification.unread ? 'bg-[#B026FF]/10' : ''
                          } hover:bg-white/10 transition-colors`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="font-semibold text-[13px] mb-1">{notification.title}</p>
                            <p className="text-[12px] text-foreground-secondary">
                              {notification.message}
                            </p>
                          </div>
                          {notification.unread && (
                            <div className="w-2 h-2 bg-[#B026FF] rounded-full shrink-0 mt-1" />
                          )}
                        </div>
                        <p className="text-[11px] text-foreground-muted mt-1">
                          {formatNotificationTime(notification.createdAt)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div> */}



          {!isHost && isAuthenticated && isVipFlag ? (
            <button
              type="button"
              onClick={handleVipBadgeClick}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-linear-to-r from-amber-500 via-yellow-400 to-orange-500 py-1.5 px-2 text-[12px] font-semibold text-black shadow-[0_0_16px_rgba(251,191,36,0.35)] hover:opacity-90 transition-opacity cursor-pointer"
              aria-label={t('vip')}
            >
              <Crown className="w-4 h-4 shrink-0" aria-hidden />
              <span>{t('vip')}</span>
            </button>
          ) : null}

          <div className="relative">
            <button
              type="button"
              onClick={handleProfileClick}
              className="flex items-center gap-2 bg-white/5 lg:px-2.5 lg:py-1.5 rounded-2xl border border-white/10 hover:border-[#B026FF] hover:bg-white/[0.07] transition-all cursor-pointer"
              aria-expanded={showProfile}
              aria-haspopup="true"
            >
              {showNavbarAvatar ? (
                <>
                  <img
                    src={navbarAvatarSrc}
                    alt={t('profile')}
                    className="w-9 h-9 rounded-full object-cover"
                  />
                  {isVipFlag && vipFrameBadge && !isHost ? (
                    <img
                      src={buildImageUrl(vipFrameBadge)}
                      alt=""
                      className="pointer-events-none absolute left-[-1] sm:left-1 w-12 h-12 object-contain hidden lg:block"
                      aria-hidden
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = '/images/empty_img.png';
                      }}
                    />
                  ) : null}
                </>
              ) : (
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                  <User className="text-foreground-muted" />
                </div>
              )}
              <span className="hidden lg:block font-medium text-[14px] text-white">
                {isAuthenticated
                  ? isHost
                    ? hostProfile?.name
                    : profileUser?.name || user?.name || user?.username || 'Profile'
                  : 'Login'}
              </span>
              {/* {isVipUser && (
                <span className="hidden xl:inline-flex items-center gap-1 rounded-full bg-linear-to-r from-amber-500 via-yellow-400 to-orange-500 px-2 py-0.5 text-[11px] font-semibold text-black">
                  <Crown className="w-3 h-3" />
                  <span>VIP</span>
                </span>
              )} */}
            </button>

            {showProfile && isAuthenticated && (
              <ProfileDropdownNav onClose={() => setShowProfile(false)} />
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
