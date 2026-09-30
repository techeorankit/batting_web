import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/translate';

async function downscaleImageFile(file) {
  try {
    if (!file || !file.type || !file.type.startsWith('image/')) return file;
    const maxDim = 1400;
    const quality = 0.82;

    const bitmap = await createImageBitmap(file);
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    if (!srcW || !srcH) return file;

    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    if (scale >= 1) return file;

    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, dstW, dstH);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    );
    if (!blob) return file;

    return new File([blob], `${file.name.replace(/\.[^/.]+$/, '') || 'image'}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

export function ImageUploader({ value, onChange, label, className = '', aspect = 'square', hasError }) {
  const t = useT();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  return (
    <div
      className={cn(
        'group relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed bg-card/40 transition-all hover:border-primary/60 text-foreground-secondary',
        aspect === 'tall' ? 'aspect-[3/4]' : 'aspect-square',
        hasError
          ? 'border-destructive/90 ring-1 ring-destructive/30'
          : 'border-border/70 hover:border-[#B026FF]',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0] ?? null;
          const next = file ? await downscaleImageFile(file) : null;
          onChange(next);
          e.target.value = '';
        }}
      />
      {preview ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={t('preview')} className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-destructive"
            aria-label="Remove image"
          >
            <X className="h-4 w-4 text-foreground-secondary" />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="cursor-pointer flex h-full w-full flex-col items-center justify-center gap-2 text-foreground-secondary transition hover:text-primary"
        >
          <Plus className="h-8 w-8 text-foreground-secondary" />
          {label ? <span className="text-xs font-medium">{label}</span> : null}
        </button>
      )}
      {/* {label && !preview ? (
        <span className="absolute left-3 top-3 rounded-md bg-background/70 px-2 py-1 text-xs font-medium text-foreground-secondary backdrop-blur-sm">
          {label}
        </span>
      ) : null} */}
    </div>
  );
}

