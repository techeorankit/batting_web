import { X } from 'lucide-react';
import { useT } from '@/lib/translate';

export default function HostProfileRatesModal({
  open,
  values,
  saving,
  errors,
  onClose,
  onSave,
  onChange,
}) {
  if (!open) return null;
  const t = useT();

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className="glass rounded-2xl border border-card-border w-full max-w-md max-h-[calc(100vh-2rem)] flex flex-col"
        style={{ background: '#1A0033' }}
      >
        <div className="p-5 border-b border-card-border flex items-center justify-between gap-3">
          <h2 className="text-white font-semibold">{t('update_rates')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto min-h-0">
          {[
            { key: 'randomCallRate', label: t('random_call_rate') },
            { key: 'randomCallFemaleRate', label: t('random_call_female_rate') },
            { key: 'randomCallMaleRate', label: t('random_call_male_rate') },
            { key: 'privateCallRate', label: t('video_call_rate') },
            { key: 'audioCallRate', label: t('audio_call_rate') },
            { key: 'chatRate', label: t('chat_rate') },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-sm text-white/75 font-medium mb-2">{f.label}</label>
              <input
                inputMode="numeric"
                value={values?.[f.key] ?? ''}
                onChange={(e) => onChange?.(f.key, e.target.value)}
                className="w-full px-3 py-2.5 bg-white/5 rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-sm text-white"
                placeholder="—"
              />
              {errors?.[f.key] ? (
                <p className="mt-2 text-xs text-red-300">{errors[f.key]}</p>
              ) : null}
            </div>
          ))}
        </div>
        <div className="p-5 border-t border-card-border flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 h-10 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm text-white/75 cursor-pointer"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="flex-1 px-4 h-10 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? t('saving') : t('save_rates')}
          </button>
        </div>
      </div>
    </div>
  );
}

