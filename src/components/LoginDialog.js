'use client';

import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { signInWithPopup, signInAnonymously } from 'firebase/auth';
import { auth, GoogleAuthProvider } from '@/lib/firebase';
import { setFirebaseUser, setFcmToken, submitLogin, completeSignupProfile, clearLoginError } from '@/store/slices/authSlice';
import { fetchAppSettings } from '@/store/slices/settingsSlice';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import { ensureFcmToken } from '@/lib/firebaseMessaging';
import DetailsForm from './DetailsForm';
import { IoMdClose } from 'react-icons/io';
import { IoRocketSharp } from 'react-icons/io5';
import { popularCountries, pickRandomProfileBio } from '@/data/profileTemplates';
import { pickRandomGirlPreviewImagePath } from '@/data/girlPreviewImages';
import { pickRandomQuickLoginProfile } from '@/data/quickLoginProfiles';
import { buildFlagImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';
import { getFirebaseAuthUserMessage } from '@/lib/firebaseAuthUserMessages';
import Link from 'next/link';

/** Matches login-dialog-converter-main GoogleIcon (multicolor G). */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

export default function LoginDialog({ onClose }) {
  const t = useT();
  const dispatch = useDispatch();
  const { firebaseUser, fcmToken, loginError, loginLoading } = useSelector((s) => s.auth);
  const [step, setStep] = useState('google');
  const [googleError, setGoogleError] = useState(null);
  const [detailsDefaults, setDetailsDefaults] = useState(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [quickStartLoading, setQuickStartLoading] = useState(false);
  useEffect(() => {
    dispatch(clearLoginError());
  }, [dispatch]);

  const handleGoogleLogin = async () => {
    setGoogleError(null);
    setGoogleLoading(true);
    if (!auth) {
      setGoogleError('Firebase is not configured. Add your Firebase keys to .env.local');
      setGoogleLoading(false);
      return;
    }
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      dispatch(
        setFirebaseUser({
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
          idToken,
        }),
      );

      try {
        const token = await ensureFcmToken();
        if (token) dispatch(setFcmToken(token));
      } catch {
        // FCM optional
      }

      // Generate sensible defaults
      const randomAge = Math.floor(Math.random() * (65 - 18 + 1)) + 18; // Age between 18-65
      const randomCountry = popularCountries[Math.floor(Math.random() * popularCountries.length)];
      const defaultBio = pickRandomProfileBio();
      const profileImageUrl = pickRandomGirlPreviewImagePath();
      const defaultDob = `${new Date().getFullYear() - randomAge}-06-15`;

      const nextDefaults = {
        name: result.user.displayName || '',
        email: result.user.email || result.user.providerData[0].email || '',
        dob: defaultDob,
        country: randomCountry.name,
        countryFlag: buildFlagImageUrl(randomCountry.emoji),
        bio: defaultBio,
        profileImageUrl,
      };

      const body = {
        loginType: 2,
        email: nextDefaults.email,
        identity: result.user.uid,
        name: nextDefaults.name,
        fcmToken: fcmToken || null,
      };

      dispatch(submitLogin(body)).then((loginResult) => {
        if (loginResult.type === 'auth/submitLogin/fulfilled') {
          dispatch(fetchAppSettings());
          dispatch(fetchUserProfile());
          const shouldShowDetails = loginResult.payload?.signUp === true;
          if (shouldShowDetails) {
            setDetailsDefaults(nextDefaults);
            setStep('details');
          } else {
            onClose();
          }
        }
      });
    } catch (err) {
      setGoogleError(getFirebaseAuthUserMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleQuickStartLogin = async () => {
    setGoogleError(null);
    setQuickStartLoading(true);
    if (!auth) {
      setGoogleError('Firebase is not configured. Add your Firebase keys to .env.local');
      setQuickStartLoading(false);
      return;
    }
    try {
      const result = await signInAnonymously(auth);
      const idToken = await result.user.getIdToken();
      const { name: quickName, email: guestEmail } = pickRandomQuickLoginProfile();

      dispatch(
        setFirebaseUser({
          uid: result.user.uid,
          email: guestEmail,
          displayName: quickName,
          photoURL: null,
          idToken,
        }),
      );

      try {
        const token = await ensureFcmToken();
        if (token) dispatch(setFcmToken(token));
      } catch {
        // FCM optional
      }

      const randomAge = Math.floor(Math.random() * (65 - 18 + 1)) + 18;
      const randomCountry = popularCountries[Math.floor(Math.random() * popularCountries.length)];
      const defaultBio = pickRandomProfileBio();
      const profileImageUrl = pickRandomGirlPreviewImagePath();
      const defaultDob = `${new Date().getFullYear() - randomAge}-06-15`;

      const nextDefaults = {
        name: quickName,
        email: guestEmail,
        dob: defaultDob,
        country: randomCountry.name,
        countryFlag: buildFlagImageUrl(randomCountry.emoji),
        bio: defaultBio,
        profileImageUrl,
      };

      const body = {
        loginType: 3,
        email: guestEmail,
        identity: result.user.uid,
        fcmToken: fcmToken || null,
      };

      dispatch(submitLogin(body)).then((loginResult) => {
        if (loginResult.type === 'auth/submitLogin/fulfilled') {
          dispatch(fetchAppSettings());
          dispatch(fetchUserProfile());
          const shouldShowDetails = loginResult.payload?.signUp === true;
          if (shouldShowDetails) {
            setDetailsDefaults(nextDefaults);
            setStep('details');
          } else {
            onClose();
          }
        }
      });
    } catch (err) {
      setGoogleError(getFirebaseAuthUserMessage(err));
    } finally {
      setQuickStartLoading(false);
    }
  };

  const handleDetailsSubmit = (payload) => {
    if (!firebaseUser) {
      setGoogleError('Sign-in is required before completing your profile.');
      setStep('google');
      return;
    }

    dispatch(
      completeSignupProfile({
        name: payload.name,
        dob: payload.dob,
        country: payload.country,
        countryFlag: payload.countryFlag,
        bio: payload.bio ?? '',
        profileImageUrl: payload.profileImageUrl ?? '',
      }),
    ).then((result) => {
      if (result.type === 'auth/completeSignupProfile/fulfilled') {
        dispatch(fetchAppSettings());
        dispatch(fetchUserProfile());
        onClose();
      }
    });
  };

  const defaults = detailsDefaults || {
    name: firebaseUser?.displayName || '',
    email: firebaseUser?.email || '',
    dob: '',
    country: '',
    countryFlag: '',
    bio: '',
    profileImageUrl: firebaseUser?.photoURL || '',
  };

  /* Colors from login-dialog-converter-main/src/index.css (:root HSL tokens) */
  const cardBg = 'bg-[hsl(270_40%_12%)]';
  const borderCard = 'border-[hsl(270_20%_22%)]';
  const textMain = 'text-[hsl(0_0%_95%)]';
  const textMuted = 'text-[hsl(270_10%_60%)]';
  const accent = 'text-[hsl(280_80%_60%)]';
  const accentBg = 'bg-[hsl(280_80%_60%)]';
  const canCloseDialog = step !== 'details';

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => {
        if (canCloseDialog) onClose();
      }}
    >
      <div
        className={`relative w-full max-w-md max-h-[90vh] ${cardBg} ${borderCard} border shadow-lg duration-200 sm:rounded-xl animate-slide-in flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {canCloseDialog ? (
          <button
            type="button"
            onClick={onClose}
            className={`absolute right-4 top-4 rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(280_80%_60%)] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(270_40%_12%)] cursor-pointer ${textMuted}`}
            aria-label="Close"
          >
            <IoMdClose className="h-4 w-4" />
          </button>
        ) : null}

        {step === 'google' && (
          <>
            <div className="flex flex-col items-center px-8 pt-8 pb-2">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${accentBg} text-xl font-bold text-white`}
                aria-hidden="true"
              >
                F
              </div>
              <h2 className={`mt-3 text-center text-2xl font-bold ${textMain}`}>{projectName}</h2>
              <h3 className={`mt-1 text-center text-xl font-semibold ${textMain}`}>{t('welcome_back')}</h3>
              <p className={`mt-1 text-center text-sm ${textMuted}`}>{t('sign_in_to_continue_to_project', { projectName })}</p>
            </div>

            <div className="px-8 pb-8">
              {googleError && (
                <p className="mb-4 rounded-xl bg-red-950/40 p-3 text-center text-sm text-red-400">
                  {googleError}
                </p>
              )}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading || quickStartLoading}
                className={`flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-md border ${borderCard} bg-[hsl(270_30%_18%/0.4)] px-8 text-sm font-medium ${textMain} transition-colors hover:bg-[hsl(270_30%_18%)] disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {googleLoading ? (
                  <>
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[hsl(270_10%_60%)] border-t-transparent" />
                    <span>{t('connecting')}</span>
                  </>
                ) : (
                  <>
                    <GoogleIcon />
                    <span>{t('continue_with_google')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleQuickStartLogin}
                disabled={googleLoading || quickStartLoading}
                className={`mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md ${accentBg} px-8 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {quickStartLoading ? (
                  <>
                    <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span>{t('connecting')}</span>
                  </>
                ) : (
                  <>
                    <IoRocketSharp className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Let&apos;s start</span>
                  </>
                )}
              </button>

              <p className={`mt-6 text-center text-xs leading-snug ${textMuted}`}>
                {t('by_continuing_you_agree_to_project_name_s', { projectName })}{' '}
                <Link href="/terms-of-use" target="_blank" className={`${accent} underline-offset-2 hover:underline`}>
                  {t('terms_of_service')}
                </Link>{' '}
                {t('and')} {' '}
                <Link href="/privacy-policy" target="_blank" className={`${accent} underline-offset-2 hover:underline`}>
                  {t('privacy_policy')}
                </Link>
              </p>
            </div>
          </>
        )}

        {step === 'details' && (
          <>
            <div className="shrink-0 px-8 pt-8 pb-2">
              <h2 className={`text-center text-xl font-semibold ${textMain}`}>{t('complete_your_profile')}</h2>
              <p className={`mt-1 text-center text-sm ${textMuted}`}>
                {t('review_your_details_and_submit_to_finish')}
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-8 pb-8">
              <DetailsForm
                theme="dark"
                defaultName={defaults.name}
                defaultEmail={defaults.email}
                defaultDob={defaults.dob}
                defaultCountry={defaults.country}
                defaultCountryFlag={defaults.countryFlag}
                defaultBio={defaults.bio}
                defaultProfileImage={defaults.profileImageUrl}
                onSubmit={handleDetailsSubmit}
                loading={loginLoading}
                error={loginError}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
