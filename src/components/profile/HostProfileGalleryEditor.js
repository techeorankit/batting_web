import { buildImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';

export default function HostProfileGalleryEditor({
  isEditing,
  existingPhotos,
  setExistingPhotos,
  newPhotoFiles,
  setNewPhotoFiles,
  photoPreviews,
  existingVideos,
  setExistingVideos,
  videoFiles,
  setVideoFiles,
  videoPreviews,
  canRemoveAnyVideo,
  setVideosTouched,
}) {
  if (!isEditing) return null;

  const t = useT();

  return (
    <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
      <h2 className="font-semibold text-base md:text-lg mb-3 md:mb-4 text-white">{t('update_gallery')}</h2>

      <div>
        <h3 className="text-white font-semibold mb-2">{t('photos')}</h3>
        <div className="flex items-center gap-3 flex-wrap">
          <label className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors text-sm text-white cursor-pointer">
            {t('add_photos')}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.currentTarget.files || []);
                if (files.length) {
                  setNewPhotoFiles((prev) => [...(prev || []), ...files]);
                }
                e.currentTarget.value = '';
              }}
            />
          </label>
          {newPhotoFiles.length ? (
            <button
              type="button"
              onClick={() => setNewPhotoFiles([])}
              className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 transition-colors text-sm text-red-200 cursor-pointer"
            >
              {t('clear_new')}
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {(existingPhotos || []).map((p) => {
            const removed = p?.isRemoved === true;
            return (
              <div
                key={`photo-${p?.originalIndex}`}
                className="rounded-2xl border border-white/10 bg-black/10 overflow-hidden"
              >
                <div className={`relative aspect-square ${removed ? 'opacity-50' : ''}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={buildImageUrl(p?.rawValue)} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <p className="text-xs text-white/70 truncate">{t('photo')} {Number(p?.originalIndex ?? 0) + 1}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = p?.originalIndex;
                      if (idx == null) return;
                      setExistingPhotos((prev) =>
                        (prev || []).map((x) =>
                          x?.originalIndex === idx ? { ...x, isRemoved: x?.isRemoved !== true } : x,
                        ),
                      );
                    }}
                    className={`text-xs ${
                      removed
                        ? 'text-white/70 hover:text-white cursor-pointer'
                        : 'text-red-300 hover:text-red-200 cursor-pointer'
                    }`}
                  >
                    {removed ? t('undo') : t('remove')}
                  </button>
                </div>
              </div>
            );
          })}

          {(newPhotoFiles || []).map((pf, i) => (
            <div
              key={`${pf?.name || 'photo'}-${i}`}
              className="rounded-2xl border border-white/10 bg-black/10 overflow-hidden"
            >
              <div className="relative aspect-square">
                {photoPreviews?.urls?.[i] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoPreviews.urls[i]} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="h-full flex items-center justify-center text-white/50 text-sm">
                    {t('preview_unavailable')}
                  </div>
                )}
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <p className="text-xs text-white/70 truncate">{pf?.name}</p>
                <button
                  type="button"
                  onClick={() => {
                    const next = [...(newPhotoFiles || [])];
                    next.splice(i, 1);
                    setNewPhotoFiles(next);
                  }}
                  className="text-xs text-red-300 hover:text-red-200 cursor-pointer"
                >
                  {t('remove')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <h3 className="text-white font-semibold mb-2">{t('videos')}</h3>
        <div className="flex items-center gap-3 flex-wrap">
          <label className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-colors text-sm text-white cursor-pointer">
            {t('add_videos')}
            <input
              type="file"
              accept="video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.currentTarget.files || []);
                if (files.length) {
                  setVideoFiles((prev) => [...(prev || []), ...files]);
                  setVideosTouched(true);
                }
                e.currentTarget.value = '';
              }}
            />
          </label>
          {videoFiles.length ? (
            <button
              type="button"
              onClick={() => {
                setVideoFiles([]);
                setVideosTouched(true);
              }}
              className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 transition-colors text-sm text-red-200 cursor-pointer"
            >
              {t('clear_new')}
            </button>
          ) : null}
        </div>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(existingVideos || []).map((v) => {
            const removed = v?.isRemoved === true;
            return (
              <div
                key={`video-${v?.originalIndex}`}
                className="rounded-2xl border border-white/10 bg-black/10 overflow-hidden"
              >
                <video
                  src={buildImageUrl(v?.rawValue)}
                  className={`w-full h-40 object-cover ${removed ? 'opacity-50' : ''}`}
                  controls
                />
                <div className="p-3 flex items-center justify-between gap-2">
                  <p className="text-xs text-white/70 truncate">{t('video')} {Number(v?.originalIndex ?? 0) + 1}</p>
                  <button
                    type="button"
                    disabled={!canRemoveAnyVideo && removed !== true}
                    onClick={() => {
                      const idx = v?.originalIndex;
                      if (idx == null) return;
                      if (!canRemoveAnyVideo && v?.isRemoved !== true) return;
                      setExistingVideos((prev) =>
                        (prev || []).map((x) =>
                          x?.originalIndex === idx ? { ...x, isRemoved: x?.isRemoved !== true } : x,
                        ),
                      );
                      setVideosTouched(true);
                    }}
                    className={`text-xs ${
                      removed
                        ? 'text-white/70 hover:text-white cursor-pointer'
                        : canRemoveAnyVideo
                          ? 'text-red-300 hover:text-red-200 cursor-pointer'
                          : 'text-white/30 cursor-not-allowed'
                    }`}
                  >
                    {removed ? t('undo') : t('remove')}
                  </button>
                </div>
              </div>
            );
          })}

          {(videoFiles || []).map((vf, i) => (
            <div
              key={`${vf?.name || 'video'}-${i}`}
              className="rounded-2xl border border-white/10 bg-black/10 overflow-hidden"
            >
              {videoPreviews?.urls?.[i] ? (
                <video src={videoPreviews.urls[i]} className="w-full h-40 object-cover" controls />
              ) : (
                <div className="h-40 flex items-center justify-center text-white/50 text-sm">
                  {t('preview_unavailable')}
                </div>
              )}
              <div className="p-3 flex items-center justify-between gap-2">
                <p className="text-xs text-white/70 truncate">{vf?.name}</p>
                <button
                  type="button"
                  disabled={!canRemoveAnyVideo}
                  onClick={() => {
                    if (!canRemoveAnyVideo) return;
                    const next = [...(videoFiles || [])];
                    next.splice(i, 1);
                    setVideoFiles(next);
                    setVideosTouched(true);
                  }}
                  className={`text-xs ${
                    canRemoveAnyVideo
                      ? 'text-red-300 hover:text-red-200 cursor-pointer'
                      : 'text-white/30 cursor-not-allowed'
                  }`}
                >
                  {t('delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

