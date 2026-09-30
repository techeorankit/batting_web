'use client';

import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter } from 'next/navigation';
import LoginDialog from './LoginDialog';
import BlockListDialog from './BlockListDialog';
import { closeLoginModal, clearLoginRedirect } from '@/store/slices/uiSlice';

/**
 * Renders the login dialog once at the app shell level and
 * resumes intended navigation after successful login.
 */
export default function GlobalLoginBoundary({ children }) {
  const dispatch = useDispatch();
  const router = useRouter();
  const loginModalOpen = useSelector((s) => s.ui.loginModalOpen);
  const loginRedirectPath = useSelector((s) => s.ui.loginRedirectPath);
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const signupNeedsDetails = useSelector((s) => s.auth.signupNeedsDetails);

  useEffect(() => {
    if (isAuthenticated && loginRedirectPath && !signupNeedsDetails) {
      router.push(loginRedirectPath);
      dispatch(clearLoginRedirect());
      dispatch(closeLoginModal());
    }
  }, [isAuthenticated, loginRedirectPath, signupNeedsDetails, router, dispatch]);

  const handleClose = () => {
    dispatch(closeLoginModal());
    // Clear redirect path when modal is closed without login
    if (!isAuthenticated) {
      dispatch(clearLoginRedirect());
    }
  };

  return (
    <>
      {children}
      {loginModalOpen && <LoginDialog onClose={handleClose} />}
      <BlockListDialog />
    </>
  );
}

