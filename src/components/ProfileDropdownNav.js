'use client';

import { User, Ban, Shield, FileText, LogOut, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createPortal } from 'react-dom';
import httpClient from '@/lib/httpClient';
import { openLoginModal } from '@/store/slices/uiSlice';
import { logout } from '@/store/slices/authSlice';
import { signOutFirebaseUser } from '@/lib/firebaseAuthClient';
import { openBlockList } from '@/store/slices/blockListSlice';
import { buildImageUrl } from '@/lib/api';
import { buildNavbarAvatarSrc, hasNavbarAvatar } from '@/lib/navbarAvatar';
import { useT } from '@/lib/translate';

export function ProfileDropdownNav({ onClose }) {
  const router = useRouter();
  const t = useT();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState(null);
  const [portalTarget, setPortalTarget] = useState(null);
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const user = useSelector((s) => s.auth.user);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const hostProfile = useSelector((s) => s.hostProfile.host);
  const vipPrivilege = useSelector((s) => s.vipPrivilege.privilege);

  const displayName = isHost
    ? hostProfile?.name
    : profileUser?.name || user?.name || user?.username || 'User';
  const email = profileUser?.email || user?.email || '';
  const avatarCtx = { isHost, hostProfile, profileUser, user };
  const photoURL = hasNavbarAvatar(avatarCtx) ? buildNavbarAvatarSrc(avatarCtx) : '';
  const isVipUser = !!profileUser?.vipPlan?.validityType;
  const isVipFlag = profileUser?.isVip === true || isVipUser;
  const vipFrameBadge = vipPrivilege?.vipFrameBadge;

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  const handleLogout = async () => {
    try {
      await signOutFirebaseUser();
    } catch {
      // continue with local logout even if Firebase signout fails
    }
    dispatch(logout());
    setShowLogoutModal(false);
    onClose();
  };

  const handleOpenBlockList = () => {
    onClose();
    if (!isAuthenticated) {
      dispatch(openLoginModal());
      return;
    }
    dispatch(openBlockList());
  };

  const handleDeleteAccount = async () => {
    setDeleteAccountError(null);
    setDeleteAccountLoading(true);
    try {
      await httpClient.post('/api/client/user/deactivateMyAccount');
      try {
        await signOutFirebaseUser();
      } catch {
        // continue with local logout even if Firebase signout fails
      }
      dispatch(logout());
      setShowDeleteModal(false);
      onClose();
      router.push('/');
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to delete account';
      setDeleteAccountError(msg);
    } finally {
      setDeleteAccountLoading(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 top-[60px]  z-9998"
        onClick={onClose}
        aria-hidden
      />

      <div
        className="fixed right-4 md:right-6 top-[72px] w-[280px] max-w-[calc(100vw-32px)] glass rounded-xl border border-card-border overflow-hidden shadow-[0_12px_48px_rgba(0,0,0,0.8)] z-9999 text-white"
        style={{ background: '#1A0033' }}
      >
        <div className="p-5 border-b border-card-border">
          <div className="flex items-center gap-3">
            {photoURL ? (
              <div className="relative w-12 h-12">
                <img
                  src={photoURL}
                  alt={t('profile')}
                  className="w-12 h-12 rounded-full object-cover"
                />
                {/* {isVipFlag && vipFrameBadge && !isHost ? (
                  <img
                    src={buildImageUrl(vipFrameBadge)}
                    alt=""
                    className="pointer-events-none absolute inset-0 w-full h-full object-contain"
                    aria-hidden
                  />
                ) : null} */}
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                <User className="w-6 h-6 text-foreground-muted" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold truncate">{displayName}</h3>
              <p className="text-[13px] text-foreground-muted truncate">{email || '—'}</p>
            </div>
          </div>
        </div>

        <div className="py-2">
          <Link
            href="/profile"
            onClick={onClose}
            className="flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <User className="w-[18px] h-[18px] text-foreground-muted" />
            <span className="text-[14px]">{t('view_profile')}</span>
          </Link>

          {!isHost ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/host-request');
              }}
              className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <User className="w-[18px] h-[18px] text-foreground-muted" />
              <span className="text-[14px]">{t('host_request')}</span>
            </button>
          ) : null}

          {/* <Link
            href="/history"
            onClick={onClose}
            className="flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <History className="w-[18px] h-[18px] text-foreground-muted" />
            <span className="text-[14px]">{t('history')}</span>
          </Link> */}

          <button
            type="button"
            onClick={handleOpenBlockList}
            className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <Ban className="w-[18px] h-[18px] text-foreground-muted" />
            <span className="text-[14px]">{t('blocked_list')}</span>
          </button>

          <Link
            href="/privacy-policy"
            onClick={onClose}
            className="flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Shield className="w-[18px] h-[18px] text-foreground-muted" />
            <span className="text-[14px]">{t('privacy_policy')}</span>
          </Link>

          <Link
            href="/terms-of-use"
            onClick={onClose}
            className="flex items-center gap-3 px-5 py-3 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <FileText className="w-[18px] h-[18px] text-foreground-muted" />
            <span className="text-[14px]">{t('terms_of_use')}</span>
          </Link>
        </div>

        <div className="border-t border-card-border py-2">
          {/* <button
            type="button"
            onClick={() => {
              onClose();
              setDeleteAccountError(null);
              setShowDeleteModal(true);
            }}
            className="w-full flex items-center gap-3 px-5 py-3 text-[#FF006E] hover:bg-[#FF006E]/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-[18px] h-[18px]" />
            <span className="text-[14px] font-medium">{t('delete_account')}</span>
          </button> */}

          <button
            type="button"
            onClick={() => {
              setShowLogoutModal(true);
            }}
            className="w-full flex items-center gap-3 px-5 py-3 text-accent-error hover:bg-accent-error/10 hover:text-accent-error transition-colors cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px] text-accent-error" />
            <span className="text-[14px] text-accent-error">{t('log_out')}</span>
          </button>
        </div>
      </div>

      {portalTarget && showDeleteModal
        ? createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass rounded-2xl border border-card-border w-full max-w-md" style={{ background: '#1A0033' }}>
              <div className="p-6 border-b border-card-border">
                <div className="flex items-center gap-3 text-[#FF006E]">
                  <Trash2 className="w-6 h-6" />
                  <h2 className="text-[#FF006E]">{t('delete_account')}</h2>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-foreground-secondary">
                  {t('are_you_sure_you_want_to_permanently_delete_your_account_this_action_cannot_be_undone')}
                </p>
                {deleteAccountError ? (
                  <p className="text-sm text-[#FF006E]">{deleteAccountError}</p>
                ) : null}
                <div className="glass rounded-xl p-4 border border-[#FF006E]/30 bg-[#FF006E]/10">
                  <p className="text-sm text-[#FF006E] font-medium">
                    {t('warning_all_your_data_will_be_permanently_deleted')}
                  </p>
                  <ul className="mt-2 text-sm text-foreground-secondary space-y-1 ml-4 list-disc">
                    <li>{t('profile_information')}</li>
                    <li>{t('message_history')}</li>
                    <li>{t('wallet_balance')}</li>
                    <li>{t('vip_membership')}</li>
                  </ul>
                </div>
              </div>
              <div className="p-6 border-t border-card-border flex gap-3">
                <button
                  type="button"
                  disabled={deleteAccountLoading}
                  onClick={() => {
                    setDeleteAccountError(null);
                    setShowDeleteModal(false);
                  }}
                  className="flex-1 px-6 py-3 rounded-xl glass hover:bg-white/10 transition-colors font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  disabled={deleteAccountLoading}
                  onClick={handleDeleteAccount}
                  className="flex-1 px-6 py-3 rounded-xl bg-[#FF006E] hover:bg-[#FF006E]/90 transition-colors font-medium text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleteAccountLoading ? t('deleting') : t('delete_account')}
                </button>
              </div>
            </div>
          </div>,
          portalTarget,
        )
        : null}

      {portalTarget && showLogoutModal
        ? createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass rounded-2xl border border-card-border w-full max-w-md" style={{ background: '#1A0033' }}>
              <div className="p-6 border-b border-card-border">
                <div className="flex items-center gap-3">
                  <LogOut className="w-6 h-6 text-foreground-muted" />
                  <h2 className="text-white font-semibold">{t('log_out')}</h2>
                </div>
              </div>
              <div className="p-6">
                <p className="text-foreground-secondary">
                  {t('log_out_confirmation')}
                </p>
              </div>
              <div className="p-6 border-t border-card-border flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 px-6 py-3 rounded-xl glass hover:bg-white/10 transition-colors font-medium text-white cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 px-6 py-3 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] hover:opacity-90 transition-opacity font-medium text-white cursor-pointer"
                >
                  {t('log_out')}
                </button>
              </div>
            </div>
          </div>,
          portalTarget,
        )
        : null}
    </>
  );
}
