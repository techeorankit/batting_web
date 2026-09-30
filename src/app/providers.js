'use client';

import { useEffect } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from '@/store';
import { SocketProvider } from '@/contexts/SocketContext';
import { fetchAppSettings, fetchSystemConfiguration } from '@/store/slices/settingsSlice';
import RealtimeBootstrap from '@/components/RealtimeBootstrap';
import { fetchVipPrivilege } from '@/store/slices/vipPrivilegeSlice';
import { ensureFcmToken } from '@/lib/firebaseMessaging';
import { setFcmToken } from '@/store/slices/authSlice';
import { bootstrapTranslations } from '@/store/slices/translationSlice';
import FcmNotificationHost from '@/components/FcmNotificationHost';

function SettingsBootstrap({ children }) {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);

  useEffect(() => {
    dispatch(fetchSystemConfiguration());
  }, [dispatch]);

  useEffect(() => {
    if (!authHydrationDone || !isAuthenticated) return;
    dispatch(fetchAppSettings());
  }, [dispatch, authHydrationDone, isAuthenticated]);

  return children;
}

function VipPrivilegeBootstrap({ children }) {
  const dispatch = useDispatch();
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const loading = useSelector((s) => s.vipPrivilege.loading);
  const hasPrivilege = useSelector((s) => !!s.vipPrivilege.privilege);

  useEffect(() => {
    if (!authHydrationDone) return;
    if (!isAuthenticated) return;
    if (loading) return;
    if (hasPrivilege) return;
    dispatch(fetchVipPrivilege());
  }, [authHydrationDone, isAuthenticated, loading, hasPrivilege, dispatch]);

  return children;
}

function FcmBootstrap({ children }) {
  const dispatch = useDispatch();
  const existingToken = useSelector((s) => s.auth.fcmToken);

  useEffect(() => {
    if (existingToken) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await ensureFcmToken();
        if (cancelled) return;
        if (token) dispatch(setFcmToken(token));
      } catch {
        // Ignore; FCM may be unsupported or permission denied.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [existingToken, dispatch]);

  return children;
}

function TranslationBootstrap({ children }) {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(bootstrapTranslations());
  }, [dispatch]);

  return children;
}

export function Providers({ children }) {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <RealtimeBootstrap>
          <SocketProvider>
            <SettingsBootstrap>
              <TranslationBootstrap>
                <FcmBootstrap>
                  <VipPrivilegeBootstrap>{children}</VipPrivilegeBootstrap>
                  <FcmNotificationHost />
                </FcmBootstrap>
              </TranslationBootstrap>
            </SettingsBootstrap>
          </SocketProvider>
        </RealtimeBootstrap>
      </PersistGate>
    </Provider>
  );
}
