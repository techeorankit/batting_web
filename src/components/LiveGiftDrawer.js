'use client';

import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';
import {
  fetchGiftCategories,
  fetchGiftsByCategory,
  setActiveCategory,
} from '@/store/slices/giftSlice';
import { useT } from '@/lib/translate';
import SvgaPlayer from '@/components/SvgaPlayer';
import { isSvgaAnimationGift, resolveGiftListImageUrl } from '@/lib/liveGiftDisplay';
import {
  beginDrawerSvgaPreviewSession,
  endDrawerSvgaPreviewSession,
  stopDrawerPreviewAudio,
} from '@/lib/svgaGiftAudio';
import Image from 'next/image';

/**
 * Drawer that shows:
 * - Gift categories across the top
 * - Gifts for the selected category in a grid
 *
 * Props:
 * - open: boolean
 * - onClose: () => void
 * - onSendGift: ({ gift, giftCount }) => void
 */
export default function LiveGiftDrawer({ open, onClose, onSendGift }) {
  const dispatch = useDispatch();
  const t = useT();

  const {
    categories,
    categoriesLoading,
    categoriesError,
    activeCategoryId,
    giftsByCategory,
    giftsLoadingByCategory,
    giftsErrorByCategory,
  } = useSelector((s) => s.gifts);

  const selectedGifts = activeCategoryId ? giftsByCategory[activeCategoryId] || [] : [];
  const loadingGifts = activeCategoryId ? !!giftsLoadingByCategory[activeCategoryId] : false;
  const giftsError = activeCategoryId ? giftsErrorByCategory[activeCategoryId] : null;

  const [selectedGift, setSelectedGift] = useState(null);
  const [giftCountMode, setGiftCountMode] = useState('preset'); // 'preset' | 'custom'
  const [giftCount, setGiftCount] = useState(1);

  const presetCounts = useMemo(() => [1, 5, 10], []);

  // Load categories when drawer opens.
  useEffect(() => {
    if (!open) return;
    if (!categories || categories.length === 0) {
      dispatch(fetchGiftCategories());
    }
  }, [open, categories?.length, dispatch]);

  // Reset selection when opening/closing so default is always 1 and nothing selected.
  useEffect(() => {
    if (!open) return;
    setSelectedGift(null);
    setGiftCountMode('preset');
    setGiftCount(1);
  }, [open]);

  // Keep drawer SVGA previews silent on stream/live pages that retain gift audio.
  useEffect(() => {
    if (!open) return undefined;
    beginDrawerSvgaPreviewSession();
    return () => {
      endDrawerSvgaPreviewSession();
    };
  }, [open]);

  // When active category changes and drawer is open, ensure gifts for that category are loaded.
  useEffect(() => {
    if (!open || !activeCategoryId) return;
    const alreadyLoaded = Array.isArray(giftsByCategory[activeCategoryId]);
    const loading = giftsLoadingByCategory[activeCategoryId];
    if (!alreadyLoaded && !loading) {
      dispatch(fetchGiftsByCategory(activeCategoryId));
    }
  }, [open, activeCategoryId, giftsByCategory, giftsLoadingByCategory, dispatch]);

  const handleSelectCategory = (id) => {
    dispatch(setActiveCategory(id));
  };

  const canSend = !!selectedGift && Number(giftCount) > 0;

  const handleSend = () => {
    if (!canSend) return;
    onSendGift?.({ gift: selectedGift, giftCount: Number(giftCount) });
  };

  const handleDrawerOpenChange = (isOpen) => {
    if (!isOpen) {
      stopDrawerPreviewAudio();
      onClose();
    }
  };

  return (
    <Drawer open={open} onOpenChange={handleDrawerOpenChange} direction="right">
      <DrawerContent
        direction="right"
        className="border border-card-border bg-[#0b0614] text-white shadow-[0_0_60px_rgba(176,38,255,0.12)]"
      >
        <DrawerHeader className="border-b border-white/10 bg-linear-to-r from-[#1A0033]/90 to-[#0b0614] px-4 pb-4 pt-5 text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DrawerTitle className="text-lg font-semibold tracking-tight text-white">
                {t('select_a_gift')}
              </DrawerTitle>
              <DrawerDescription className="mt-1.5 text-sm text-white/65">
                {t('choose_a_gift_to_send')}
              </DrawerDescription>
            </div>
            <button
              type="button"
              className="shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white cursor-pointer"
              onClick={onClose}
            >
              {t('close')}
            </button>
          </div>
        </DrawerHeader>

        <div className="h-full overflow-y-auto px-4 pb-4 pt-4">
          <div className="flex gap-2 overflow-x-auto pb-4 mb-1 scrollbar-hide">
            {categoriesLoading && (!categories || categories.length === 0) && (
              <span className="text-xs text-white/55">{t('loading_categories')}</span>
            )}
            {categoriesError && (
              <span className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {categoriesError}
              </span>
            )}
            {categories?.map((cat) => {
              const isActive = cat._id === activeCategoryId;
              return (
                <button
                  key={cat._id}
                  type="button"
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${isActive
                    ? 'gradient-purple text-white shadow-md shadow-purple-500/25'
                    : 'border border-white/15 bg-white/5 text-white/80 hover:border-white/25 hover:bg-white/10'
                    }`}
                  onClick={() => handleSelectCategory(cat._id)}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {giftsError && (
            <p className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs text-rose-100">
              {giftsError}
            </p>
          )}

          <div className="min-h-[160px]">
            {loadingGifts && selectedGifts.length === 0 && (
              <p className="py-10 text-center text-sm text-white/55">{t('loading_gifts')}</p>
            )}
            {!loadingGifts && selectedGifts.length === 0 && (
              <p className="py-10 text-center text-sm text-white/55">
                {activeCategoryId ? t('no_gifts_found_for_this_category') : t('select_a_category_to_see_gifts')}
              </p>
            )}
            {selectedGifts.length > 0 && (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-3.5">
                {selectedGifts.map((gift) => {
                  const isSvga = isSvgaAnimationGift(gift);
                  const imageUrl = resolveGiftListImageUrl(gift);
                  const isSel = selectedGift?._id === gift._id;

                  return (
                    <button
                      key={gift._id}
                      type="button"
                      className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-2 transition-all ${isSel
                        ? 'border-[#B026FF] bg-white/10 shadow-[0_0_0_1px_rgba(176,38,255,0.45)] ring-2 ring-[#B026FF]/50'
                        : 'border-transparent bg-white/[0.06] hover:border-white/15 hover:bg-white/10'
                        }`}
                      onClick={() => setSelectedGift(gift)}
                    >
                      <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl   sm:h-[4.5rem] sm:w-[4.5rem]">
                        {isSvga && imageUrl ? (
                          <SvgaPlayer
                            url={imageUrl}
                            width={72}
                            height={72}
                            managedSilentPreview
                            onError={() => {}}
                          />
                        ) : imageUrl ? (
                          <img src={imageUrl} alt="" className="h-full w-full object-contain p-0.5" />
                        ) : (
                          <span className="text-[10px] text-white/40">—</span>
                        )}
                      </div>
                      <div className="bg-white/10 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-amber-300/95 tabular-nums flex items-center gap-1">
                        <Image src="/images/giftcoin.png" alt="Gift Coin" width={10} height={10} />
                        <span>{gift.coin || 0}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-card-border bg-[#08050f]/95 px-4 py-4 backdrop-blur-md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {presetCounts.map((c) => {
                const isActive = giftCountMode === 'preset' && giftCount === c;
                return (
                  <button
                    key={c}
                    type="button"
                    className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${isActive
                      ? 'gradient-purple text-white shadow-md shadow-purple-500/20'
                      : 'border border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                      }`}
                    onClick={() => {
                      setGiftCountMode('preset');
                      setGiftCount(c);
                    }}
                  >
                    {c}
                  </button>
                );
              })}

              <button
                type="button"
                className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${giftCountMode === 'custom'
                  ? 'gradient-purple text-white shadow-md shadow-purple-500/20'
                  : 'border border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                onClick={() => {
                  setGiftCountMode('custom');
                  if (!giftCount || giftCount < 1) setGiftCount(1);
                }}
              >
                {t('custom')}
              </button>

              {giftCountMode === 'custom' && (
                <input
                  type="number"
                  min={1}
                  value={giftCount}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isNaN(n)) return;
                    setGiftCount(n);
                  }}
                  className="w-24 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#B026FF]/45"
                  aria-label={t('custom_gift_count')}
                />
              )}
            </div>

            <button
              type="button"
              disabled={!canSend}
              onClick={handleSend}
              className={`shrink-0 rounded-2xl px-6 py-2.5 text-sm font-semibold transition-all  ${canSend
                ? 'gradient-purple text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/45 cursor-pointer'
                : 'cursor-not-allowed bg-white/10 text-white/40'
                }`}
            >
              {t('send')}
            </button>
          </div>
          {!selectedGift && (
            <p className="mt-3 text-center text-[11px] text-white/45 sm:text-left">{t('select_a_gift_to_enable')}</p>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}


