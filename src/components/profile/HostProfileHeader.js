'use client';

import { Circle, Flag, Heart } from 'lucide-react';
import { buildFlagImageUrl, buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';
import { useSelector } from 'react-redux';
export default function HostProfileHeader({
  host,
  name,
  age,
  country,
  isOnline = false,
  followersCount = null,
  languages = [],
  imageUrl,
  children = null,
  onBlockClick,
  blockLoading = false,
  isBlocked = false,
  showBlock = false,
  ImageComponent = null,
  isEditing = false,
  values = null,
  onChange = null,
  onSelectProfileImage = null,
  leftColumnAfterImage = null,
  showFollowButton = false,
  isFollowing = false,
  followLoading = false,
  onFollowClick = null,
}) {

  const t = useT();

  const isHost = useSelector((s) => s.userProfile.isHost);

  const effectiveImageUrl =
    imageUrl || buildImageUrl(host?.profileImage || host?.image || host?.avatar, '/images/noData.png');

  const read = (k) => (values ? values[k] : undefined);
  const write = (k, v) => (typeof onChange === 'function' ? onChange(k, v) : null);

  const FlagImg = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={buildFlagImageUrl(host?.countryFlagImage)}
      alt=""
      className="w-6 h-4 rounded-[3px] object-cover"
    />
  );

  const MainImage = ImageComponent ? (
    <ImageComponent src={effectiveImageUrl} alt={name} className="w-full h-full object-cover" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveImageUrl}
      alt={name}
      className="w-full h-full object-cover"
      loading="lazy"
      decoding="async"
    />
  );

  return (
    <div className="grid lg:grid-cols-3 gap-4 md:gap-6">
      <div className="lg:col-span-1">
        <div className="glass rounded-2xl overflow-hidden border border-card-border sticky">
          <div className="relative aspect-3/4">
            {MainImage}

            {isOnline && (
              <div className="absolute top-3 md:top-4 left-3 md:left-4 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-full px-3 md:px-4 py-1.5 md:py-2">
                <Circle className="w-2.5 h-2.5 fill-accent-success text-accent-success" />
                <span className="text-xs md:text-sm font-medium">{t('online_now')}</span>
              </div>
            )}

            {isEditing && (
              <div className="absolute bottom-3 md:bottom-4 left-3 md:left-4 right-3 md:right-4">
                <label className="w-full cursor-pointer flex items-center justify-center gap-2 rounded-2xl py-2.5 md:py-3 bg-black/60 backdrop-blur-md transition-all text-white border border-white/10 hover:bg-black/75">
                  <span className="text-sm md:text-base font-medium">{t('change_photo')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.currentTarget.files?.[0] || null;
                      if (typeof onSelectProfileImage === 'function') onSelectProfileImage(f);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
              </div>
            )}

            {!isHost && showFollowButton && typeof onFollowClick === 'function' && !isEditing && (
              <div className="absolute bottom-3 md:bottom-4 left-3 md:left-4 right-3 md:right-4">
                <button
                  type="button"
                  onClick={onFollowClick}
                  disabled={followLoading}
                  className="w-full cursor-pointer flex items-center justify-center gap-2 rounded-2xl py-2.5 md:py-3 bg-black/60 backdrop-blur-md transition-all text-white border border-white/10 hover:bg-black/75 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span className="text-sm md:text-base font-medium">
                    {followLoading ? t('loading') : isFollowing ? t('unfollow') : t('follow')}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
        {leftColumnAfterImage}
      </div>

      <div className="lg:col-span-2 space-y-4 md:space-y-6">
        <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
          <div className="flex items-start justify-between mb-3 md:mb-4">
            <div className="min-w-0">
              {isEditing ? (
                <input
                  type="text"
                  value={read('name') ?? ''}
                  onChange={(e) => write('name', e.target.value)}
                  className="w-full px-3 py-2.5 bg-white/5 rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-lg md:text-2xl font-bold text-white"
                  placeholder={t('name')}
                />
              ) : (
                <h1 className="text-2xl md:text-3xl font-bold mb-1 md:mb-2 text-white truncate">
                  {name}
                  {age ? `, ${age}` : ''}
                </h1>
              )}

              <div className="flex items-center gap-2 text-foreground-secondary">

                {isEditing ? (
                  null
                ) : (<>
                  <span className="text-lg md:text-xl">{FlagImg}</span>
                  <span className="text-sm md:text-base">{country}</span>
                </>
                )}
              </div>
            </div>

            {/* {showBlock && (
              <button
                type="button"
                onClick={onBlockClick}
                disabled={blockLoading}
                className="glass p-2 rounded-xl hover:bg-white/10 transition-colors"
              >
                <Flag
                  className={`w-4 h-4 md:w-5 md:h-5 ${isBlocked ? 'text-red-500' : 'text-foreground-muted'
                    }`}
                />
              </button>
            )} */}
          </div>

          <div className="flex items-start gap-4 md:gap-6 text-sm">
            <div>
              <span className="text-xs md:text-sm text-foreground-muted">{t('followers')}</span>
              <p className="text-lg md:text-xl font-semibold text-white mt-0.5 md:mt-1.5">
                {typeof followersCount === 'number'
                  ? followersCount >= 1000
                    ? `${(followersCount / 1000).toFixed(1)}k`
                    : followersCount
                  : host?.followers ?? host?.followerCount ?? 0}
              </p>
            </div>

            <div className="flex-1 min-w-0">
              <span className="text-xs md:text-sm text-foreground-muted">{t('languages')}</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {languages.length ? (
                  languages.map((lang) => (
                    <span
                      key={lang}
                      className="glass-2 px-2 md:px-3 py-0.5 md:py-1 rounded-xl text-xs md:text-sm text-white"
                    >
                      {lang}
                    </span>
                  ))
                ) : (
                  <span className="glass px-2 md:px-3 py-0.5 md:py-1 rounded-lg text-xs md:text-sm text-foreground-secondary">
                    —
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
