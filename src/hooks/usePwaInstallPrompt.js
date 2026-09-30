'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const PWA_BANNER_DISMISSED_AT_KEY = `${process.env.NEXT_PUBLIC_PROJECT_NAME}.pwaBannerDismissedAt`;
const PWA_BANNER_COOLDOWN_MS = 6 * 60 * 60 * 1000;

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone = window.navigator?.standalone === true;
  return Boolean(mediaStandalone || iosStandalone);
}

function getIsIosDevice() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua);
}

function isDismissedWithinCooldown() {
  if (typeof window === 'undefined') return false;
  const dismissedAtRaw = window.localStorage.getItem(PWA_BANNER_DISMISSED_AT_KEY);
  const dismissedAt = Number(dismissedAtRaw);

  if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) {
    return false;
  }

  if (Date.now() - dismissedAt < PWA_BANNER_COOLDOWN_MS) {
    return true;
  }

  window.localStorage.removeItem(PWA_BANNER_DISMISSED_AT_KEY);
  return false;
}

export function usePwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isDismissedForNow, setIsDismissedForNow] = useState(false);

  const isIos = useMemo(getIsIosDevice, []);
  const isStandalone = useMemo(isStandaloneMode, []);

  useEffect(() => {
    setIsDismissedForNow(isDismissedWithinCooldown());
    setIsInstalled(isStandaloneMode());

    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setIsInstallable(true);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstallable(false);
      setIsInstalled(true);
      window.localStorage.removeItem(PWA_BANNER_DISMISSED_AT_KEY);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const dismiss = useCallback(() => {
    setIsDismissedForNow(true);
    window.localStorage.setItem(PWA_BANNER_DISMISSED_AT_KEY, String(Date.now()));
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setIsInstallable(false);
    if (choice?.outcome !== 'accepted') {
      dismiss();
      return false;
    }
    return true;
  }, [deferredPrompt, dismiss]);

  const showBanner =
    !isInstalled &&
    !isStandalone &&
    !isDismissedForNow &&
    ((isInstallable && !isIos) || (isIos && !isStandalone));
  const showInstallAction = !isInstalled && !isStandalone;

  return {
    isIos,
    isInstallable,
    isInstalled,
    showBanner,
    showInstallAction,
    install,
    dismiss,
  };
}
