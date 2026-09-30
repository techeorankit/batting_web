'use client';

import { ChevronLeft, ChevronRight, Image, PlayCircle, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';

function DefaultImageWithFallback({ src, alt, className, ...rest }) {
  const [error, setError] = useState(false);
  const effectiveSrc = error ? '/images/noData.png' : src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      onError={() => setError(true)}
      {...rest}
    />
  );
}

export default function HostProfileGallery({
  host,
  name,
  gallery: galleryProp,
  ImageComponent = DefaultImageWithFallback,
}) {
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [portalTarget, setPortalTarget] = useState(null);
  const t = useT();
  const gallery = useMemo(() => {
    if (Array.isArray(galleryProp)) return galleryProp;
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
  }, [galleryProp, host]);
  const canNavigate = gallery.length > 1 && selectedMedia !== null;
  const isAtStart = selectedMedia === 0;
  const isAtEnd = selectedMedia === gallery.length - 1;
  const activeItem =
    selectedMedia !== null && selectedMedia >= 0 && selectedMedia < gallery.length
      ? gallery[selectedMedia]
      : null;
  const goPrev = () => {
    setSelectedMedia((prev) => {
      if (prev == null) return prev;
      return Math.max(0, prev - 1);
    });
  };
  const goNext = () => {
    setSelectedMedia((prev) => {
      if (prev == null) return prev;
      return Math.min(gallery.length - 1, prev + 1);
    });
  };
  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  const modalContent = activeItem ? (
    <div
      className="fixed inset-0 bg-black/90 backdrop-blur-sm z-10000 flex items-center justify-center p-4"
      onClick={() => setSelectedMedia(null)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setSelectedMedia(null);
        if (e.key === 'ArrowLeft' && !isAtStart) goPrev();
        if (e.key === 'ArrowRight' && !isAtEnd) goNext();
      }}
      role="presentation"
      tabIndex={0}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setSelectedMedia(null);
        }}
        className="fixed top-4 right-4 z-10010 text-white hover:text-foreground-secondary transition-colors cursor-pointer"
        aria-label="Close"
      >
        <X className="w-6 h-6" />
      </button>
      <div
        className="relative max-w-4xl w-full rounded-2xl bg-black/35 p-1.5 md:p-2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {canNavigate && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              disabled={isAtStart}
              aria-label="Previous media"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10010 h-10 w-10 rounded-full bg-black/55 text-white hover:bg-black/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              disabled={isAtEnd}
              aria-label="Next media"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10010 h-10 w-10 rounded-full bg-black/55 text-white hover:bg-black/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
        {activeItem.type === 'image' ? (
          <ImageComponent
            key={`image-${activeItem.id}`}
            src={activeItem.url}
            alt={`${name} gallery`}
            className="w-full max-h-[calc(100vh-6rem)] object-contain rounded-2xl transition-all duration-300 ease-out"
          />
        ) : (
          <video
            key={`video-${activeItem.id}`}
            src={activeItem.url}
            controls
            autoPlay
            className="w-full max-h-[calc(100vh-6rem)] rounded-2xl transition-all duration-300 ease-out"
          />
        )}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white/85">
          {selectedMedia + 1} / {gallery.length}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
      <div className="flex items-center gap-2">
        <Image className="w-4 h-4 text-white font-bold mb-3 md:mb-4" />
        <h2 className="font-semibold text-base md:text-lg mb-3 md:mb-4 text-white">{t('gallery')}</h2>
      </div>
      {gallery.length > 0 ? (
        <>
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 md:gap-2.5">
            {gallery.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedMedia(index)}
                className="relative aspect-square rounded-lg md:rounded-xl overflow-hidden hover:scale-[1.02] transition-transform group cursor-pointer"
              >
                {item.type === 'image' ? (
                  <ImageComponent
                    src={item.thumbnail}
                    alt={`${name} gallery ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <video
                    src={item.url}
                    className="w-full h-full object-cover"
                  />
                )}
                {item.type === 'video' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 group-hover:bg-black/30 transition-colors">
                    <PlayCircle className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>

          {portalTarget && modalContent ? createPortal(modalContent, portalTarget) : null}
        </>
      ) : (
        <p className="text-sm text-foreground-muted">{t('no_photos_or_videos_yet')}</p>
      )}
    </div>
  );
}
