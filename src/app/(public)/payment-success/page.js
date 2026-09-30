'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  useRouter,
  useSearchParams,
} from 'next/navigation';

import {
  recordPurchaseHistory,
} from '@/lib/payment/recordPurchaseHistory';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';

import { useDispatch, useSelector }
  from 'react-redux';

import {
  getGatewayCredentials,
} from '@/components/payment/testing/gatewayConfig';
import {
  CheckCircle2,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';

export default function PaymentSuccessPage() {
  const dispatch = useDispatch();

  const appSettings =
    useSelector(
      (s) => s.settings.appSettings,
    );
  const settingsLoading =
    useSelector(
      (s) => s.settings.loading,
    );
  const settingsError =
    useSelector(
      (s) => s.settings.error,
    );

  const stripeCredentials =
    getGatewayCredentials(
      'stripe',
      appSettings || {},
    );

  const searchParams =
    useSearchParams();

  const router =
    useRouter();

  const [loading, setLoading] =
    useState(true);

  const [message, setMessage] =
    useState(
      'Verifying payment...',
    );

  const [success, setSuccess] =
    useState(false);
  const [paymentPlanType, setPaymentPlanType] =
    useState('coinPlan');
  const hasStartedRef =
    useRef(false);
  const hasCompletedRef =
    useRef(false);

  useEffect(() => {
    const sessionId =
      searchParams.get(
        'session_id',
      );

    if (!sessionId) {
      if (hasCompletedRef.current) {
        return;
      }

      setMessage(
        'Session ID missing',
      );
      setLoading(false);
      return;
    }

    if (hasStartedRef.current) {
      return;
    }

    if (settingsLoading) {
      return;
    }

    if (!appSettings) {
      if (settingsError) {
        setMessage(
          settingsError,
        );
        setLoading(false);
      }
      return;
    }

    if (
      !stripeCredentials?.secretKey
    ) {
      setMessage(
        'Payment settings unavailable',
      );
      setLoading(false);
      return;
    }

    hasStartedRef.current =
      true;

    const completeStripePayment =
      async () => {

        try {
          const alreadyProcessed =
            localStorage.getItem(
              `stripe_${sessionId}`,
            );

          if (alreadyProcessed) {
            const resolvedPlanType =
              alreadyProcessed === 'vipPlan'
                ? 'vipPlan'
                : 'coinPlan';

            hasCompletedRef.current =
              true;

            window.history.replaceState(
              {},
              document.title,
              '/payment-success',
            );

            setSuccess(true);
            setPaymentPlanType(
              resolvedPlanType,
            );

            setMessage(
              'Payment already processed',
            );
            await dispatch(
              fetchUserProfile(),
            );

            return;
          }

          const res =
            await fetch(
              '/api/payments/stripe/complete-payment',
              {
                method: 'POST',

                headers: {
                  'Content-Type':
                    'application/json',
                },

                body: JSON.stringify({
                  sessionId,

                  credentials:
                    stripeCredentials,
                }),
              },
            );

          const data =
            await res.json();

          if (!data.status) {
            throw new Error(
              data.message ||
              'Payment verification failed',
            );
          }

          const resolvedPlanType =
            data.planType === 'vipPlan'
              ? 'vipPlan'
              : 'coinPlan';

          const resolvedPlanId =
            data.planId ||
            data.coinPlanId;

          await recordPurchaseHistory({
            planType:
              resolvedPlanType,
            planId:
              resolvedPlanId,

            paymentGateway:
              'stripe',
          });
          await dispatch(
            fetchUserProfile(),
          );

          localStorage.setItem(
            `stripe_${sessionId}`,
            resolvedPlanType,
          );

          hasCompletedRef.current =
            true;

          window.history.replaceState(
            {},
            document.title,
            '/payment-success',
          );

          setSuccess(true);
          setPaymentPlanType(
            resolvedPlanType,
          );

          setMessage(
            'Payment completed successfully!',
          );

        } catch (err) {

          setMessage(
            err.message ||
            'Payment verification failed',
          );

        } finally {

          setLoading(false);
        }
      };

    completeStripePayment();

  }, [
    appSettings,
    dispatch,
    searchParams,
    settingsError,
    settingsLoading,
    stripeCredentials?.secretKey,
  ]);

  return (
    <div className="min-h-screen  text-white p-4 md:p-6 flex items-center justify-center">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-[-120px] left-1/2 -translate-x-1/2 h-[320px] w-[320px] rounded-full bg-purple-500/20 blur-3xl" />
        <div className="absolute bottom-[-120px] right-[-40px] h-[280px] w-[280px] rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-xl rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 md:p-9 shadow-2xl shadow-black/40">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-xs md:text-sm uppercase tracking-[0.18em] text-white/60">
            Stripe Checkout
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Secure Payment
          </div>
        </div>

        <div className="text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-white/5">
            {loading ? (
              <Loader2 className="h-10 w-10 text-sky-300 animate-spin" />
            ) : success ? (
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            ) : (
              <XCircle className="h-10 w-10 text-rose-400" />
            )}
          </div>

          <h1 className="text-2xl md:text-3xl font-semibold mb-2">
            {loading
              ? 'Processing Your Payment'
              : success
                ? 'Payment Confirmed'
                : 'Payment Could Not Be Verified'}
          </h1>

          <p className="text-sm md:text-base text-white/70 mb-6">
            {message}
          </p>

          {success && (
            <div className="mb-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-left">
              <p className="text-sm text-emerald-100">
                Your {paymentPlanType === 'vipPlan' ? 'VIP plan' : 'coin purchase'} is now active on your account.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() =>
                router.push(
                  paymentPlanType === 'vipPlan'
                    ? '/vip'
                    : '/wallet',
                )
              }
              className="rounded-xl bg-white text-black px-4 py-3 font-semibold hover:bg-white/90 transition-colors"
            >
              {paymentPlanType === 'vipPlan'
                ? 'Go To VIP'
                : 'Go To Wallet'}
            </button>

            <button
              onClick={() =>
                router.push('/')
              }
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-semibold hover:bg-white/10 transition-colors"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}