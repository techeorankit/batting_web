'use client';

import { useT } from '@/lib/translate';
import { Info } from 'lucide-react';

export default function HostProfileAbout({ about, impressions = [] }) {
  const list = Array.isArray(impressions)
    ? impressions.map((x) => String(x || '').trim()).filter(Boolean)
    : [];

  const t = useT();

  return (
    <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 text-white font-bold mb-2 md:mb-3" />
        <h2 className="font-semibold text-base md:text-lg mb-2 md:mb-3 text-white">{t('about')}</h2>
      </div>
      <p className="text-sm md:text-base text-foreground-secondary leading-relaxed">
        {about || t('no_description_yet')}
      </p>

      {list.length ? (
        <div className="mt-4 md:mt-5 pt-4 md:pt-5 border-t border-white/10">
          <h3 className="font-semibold text-sm md:text-base mb-2 md:mb-3 text-white">
            {t('personality_impressions')}
          </h3>
          <p className="text-sm md:text-base text-foreground-secondary leading-relaxed">
            {list.join(', ')}
          </p>
        </div>
      ) : null}
    </div>
  );
}

