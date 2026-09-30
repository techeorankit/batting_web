import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/translate';

export default function IdentityDocumentSelect({
  value,
  onChange,
  options,
  className,
  disabled,
  placeholder = 'Select document type',
  hasError,
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  const items = useMemo(() => {
    if (!Array.isArray(options)) return [];
    return options.filter((o) => o?.value && o?.label);
  }, [options]);

  const selected = useMemo(() => {
    if (!value) return null;
    return items.find((o) => String(o.value) === String(value)) || null;
  }, [items, value]);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          className,
          'flex items-center justify-between text-left disabled:opacity-60',
          hasError && 'border-destructive/90 ring-1 ring-destructive/35',
        )}
      >
        <span className={value ? 'text-foreground' : 'text-muted-foreground'}>
          {selected?.label || placeholder}
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 rotate-90 text-muted-foreground" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[60]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute z-[70] mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-border/60 bg-[#1A0033] p-2 shadow-[0_12px_48px_rgba(0,0,0,0.8)] space-y-2">
            {items.length ? (
              items.map((o) => {
                const isSelected = String(value) === String(o.value);
                return (
                  <button
                    key={String(o.value)}
                    type="button"
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/10',
                      isSelected ? 'bg-white/10 text-white' : 'text-white/90',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                        isSelected
                          ? 'border-[#b026ff] bg-[#b026ff]'
                          : 'border-white/40 bg-transparent',
                      )}
                    >
                      {isSelected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                    </span>
                    <span className="truncate">{o.label}</span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-3 text-sm text-white/60">{t('no_document_types_available')}</div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
