import { Check } from 'lucide-react';
import { useT } from '@/lib/translate';

const steps = [
  { id: 1, label: 'upload_images_and_details' },
  { id: 2, label: 'select_impression_and_language' },
  { id: 3, label: 'upload_document' },
];

export function Stepper({ current }) {
  const t = useT();
  return (
    <div className="mb-10">
      <h2 className="mb-6 text-xl font-bold text-white">{t('request_process')}</h2>
      <div className="flex items-start">
        {steps.map((step, idx) => {
          const isActive = current >= step.id;
          const isDone = current > step.id;
          const isLast = idx === steps.length - 1;
          return (
            <div key={step.id} className="flex flex-1 items-start">
              <div className="flex flex-col items-center" style={{ minWidth: 96 }}>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition-all text-white ${
                    isActive
                      ? 'text-primary-foreground shadow-[var(--shadow-glow)]'
                      : 'border border-border bg-card text-muted-foreground'
                  }`}
                  style={isActive ? { background: 'var(--gradient-primary)' } : undefined}
                >
                  {isDone ? <Check className="h-5 w-5" /> : step.id}
                </div>
                <div className="mt-3 max-w-[140px] text-center text-xs font-semibold leading-tight text-white sm:text-sm">
                  <div className={isActive ? 'text-white' : 'text-white/50'}>{t(step.label)}</div>
                </div>
              </div>
              {!isLast && (
                <div className="mt-5 h-1 flex-1 rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: current > step.id ? '100%' : '0%',
                      background: 'var(--gradient-primary)',
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
