'use client';

import { useSelector } from 'react-redux';
import { buildImageUrl, DEFAULT_IMAGE_URL } from '@/lib/api';
import ImageWithFallback from '../ImageWithFallback';
import { openHostRedirect } from '@/lib/hostRedirect';
import { useRouter } from 'next/navigation';
import StatusBadge from '../StatusBadge';

export default function HostCardBase({ host, topRight, footer }) {
  const router = useRouter();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);

  const rawImage = host.profileImage || host.image || host.avatar || host.thumbnail;
  const imageUrl = buildImageUrl(rawImage);
  const hostId = host._id || host.id || host.hostId;
  const name = host.name || host.username || host.hostName || 'Unknown';

  const handleCardClick = () => {
    openHostRedirect(host, { isAuthenticated, event: null, router });
  };

  const handleError = (e) => {
    const img = e.currentTarget;
    if (img.src.includes(DEFAULT_IMAGE_URL)) return;
    img.onerror = null;
    img.src = DEFAULT_IMAGE_URL;
  };

  return (
    <div className="group relative rounded-2xl overflow-hidden hover:scale-[1.02] transition-transform duration-300">
      <div className="relative aspect-3/4 overflow-hidden w-full">
        <div
          onClick={handleCardClick}
          className="absolute inset-0 cursor-pointer"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleCardClick();
            }
          }}
        >
          <ImageWithFallback
            src={imageUrl}
            alt={name}
            fill
            className="object-cover transition-transform duration-300"
            sizes="(max-width: 768px) 50vw, 16vw"
            onError={handleError}
          />

          <StatusBadge status={host.status} />
          {topRight}

          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 z-10">{footer}</div>
      </div>
    </div>
  );
}
