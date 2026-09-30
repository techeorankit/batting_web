'use client';

import { useMemo, useState } from 'react';
import { Check, Flag, Search } from 'lucide-react';
import { buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';

/**
 * Global UI language picker for the app navbar: search, scroll pagination, selection.
 */
export default function NavbarLanguageMenu({
  onClose,
  languages,
  selectedLanguageCode,
  loadingLanguages,
  loadingLanguagesMore,
  onScroll,
  onSelectLanguage,
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [flagErrors, setFlagErrors] = useState({});

  const filtered = useMemo(() => {
    const list = Array.isArray(languages) ? languages : [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((lang) => {
      const label = String(lang.localLanguageTitle || lang.languageTitle || '').toLowerCase();
      const code = String(lang.languageCode || '').toLowerCase();
      return label.includes(q) || code.includes(q);
    });
  }, [languages, query]);

  const handleBackdropClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelectLanguage = (code) => {
    setQuery('');
    onSelectLanguage(code);
  };

  return (
    <>
      <div className="fixed inset-0 top-[60px] z-40" onClick={handleBackdropClose} aria-hidden />
      <div
        className="absolute right-0 mt-2 flex max-h-96 w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-card-border glass z-50 shadow-[0_12px_48px_rgba(0,0,0,0.8)]"
        style={{ background: '#1A0033' }}
      >
        <div className="shrink-0 border-b border-white/10 p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search') || 'Search'}
              className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/40 focus:border-[#B026FF] focus:outline-none focus:ring-1 focus:ring-[#B026FF]/40"
              aria-label={t('search') || 'Search'}
            />
          </div>
        </div>

        <div className="max-h-72 min-h-0 flex-1 overflow-y-auto" onScroll={onScroll}>
          {filtered.map((lang) => {
            const code = String(lang.languageCode || '').trim();
            if (!code) return null;
            const selected = selectedLanguageCode === lang.languageCode;
            const label = lang.localLanguageTitle || lang.languageTitle || lang.languageCode;
            return (
              <button
                key={code}
                type="button"
                onClick={() => handleSelectLanguage(code)}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                  selected ? 'bg-[#B026FF]/15 text-white' : 'text-white/90 hover:bg-white/10'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                    selected
                      ? 'border-[#B026FF] bg-[#B026FF] text-white'
                      : 'border-white/25 bg-transparent'
                  }`}
                  aria-hidden
                >
                  {selected ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{label}</span>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-black/30 ring-1 ring-white/10">
                  {!flagErrors[lang.languageCode] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={buildImageUrl(lang.languageIcon)}
                      alt=""
                      className="h-full w-full object-cover"
                      onError={() =>
                        setFlagErrors((prev) => ({ ...prev, [lang.languageCode]: true }))
                      }
                    />
                  ) : (
                    <Flag className="h-3.5 w-3.5 text-white/70" />
                  )}
                </span>
              </button>
            );
          })}

          {(loadingLanguages || loadingLanguagesMore) && (
            <div className="px-4 py-2.5 text-[13px] text-foreground-muted">{t('loading')}</div>
          )}

          {!loadingLanguages && filtered.length === 0 && (
            <div className="px-4 py-2.5 text-[13px] text-foreground-muted">
              {Array.isArray(languages) && languages.length === 0 ? t('no_languages') : 'No matches'}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
