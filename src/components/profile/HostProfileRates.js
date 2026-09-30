'use client';
 
 import { MessageCircle, Video, Phone, Info } from 'lucide-react';
 import { useT } from '@/lib/translate';
 
export default function HostProfileRates({
  host,
  isEditing = false,
  values = null,
  onChange = null,
  variant = 'default',
}) {
  const t = useT();
  const read = (k) => (values ? values[k] : undefined);
  const isSidebar = variant === 'sidebar';

  return (
    <div
      className={
        isSidebar
          ? 'glass rounded-2xl p-3 border border-card-border w-full min-w-0'
          : 'glass rounded-2xl p-4 md:p-6 border border-card-border'
      }
    >
      <div className={`flex items-center gap-2 ${isSidebar ? 'mb-2.5' : 'mb-2 md:mb-3'}`}>
        <Info className={`text-white font-bold shrink-0 ${isSidebar ? 'w-4 h-4' : 'w-4 h-4'}`} />
        <h2 className={`font-semibold text-white ${isSidebar ? 'text-base' : 'text-base md:text-lg'}`}>
          {t('rates')}
        </h2>
      </div>
      <div
        className={
          isSidebar
            ? 'grid grid-cols-3 gap-1.5 min-w-0'
            : 'grid sm:grid-cols-3 gap-3 md:gap-4'
        }
      >
        <div
          className={`glass border border-card-border min-w-0 overflow-hidden ${
            isSidebar
              ? 'rounded-xl p-2 flex flex-col items-center text-center'
              : 'rounded-2xl p-3 md:p-4'
          }`}
        >
          <MessageCircle
            className={`text-purple-primary-from shrink-0 ${isSidebar ? 'w-4 h-4 mb-1' : 'w-5 h-5 md:w-6 md:h-6 mb-1 md:mb-2'}`}
          />
          <p
            className={`text-foreground-muted w-full leading-tight ${isSidebar ? 'text-[11px] mb-0.5 line-clamp-2' : 'text-xs md:text-sm mb-0.5 md:mb-1'}`}
          >
            {t('message')}
          </p>
          {isSidebar ? (
            <>
              <p className="font-semibold text-accent-gold leading-tight tabular-nums text-sm">
                {(isEditing ? read('chatRate') : host?.chatRate) ?? '—'}
              </p>
              <span className="text-foreground-muted leading-none text-[10px] mt-0.5">
                {t('coins')}/{t('message')}
              </span>
            </>
          ) : (
            <p className="text-base md:text-xl font-semibold text-accent-gold">
              {(isEditing ? read('chatRate') : host?.chatRate) ?? '—'}{' '}
              <span className="text-[10px] md:text-sm text-foreground-muted">
                {t('coins')}/{t('message')}
              </span>
            </p>
          )}
        </div>

        <div
          className={`glass border border-card-border min-w-0 overflow-hidden ${
            isSidebar
              ? 'rounded-xl p-2 flex flex-col items-center text-center'
              : 'rounded-2xl p-3 md:p-4'
          }`}
        >
          <Video
            className={`text-purple-primary-from shrink-0 ${isSidebar ? 'w-4 h-4 mb-1' : 'w-5 h-5 md:w-6 md:h-6 mb-1 md:mb-2'}`}
          />
          <p
            className={`text-foreground-muted w-full leading-tight ${isSidebar ? 'text-[11px] mb-0.5 line-clamp-2' : 'text-xs md:text-sm mb-0.5 md:mb-1'}`}
          >
            {t('video_call')}
          </p>
          {isSidebar ? (
            <>
              <p className="font-semibold text-accent-gold leading-tight tabular-nums text-sm">
                {(isEditing ? read('privateCallRate') : host?.privateCallRate) ?? '—'}
              </p>
              <span className="text-foreground-muted leading-none text-[10px] mt-0.5">
                {t('coins')}/{t('minute')}
              </span>
            </>
          ) : (
            <p className="text-base md:text-xl font-semibold text-accent-gold">
              {(isEditing ? read('privateCallRate') : host?.privateCallRate) ?? '—'}{' '}
              <span className="text-[10px] md:text-sm text-foreground-muted">
                {t('coins')}/{t('minute')}
              </span>
            </p>
          )}
        </div>

        <div
          className={`glass border border-card-border min-w-0 overflow-hidden ${
            isSidebar
              ? 'rounded-xl p-2 flex flex-col items-center text-center'
              : 'rounded-2xl p-3 md:p-4'
          }`}
        >
          <Phone
            className={`text-purple-primary-from shrink-0 ${isSidebar ? 'w-4 h-4 mb-1' : 'w-5 h-5 md:w-6 md:h-6 mb-1 md:mb-2'}`}
          />
          <p
            className={`text-foreground-muted w-full leading-tight ${isSidebar ? 'text-[11px] mb-0.5 line-clamp-2' : 'text-xs md:text-sm mb-0.5 md:mb-1'}`}
          >
            {t('audio_call')}
          </p>
          {isSidebar ? (
            <>
              <p className="font-semibold text-accent-gold leading-tight tabular-nums text-sm">
                {(isEditing ? read('audioCallRate') : host?.audioCallRate) ?? '—'}
              </p>
              <span className="text-foreground-muted leading-none text-[10px] mt-0.5">
                {t('coins')}/{t('minute')}
              </span>
            </>
          ) : (
            <p className="text-base md:text-xl font-semibold text-accent-gold">
              {(isEditing ? read('audioCallRate') : host?.audioCallRate) ?? '—'}{' '}
              <span className="text-[10px] md:text-sm text-foreground-muted">
                {t('coins')}/{t('minute')}
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
