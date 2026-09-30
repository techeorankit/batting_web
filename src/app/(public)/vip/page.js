'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import {
  Crown,
  Sparkles,
  Gift,
  Zap,
  MessageCircle,
  Phone,
  ChevronLeft,
  ChevronRight,
  Star,
  X,
} from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import { useRouter } from 'next/navigation';
import httpClient from '@/lib/httpClient';
import { GradientButton } from '@/components/GradientButton';
import PaymentMethodSelector from '@/components/PaymentMethodSelector';
import { normalizeMajorAmount } from '@/lib/money';
import FeedbackSnackbar from '@/components/FeedbackSnackbar';
import PaymentErrorBanner from '@/components/payment/PaymentErrorBanner';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import Image from 'next/image';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';
import { startPayment } from 'incodespay';
import {
  getGatewayCredentials,
  getGatewayCurrency,
  getRequiredCredentialErrors,
  PAYMENT_GATEWAY_LIST,
} from '@/components/payment/testing/gatewayConfig';

const Skeleton = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-md bg-white/10 ${className}`}
  />
);

const PlanCardSkeleton = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`relative rounded-2xl p-6 text-center w-[140px] md:w-[171px] bg-gradient-to-br from-purple-600/40 via-purple-500/30 to-fuchsia-600/40 flex-shrink-0 md:flex-shrink border border-white/10 ${className}`}
  >
    <div className="absolute top-2 right-2 rounded-xl px-2 py-0.5 bg-white/10">
      <Skeleton className="h-3 w-6 rounded" />
    </div>

    <div className="relative w-14 h-14 mx-auto mb-2 rounded-full bg-white/10" />

    <div className="mb-1 flex justify-center">
      <Skeleton className="h-5 w-24 rounded" />
    </div>

    <div className="mb-4 flex justify-center">
      <Skeleton className="h-3 w-16 rounded" />
    </div>

    <div className="rounded-full py-1.5 px-4 bg-white/10">
      <div className="flex justify-center">
        <Skeleton className="h-4 w-14 rounded" />
      </div>
    </div>
  </div>
);

const VIPPage = () => {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const { profileUser } = useSelector((s) => s.userProfile);
  const appSettings = useSelector((s) => s.settings.appSettings);
  const vipPrivilege = useSelector((s) => s.vipPrivilege.privilege);
  const vipPrivilegeLoading = useSelector((s) => s.vipPrivilege.loading);
  const { user } = useSelector((s) => s.auth);

  useEffect(() => {
    if (user?.isHost === true) {
      router.back();
    }
  }, [user, router]);

  const [vipPlans, setVipPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState(null);

  const sliderRef = useRef(null);
  const [currentPrivilegeIndex, setCurrentPrivilegeIndex] = useState(0);

  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    type: 'success',
    message: '',
  });
  const selectedGatewayCurrency = useMemo(
    () => getGatewayCurrency(selectedPaymentMethod, appSettings?.currency),
    [selectedPaymentMethod, appSettings?.currency],
  );
  const enabledGateways = useMemo(
    () =>
      PAYMENT_GATEWAY_LIST.filter((gateway) =>
        gateway.getEnabled(appSettings || {}),
      ),
    [appSettings],
  );

  useEffect(() => {
    const fetchVipPlans = async () => {
      try {
        setPlansLoading(true);
        setPlansError(null);
        const res = await httpClient.get('/api/client/vipPlan/fetchVipPlans', {
          params: {
            start: 1,
            limit: 20,
          },
        });
        const data = res.data || res;
        if (data.status && Array.isArray(data.data)) {
          setVipPlans(data.data);
        } else {
          setPlansError(data.message || 'Failed to load VIP plans');
        }
      } catch (err) {
        setPlansError(err.message || 'Failed to load VIP plans');
      } finally {
        setPlansLoading(false);
      }
    };

    fetchVipPlans();
  }, []);

  useEffect(() => {
    if (!selectedPlanId && Array.isArray(vipPlans) && vipPlans.length > 0) {
      setSelectedPlanId(vipPlans[0]?._id || null);
    }
  }, [vipPlans, selectedPlanId]);

  const selectedPlan = useMemo(
    () => vipPlans.find((p) => p._id === selectedPlanId) || null,
    [vipPlans, selectedPlanId],
  );

  const handlePlanSelect = (planId) => {
    setSelectedPlanId(planId);
    setPaymentError(null);
  };

  const handlePayClick = () => {
    if (!selectedPlanId) return;
    setSelectedPaymentMethod(null);
    setPaymentError(null);
    setShowPaymentModal(true);
  };

  const handleNextPrivilege = () => {
    sliderRef.current?.slickNext();
  };

  const handlePrevPrivilege = () => {
    sliderRef.current?.slickPrev();
  };

  const sliderSettings = {
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 3,
    slidesToScroll: 1,
    initialSlide: 0,
    autoplay: true,
    autoplaySpeed: 3000,
    pauseOnHover: true,
    beforeChange: (current, next) => setCurrentPrivilegeIndex(next),
    responsive: [
      {
        breakpoint: 1024,
        settings: {
          slidesToShow: 2,
          slidesToScroll: 1,
          infinite: true,
        },
      },
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 1,
          slidesToScroll: 1,
        },
      },
    ],
  };

  const privileges = useMemo(() => {
    const coinValue = selectedPlan ? Number(selectedPlan.coin || 0) : 0;
    const audioCallDiscount = vipPrivilege?.audioCallDiscount ?? null;
    const videoCallDiscount = vipPrivilege?.videoCallDiscount ?? null;
    const randomMatchCallDiscount = vipPrivilege?.randomMatchCallDiscount ?? null;
    const topUpCoinBonus = vipPrivilege?.topUpCoinBonus ?? null;
    const freeMessages = vipPrivilege?.freeMessages ?? null;

    const formatPercent = (n) => {
      const v = Number(n);
      if (!Number.isFinite(v)) return '—';
      return `${v}%`;
    };

    const formatCount = (n) => {
      const v = Number(n);
      if (!Number.isFinite(v)) return '—';
      return String(v);
    };

    const formatCoins = (n) => {
      const v = Number(n);
      if (!Number.isFinite(v)) return '—';
      return v.toLocaleString();
    };

    const showLoading = vipPrivilegeLoading && !vipPrivilege;

    return [
      {
        icon: Zap,
        title: t('bonus_coins'),
        value: `+ ${formatCoins(coinValue)} ${t('coin')}`,
        description: t('get_free_coins_with_every_vip_plan'),
      },
      {
        icon: Phone,
        title: t('audio_call'),
        value: showLoading ? '…' : formatPercent(audioCallDiscount),
        description: t('percentage_discount_on_audio', { percentage: formatPercent(audioCallDiscount) }),
        // description: `${formatPercent(audioCallDiscount)} discount on audio calls`,
      },
      {
        icon: Crown,
        title: t('video_call'),
        value: showLoading ? '…' : formatPercent(videoCallDiscount),
        // description: `${formatPercent(videoCallDiscount)} discount on video calls`,
        description: t('percentage_discount_on_video', { percentage: formatPercent(videoCallDiscount) }),
      },
      {
        icon: Crown,
        title: t('random_match'),
        value: showLoading ? '…' : formatPercent(randomMatchCallDiscount),
        // description: `${formatPercent(randomMatchCallDiscount)} discount on random match calls`,
        description: t('percentage_discount_on_random', { percentage: formatPercent(randomMatchCallDiscount) }),
      },
      {
        icon: Gift,
        title: t('top_up_bonus'),
        value: showLoading ? '…' : formatPercent(topUpCoinBonus),
        // description: `${formatPercent(topUpCoinBonus)} extra coins on recharge`,
        description: t('percentage_extra_coins_on_recharge', { percentage: formatPercent(topUpCoinBonus) }),
      },
      {
        icon: MessageCircle,
        title: t('free_messages'),
        value: showLoading ? '…' : formatCount(freeMessages),
        // description: `${formatCount(freeMessages)} free messages included`,
        description: t('percentage_free_messages_included', { count: formatCount(freeMessages) }),
      },
    ];
  }, [selectedPlan, vipPrivilege, vipPrivilegeLoading, t]);

  const handleCompletePayment = async () => {
    if (!selectedPlan || !selectedPaymentMethod || processing) return;

    setPaymentError(null);

    setProcessing(true);

    try {
      const gatewayCredentials = getGatewayCredentials(
        selectedPaymentMethod,
        appSettings || {},
      );
      const missingCredentials = getRequiredCredentialErrors(
        selectedPaymentMethod,
        gatewayCredentials,
      );
      if (missingCredentials.length > 0) {
        throw new Error(`Missing credentials: ${missingCredentials.join(', ')}`);
      }
      const fullName =
        profileUser?.name ||
        [profileUser?.firstName, profileUser?.lastName]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        `${process.env.NEXT_PUBLIC_PROJECT_NAME} User`;
      const { amountMajorNumber } = normalizeMajorAmount(selectedPlan.price);
      const gatewayApiMap = {
        razorpay: '/api/payments/razorpay/create-order',
        stripe: '/api/payments/stripe/create-session',
        cashfree: '/api/payments/cashfree/create-order',
      };
      const paymentResponse = await startPayment({
        gateway: selectedPaymentMethod,
        amount: amountMajorNumber,
        currency: selectedGatewayCurrency.code,
        credentials: gatewayCredentials,
        customer: {
          name: fullName,
          email: profileUser?.email || 'test@example.com',
          phone:
            profileUser?.phone ||
            profileUser?.phoneNumber ||
            '',
        },
        apiUrl: gatewayApiMap[selectedPaymentMethod],
        metadata: {
          planId: selectedPlan._id,
          planType: 'vipPlan',
          coin: selectedPlan.coin,
          validity: selectedPlan.validity,
          validityType: selectedPlan.validityType,
        },
      });
      if (selectedPaymentMethod === 'stripe') {
        return;
      }

      if (!paymentResponse?.success) {
        throw new Error(paymentResponse?.message || 'Payment failed');
      }

      const vipPlanPurchaseParams = new URLSearchParams({
        vipPlanId: String(selectedPlan._id),
        paymentGateway: String(selectedPaymentMethod),
      });
      const historyRes = await httpClient.post(
        `/api/client/vipPlan/purchaseVipPlan?${vipPlanPurchaseParams.toString()}`,
      );
      const historyData = historyRes.data || historyRes;
      if (!historyData?.status) {
        throw new Error(historyData?.message || 'Failed to create purchase history');
      }
      setSnackbar({
        open: true,
        type: 'success',
        message:
          historyData.message || 'VIP plan purchased successfully.',
      });

      setShowPaymentModal(false);
      setSelectedPlanId(null);
      setSelectedPaymentMethod(null);
      dispatch(fetchUserProfile());
    } catch (err) {
      setPaymentError(
        err?.response?.data?.message ||
        err.message ||
        'Failed to process payment',
      );
    } finally {
      setProcessing(false);
    }
  };

  const isVipUser = !!profileUser?.vipPlan?.validityType;

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-4 md:py-6 pb-24 lg:pb-6 overflow-x-hidden">
      {/* Hero Section */}
      <div className="p-4 md:p-8 mb-4 md:mb-6 text-center text-white">
        <Crown className="w-8 h-8 md:w-14 md:h-14 mx-auto mb-2 md:mb-3" />
        <h1 className="text-lg md:text-3xl font-bold mb-1 md:mb-2">
          {isVipUser ? t('you_are_a_vip_member') : t('become_a_vip_member')}
        </h1>
        <p className="text-xs md:text-base text-white/90 max-w-2xl mx-auto px-2">
          {t('unlock_exclusive_benefits', { appName: projectName })}
        </p>
      </div>

      {/* Privileges */}
      <div className="mb-6 md:mb-12 relative">
        {/* Header with Arrows */}
        <div className="flex items-center justify-center gap-4 mb-6 md:mb-8">
          <button
            type="button"
            onClick={handlePrevPrivilege}
            className="text-amber-400 hover:text-amber-300 transition-colors"
            aria-label="Previous"
          >
            <ChevronLeft className="w-6 h-6 md:w-8 md:h-8" />
          </button>

          <h2 className="text-lg md:text-2xl font-bold text-center bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 bg-clip-text text-transparent">
            {t('vip_enjoy_privileges')}
          </h2>

          <button
            type="button"
            onClick={handleNextPrivilege}
            className="text-amber-400 hover:text-amber-300 transition-colors"
            aria-label="Next"
          >
            <ChevronRight className="w-6 h-6 md:w-8 md:h-8" />
          </button>
        </div>

        {/* Carousel Container - react-slick */}
        <div className="max-w-6xl mx-auto px-8 md:px-12">
          <Slider
            ref={sliderRef}
            {...sliderSettings}
            afterChange={(index) => setCurrentPrivilegeIndex(index)}
          >
            {privileges.map((privilege) => {
              const Icon = privilege.icon;
              return (
                <div key={privilege.title} className="px-3">
                  <div className="relative rounded-2xl p-6 md:p-8 text-center border border-purple-500/30 bg-gradient-to-br from-purple-900/80 via-purple-800/60 to-purple-900/80 backdrop-blur-sm min-h-[200px] md:min-h-[220px] flex flex-col items-center justify-center">
                    {/* Icon with gradient background */}
                    <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 flex items-center justify-center mx-auto mb-4 md:mb-6">
                      <Icon className="w-7 h-7 md:w-8 md:h-8 text-white" />
                    </div>

                    {/* Title */}
                    <h3 className="text-lg md:text-xl font-bold mb-2 md:mb-3 bg-gradient-to-r from-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
                      {privilege.title}
                    </h3>
                    {/* Description */}
                    <p className="text-xs md:text-sm text-white/70">
                      {privilege.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </Slider>

          {/* Custom Dot Indicators */}
          <div className="flex justify-center gap-2 mt-6">
            {privileges.map((_, index) => (
              <button
                type="button"
                key={index}
                onClick={() => sliderRef.current?.slickGoTo(index)}
                className={`w-2 h-2 rounded-full transition-all ${index === currentPrivilegeIndex
                  ? 'bg-fuchsia-400 w-6'
                  : 'bg-white/30'
                  }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>


      {/* Pricing Plans */}
      <div className="mb-6 md:mb-12">
        <h2 className="text-base md:text-2xl font-bold text-center mb-3 md:mb-8 text-white">
          {t('choose_your_plan')}
        </h2>
        {plansError && !plansLoading && (
          <div className="max-w-xl mx-auto mb-4 rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error text-center text-white">
            {plansError}
          </div>
        )}

        {/* Mobile & Desktop: Horizontal Scroll / Grid */}
        <div className="overflow-x-auto pb-3 pt-3 -mx-4 px-4 md:px-0 scrollbar-hide">
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 justify-center md:max-w-fit md:mx-auto">
            {plansLoading && vipPlans.length === 0 ? (
              <>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <PlanCardSkeleton key={idx} />
                ))}
              </>
            ) : vipPlans.length === 0 ? (
              <p className="text-sm text-foreground-secondary">
                {t('no_vip_plans_available')}
              </p>
            ) : (
              vipPlans.map((plan) => (
                <button
                  type="button"
                  key={plan._id}
                  onClick={() => handlePlanSelect(plan._id)}
                  className={`relative rounded-2xl p-6 text-center w-[140px] md:w-[171px] bg-gradient-to-br from-purple-600 via-purple-500 to-fuchsia-600 flex-shrink-0 md:flex-shrink transition-all cursor-pointer hover:scale-105 hover:-translate-y-1 ${selectedPlanId === plan._id ? 'ring-2 ring-white' : ''
                    }`}
                >
                  {/* VIP Badge - Top Right */}
                  <div className="absolute top-2 right-2 bg-white/90 rounded-xl px-2 py-0.5 text-[9px] font-bold text-purple-600">
                    {t('vip')}
                  </div>

                  {/* Decorative Sparkles */}
                  <div className="absolute top-3 left-3 text-yellow-300">
                    <Sparkles className="w-3 h-3" />
                  </div>
                  <div className="absolute top-8 right-4 text-yellow-300">
                    <Sparkles className="w-2 h-2" />
                  </div>
                  <div className="absolute bottom-16 left-4 text-yellow-300">
                    <Sparkles className="w-2 h-2" />
                  </div>

                  {/* Coin Icon */}
                  <div className="relative w-14 h-14 mx-auto mb-2 flex items-center justify-center">
                    <Image src="/images/coinIcon.png" alt="Coins" fill className="h-full w-full object-cover static!" />
                  </div>

                  {/* Coin Amount */}
                  <div className="mb-1">
                    <span className="text-white font-bold text-lg">
                      + {Number(plan.coin || 0).toLocaleString()} {t('coin')}
                    </span>
                  </div>

                  {/* Duration */}
                  <div className="mb-4">
                    <span className="text-white/80 text-xs">
                      {plan.validity} {plan.validityType}
                    </span>
                  </div>

                  {/* Price Button */}
                  <div className="bg-white rounded-full py-1.5 px-4">
                    <span className="text-orange-500 font-bold text-sm">
                      {appSettings?.currency?.symbol || '$'} {Number(plan.price || 0).toFixed(2)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex justify-center mt-4">
          <GradientButton
            className="min-w-[220px] cursor-pointer"
            onClick={handlePayClick}
            disabled={!selectedPlan || plansLoading}
          >
            {t('pay_amount')}
          </GradientButton>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && selectedPlan && (
        <div className="fixed inset-0 bg-linear-to-br from-[#1A0033] via-purple-900/95 to-[#1A0033] backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl p-6 md:p-8 w-full max-w-[650px] border border-purple-500/30 shadow-2xl shadow-purple-500/20 max-h-[90vh] overflow-y-auto text-white">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl md:text-2xl font-bold">{t('complete_payment')}</h2>
              <button
                type="button"
                onClick={() => {
                  setShowPaymentModal(false);
                  setSelectedPlanId(null);
                  setSelectedPaymentMethod(null);
                  setPaymentError(null);
                }}
                className="text-white/70 hover:text-white transition-colors cursor-pointer"
              >
                <span className="sr-only">{t('close')}</span>
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Selected Plan Summary */}
            <div className="glass-2 rounded-2xl p-4 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white/70 mb-1">{t('selected_plan')}</p>
                  <p className="text-xl font-bold">
                    {Number(selectedPlan.coin || 0).toLocaleString()} {t('coin')}
                  </p>
                  <p className="text-xs text-white/60 mt-1">
                    {selectedPlan.validity} {selectedPlan.validityType}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-white/70 mb-1">{t('amount')}</p>
                  <p className="text-2xl font-bold text-amber-400">
                    {appSettings?.currency?.symbol || '$'} {Number(selectedPlan.price || 0).toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            {/* Payment Methods */}
            <div className="mb-6">
              <h3 className="text-base font-bold mb-3">{t('select_payment_method')}</h3>
              <PaymentMethodSelector
                selectedMethod={selectedPaymentMethod}
                onChange={(method) => {
                  setSelectedPaymentMethod(method);
                  setPaymentError(null);
                }}
                appSettings={appSettings}
                disabled={processing}
              />
            </div>

            <PaymentErrorBanner message={paymentError} />

            {/* Pay Button */}
            <GradientButton
              className="w-full text-base cursor-pointer"
              onClick={handleCompletePayment}
              disabled={!selectedPaymentMethod || processing || enabledGateways.length === 0}
            >
              {processing ? t('processing_payment') : t('pay_now')}
            </GradientButton>

            <p className="text-xs text-white/50 text-center mt-4">
              {t('your_payment_is_secure_and_encrypted')}
            </p>
          </div>
        </div>
      )}

      <FeedbackSnackbar
        open={snackbar.open}
        type={snackbar.type}
        message={snackbar.message}
        onClose={() =>
          setSnackbar((prev) => ({
            ...prev,
            open: false,
          }))
        }
      />
    </div>
  );
};

export default VIPPage;
