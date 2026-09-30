'use client';

import { useSelector } from 'react-redux';
import { PolicyPageContent } from '@/components/PolicyPageContent';
import { useT } from '@/lib/translate';

export default function PrivacyPolicyPage() {
  const t = useT();
  const systemConfiguration = useSelector((s) => s.settings.systemConfiguration);
  const loading = useSelector((s) => s.settings.systemConfigurationLoading);
  const error = useSelector((s) => s.settings.systemConfigurationError);
  const html = systemConfiguration?.privacyPolicyLink ?? '';

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin" />
          <p className="text-sm text-foreground-secondary">{t('loading')}</p>
        </div>
      </div>
    );
  }

  if (error && !html) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 py-8">
        <p className="text-center text-foreground-secondary">{error}</p>
      </div>
    );
  }

  if (!html) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 py-8">
        <p className="text-center text-foreground-secondary">{t('privacy_policy_is_not_available_right_now')}</p>
      </div>
    );
  }

  return (
    <PolicyPageContent
      title={t('privacy_policy')}
      subtitle={t('your_privacy_matters')}
      html={html}
      icon="shield"
    />
  );
}
