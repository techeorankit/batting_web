import { useMemo, useState } from 'react';
import { ArrowRight, Check, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/translate';

export default function LanguageMultiSelect({
  value,
  onToggle,
  options,
  className,
  hasError,
  placeholder = 'Select Language',
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    const q = query.trim().toLowerCase();
    const normalized = list
      .map((o) => ({
        value: o?.value != null ? String(o.value) : '',
        label: o?.label != null ? String(o.label) : '',
      }))
      .filter((o) => o.value && o.label);
    if (!q) return normalized;
    return normalized.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [options, query]);

  const selected = Array.isArray(value) ? value : [];

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          className,
          'flex items-center justify-between text-left',
          hasError && 'border-destructive/90 ring-1 ring-destructive/35',
        )}
      >
        <span className={selected.length ? '' : 'text-muted-foreground'}>
          {selected.length ? `${selected.length} selected` : placeholder}
        </span>
        <ArrowRight className="h-4 w-4 rotate-90 text-muted-foreground" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[60]"
            onClick={close}
            aria-hidden
          />
          <div className="absolute z-[70] mt-2 w-full max-h-80 overflow-hidden rounded-xl border border-border/60 bg-[#1A0033] shadow-[0_12px_48px_rgba(0,0,0,0.8)]">
            <div className="p-2 border-b border-white/10">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('search') || 'Search'}
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-9 text-sm text-white placeholder:text-white/40 focus:border-[#B026FF] focus:outline-none focus:ring-1 focus:ring-[#B026FF]/40"
                />
                {query.trim() ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
                    aria-label="Clear"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="max-h-64 overflow-auto p-2 space-y-1">
              {items.map((o) => {
                const checked = selected.includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => onToggle(o.value)}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/10 transition text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors',
                        checked ? 'border-[#B026FF] bg-[#B026FF] text-white' : 'border-white/25 bg-transparent',
                      )}
                      aria-hidden
                    >
                      {checked ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                    </span>
                    <span className="text-sm text-white truncate">{o.label}</span>
                  </button>
                );
              })}

              {!items.length ? (
                <div className="px-3 py-3 text-sm text-white/60">No matches</div>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

