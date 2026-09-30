'use client';

import { ShieldCheck, FileText } from 'lucide-react';
import { useT } from '@/lib/translate';
import DOMPurify from 'dompurify';
const ICONS = {
  shield: ShieldCheck,
  file: FileText,
};

export function PolicyPageContent({ title, subtitle, html, icon }) {
  const t = useT();
  const Icon = ICONS[icon] || FileText;
  const sanitizedHtml = DOMPurify.sanitize(html || '');

  return (
    <div className="policy-page-scope max-w-[1240px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <div
            className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-[var(--policy-shadow-glow)]"
            style={{ background: 'var(--policy-gradient-primary)' }}
          >
            <Icon className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl text-white">{title}</h1>
          <p className="mt-2 text-sm text-foreground-muted">{subtitle}</p>
        </div>

        <article
          className="policy-prose rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-sm sm:p-10"
          dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
        />
      </div>
    </div>  
  );
}
