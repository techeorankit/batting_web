'use client';

import { X } from 'lucide-react';

export default function DeviceSettingsPanel({
  isOpen,
  onClose,
  isVideo,
  devicePrefs,
  deviceLists,
  onChangePrefs,
  onRefresh,
  onApply,
  isApplying,
  errorMessage,
  canSelectSpeaker,
}) {
  if (!isOpen) return null;

  return (
    <div className="mb-4 rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Device settings</p>
        <button
          type="button"
          className="glass-2 p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          onClick={() => onClose?.()}
          aria-label="Close device settings"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 space-y-3">
        <div>
          <p className="text-xs text-white/70 mb-1">Microphone</p>
          <select
            className="w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-sm outline-none cursor-pointer"
            value={devicePrefs?.micId || ''}
            onChange={(e) => onChangePrefs?.({ micId: e.target.value })}
            disabled={!!isApplying}
          >
            <option value="">System default</option>
            {(deviceLists?.microphones || []).map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || d.deviceId}
              </option>
            ))}
          </select>
        </div>

        {isVideo && (
          <div>
            <p className="text-xs text-white/70 mb-1">Camera</p>
            <select
              className="w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-sm outline-none cursor-pointer"
              value={devicePrefs?.camId || ''}
              onChange={(e) => onChangePrefs?.({ camId: e.target.value })}
              disabled={!!isApplying}
            >
              <option value="">System default</option>
              {(deviceLists?.cameras || []).map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || d.deviceId}
                </option>
              ))}
            </select>
          </div>
        )}

        {canSelectSpeaker && (
          <div>
            <p className="text-xs text-white/70 mb-1">Speaker</p>
            <select
              className="w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-sm outline-none cursor-pointer"
              value={devicePrefs?.speakerId || ''}
              onChange={(e) => onChangePrefs?.({ speakerId: e.target.value })}
              disabled={!!isApplying}
            >
              <option value="">System default</option>
              {(deviceLists?.speakers || []).map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || d.deviceId}
                </option>
              ))}
            </select>
          </div>
        )}

        {!!errorMessage && <p className="text-xs text-red-200/90">{errorMessage}</p>}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            className="glass-2 px-4 py-2 rounded-xl hover:bg-white/10 transition-colors text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => onRefresh?.()}
            disabled={!!isApplying}
          >
            Refresh
          </button>
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 transition-colors font-semibold text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            onClick={async () => {
              const ok = await onApply?.();
              if (ok) onClose?.();
            }}
            disabled={!!isApplying}
          >
            {isApplying ? 'Applying…' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  );
}

