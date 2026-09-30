import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useT } from '@/lib/translate';

function flagUrl(iso2) {
  if (!iso2) return '';
  const code = String(iso2).toLowerCase();
  return `https://flagcdn.com/w20/${code}.png`;
}

export default function CountrySelect({
  value,
  onChange,
  countries,
  className,
  disabled,
  placeholder = 'Select country',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const t = useT()

  const items = useMemo(() => {
    const list = Array.isArray(countries) ? countries : [];
    return list
      .map((c) => ({
        name: c?.name || '',
        iso2: c?.iso2 || '',
      }))
      .filter((c) => c.name);
  }, [countries]);

  const selected = useMemo(() => {
    if (!value) return null;
    return items.find((c) => c.name === value) || null;
  }, [items, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => c.name.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`${className} flex items-center justify-between text-left disabled:opacity-60 cursor-pointer!`}
      >
        <span className="flex items-center gap-2">
          {selected?.iso2 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={flagUrl(selected.iso2)}
              alt=""
              className="h-4 w-6 rounded-sm object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : null}
          <span className={value ? '' : 'text-foreground'}>
            {value || placeholder}
          </span>
        </span>
        <ArrowRight className="h-4 w-4 rotate-90 text-muted-foreground" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[60]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute z-[70] mt-2 w-full overflow-hidden rounded-xl border border-border/60 bg-[#1A0033] shadow-[0_12px_48px_rgba(0,0,0,0.8)]">
            <div className="p-2 border-b border-white/10">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('search_country')}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-primary/60 focus:outline-none"
              />
            </div>
            <div className="max-h-48 overflow-auto p-1">
              {filtered.length ? (
                filtered.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      onChange(c.name);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full cursor-pointer flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/10 ${
                      value === c.name ? 'bg-white/10 text-white' : 'text-white/90'
                    }`}
                  >
                    {c.iso2 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={flagUrl(c.iso2)}
                        alt=""
                        className="h-4 w-6 rounded-sm object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="h-4 w-6" />
                    )}
                    <span className="truncate">{c.name}</span>
                  </button>
                ))
              ) : (
                <div className="px-3 py-3 text-sm text-white/60">{t('no_results')}</div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

