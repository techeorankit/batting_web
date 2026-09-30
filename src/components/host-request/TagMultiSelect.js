import { useMemo, useState } from 'react';
import { useT } from '@/lib/translate';

export default function TagMultiSelect({
  label,
  options,
  values,
  onChange,
  placeholder = 'Select...',
  error,
  disabled,
}) {
  const t = useT();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => (o?.label || '').toLowerCase().includes(q));
  }, [query, options]);

  const toggle = (value) => {
    const next = values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value];
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <label className="text-sm text-white/75 font-medium">{label}</label>

      <div className="bg-white/5 backdrop-blur-[20px] rounded-2xl border border-white/10 p-4">
        <div className="flex flex-wrap gap-2 mb-3">
          {values.length ? (
            values.map((v) => {
              const opt = options.find((o) => o.value === v);
              const txt = opt?.label || v;
              return (
                <button
                  key={v}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(v)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-sm text-white hover:bg-white/15 transition-colors disabled:opacity-50"
                  title="Remove"
                >
                  <span className="truncate max-w-[200px]">{txt}</span>
                  <span className="text-white/60">×</span>
                </button>
              );
            })
          ) : (
            <span className="text-sm text-white/50">{placeholder}</span>
          )}
        </div>

        <input
          type="text"
          value={query}
          disabled={disabled}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search_placeholder')}
          className="w-full px-3 py-2 bg-white/5 rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-sm placeholder:text-white/40 text-white disabled:opacity-50"
        />

        <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-white/10">
          {filtered.length ? (
            filtered.map((o) => {
              const active = values.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(o.value)}
                  className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-[#B026FF]/20 text-white' : 'text-white/80 hover:bg-white/5'
                  } disabled:opacity-50`}
                >
                  {o.label}
                </button>
              );
            })
          ) : (
            <div className="px-3 py-3 text-sm text-white/60">{t('no_results')}</div>
          )}
        </div>
      </div>

      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}

