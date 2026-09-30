'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowDownRight,
  Gift,
  Phone,
  Video,
  MessageCircle,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import httpClient from '@/lib/httpClient';
import { GradientButton } from '@/components/GradientButton';
import PaymentMethodSelector from '@/components/PaymentMethodSelector';
import { normalizeMajorAmount } from '@/lib/money';
import FeedbackSnackbar from '@/components/FeedbackSnackbar';
import PaymentErrorBanner from '@/components/payment/PaymentErrorBanner';
import { HISTORY_TYPE } from '@/utils/constants';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import ImageWithFallback from '@/components/ImageWithFallback';
import Image from 'next/image';
import { useT } from '@/lib/translate';
import { buildImageUrl } from '@/lib/api';
import { startPayment } from 'incodespay';
import {
  getGatewayCredentials,
  getGatewayCurrency,
  getRequiredCredentialErrors,
  PAYMENT_GATEWAY_LIST,
} from '@/components/payment/testing/gatewayConfig';
import { recordPurchaseHistory }
  from '@/lib/payment/recordPurchaseHistory';

const ShimmerBlock = ({ className = '' }) => (
  <div
    className={`shimmer relative overflow-hidden rounded-lg bg-white/10 ${className}`}
    aria-hidden="true"
  >
    <div className="shimmer__highlight absolute inset-0" />
  </div>
);

const RechargePlansSkeleton = () => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
    {Array.from({ length: 8 }).map((_, idx) => (
      <div
        key={idx}
        className="relative rounded-2xl p-6 overflow-hidden bg-white/5 border border-white/10"
        aria-hidden="true"
      >
        <div className="flex flex-col items-center text-center">
          <ShimmerBlock className="w-16 h-16 rounded-full mb-3" />
          <ShimmerBlock className="h-5 w-24 mb-2 rounded-md" />
          <ShimmerBlock className="h-3 w-16 mb-4 rounded-md" />
          <ShimmerBlock className="h-9 w-24 rounded-full" />
        </div>
      </div>
    ))}
  </div>
);

const TransactionHistorySkeleton = () => (
  <div className="grid gap-2 md:gap-3">
    {Array.from({ length: 6 }).map((_, idx) => (
      <div
        key={idx}
        className="glass-2 rounded-2xl p-3 md:p-4 flex items-center justify-between border border-card-border"
        aria-hidden="true"
      >
        <div className="flex items-center gap-2 md:gap-3 flex-1">
          <ShimmerBlock className="w-8 h-8 md:w-10 md:h-10 rounded-full shrink-0" />
          <div className="min-w-0 flex-1">
            <ShimmerBlock className="h-4 md:h-5 w-40 max-w-[70%] rounded-md mb-2" />
            <ShimmerBlock className="h-3 md:h-4 w-28 max-w-[55%] rounded-md" />
          </div>
        </div>
        <div className="text-right shrink-0 pl-3">
          <ShimmerBlock className="h-4 md:h-5 w-20 rounded-md" />
        </div>
      </div>
    ))}
  </div>
);

const formatDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const HISTORY_PAGE_LIMIT = 20;

const WalletPage = () => {
  const dispatch = useDispatch();
  const t = useT();
  const { profileUser } = useSelector((s) => s.userProfile);
  const appSettings = useSelector((s) => s.settings.appSettings);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const hostProfile = useSelector((s) => s.hostProfile?.host || null);
  const currencySymbol = appSettings?.currency?.symbol || '$';

  const coinBalance = useMemo(() => {
    if (isHost) {
      return hostProfile?.coin ?? 0;
    }
    if (!profileUser) return 0;
    // Prefer explicit coin fields, fall back to generic balance-style fields if present.
    return profileUser.coin ?? 0;
  }, [isHost, hostProfile, profileUser]);

  const [coinPlans, setCoinPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState(null);

  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(true);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyError, setHistoryError] = useState(null);
  const historySentinelRef = useRef(null);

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
    const fetchCoinPlans = async () => {
      try {
        setPlansLoading(true);
        setPlansError(null);
        const res = await httpClient.get('/api/client/coinPlan/getCoinPackage');
        const data = res.data || res;
        if (data.status && Array.isArray(data.data)) {
          setCoinPlans(data.data);
        } else {
          setPlansError(data.message || 'Failed to load coin plans');
        }
      } catch (err) {
        setPlansError(err.message || 'Failed to load coin plans');
      } finally {
        setPlansLoading(false);
      }
    };

    fetchCoinPlans();
  }, []);

  const fetchHistoryPage = useCallback(async ({ page = 1, append = false } = {}) => {
    try {
      if (append) {
        setHistoryLoadingMore(true);
      } else {
        setHistoryLoading(true);
        setHistoryError(null);
      }
      const hostId = profileUser?.hostId ?? hostProfile?._id ?? hostProfile?.hostId ?? null;
      const url = isHost
        ? '/api/client/history/retrieveHostCoinHistory'
        : '/api/client/history/getCoinTransactionRecords';
      const res = await httpClient.get(
        url,
        {
          params: {
            startDate: 'All',
            endDate: 'All',
            start: page,
            limit: HISTORY_PAGE_LIMIT,
            ...(isHost && hostId ? { hostId } : {}),
          },
        },
      );
      const data = res.data || res;
      if (data.status && Array.isArray(data.data)) {
        const normalizedData = data.data;
        setHistoryItems((prev) => (append ? [...prev, ...normalizedData] : normalizedData));
        setHistoryHasMore(normalizedData.length >= HISTORY_PAGE_LIMIT);
        setHistoryPage(page);
      } else {
        setHistoryError(data.message || 'Failed to load transaction history');
        if (!append) {
          setHistoryItems([]);
        }
        setHistoryHasMore(false);
      }
    } catch (err) {
      setHistoryError(err.message || 'Failed to load transaction history');
      if (!append) {
        setHistoryItems([]);
      }
      setHistoryHasMore(false);
    } finally {
      if (append) {
        setHistoryLoadingMore(false);
      } else {
        setHistoryLoading(false);
      }
    }
  }, [isHost, profileUser, hostProfile]);

  const loadMoreHistory = useCallback(async () => {
    if (historyLoading || historyLoadingMore || !historyHasMore || historyError) return;
    await fetchHistoryPage({ page: historyPage + 1, append: true });
  }, [fetchHistoryPage, historyHasMore, historyLoading, historyLoadingMore, historyError, historyPage]);

  useEffect(() => {
    void fetchHistoryPage({ page: 1, append: false });
  }, [fetchHistoryPage]);

  useEffect(() => {
    if (!historySentinelRef.current || historyLoading || historyLoadingMore || !historyHasMore || historyError) {
      return undefined;
    }

    const sentinelNode = historySentinelRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMoreHistory();
        }
      },
      { root: null, threshold: 0.1, rootMargin: '200px' },
    );

    observer.observe(sentinelNode);
    return () => observer.disconnect();
  }, [loadMoreHistory, historyHasMore, historyLoading, historyLoadingMore, historyError]);

  const sortedHistory = useMemo(
    () =>
      [...historyItems].sort((a, b) => {
        const da = new Date(a.createdAt || 0).getTime();
        const db = new Date(b.createdAt || 0).getTime();
        return db - da;
      }),
    [historyItems],
  );

  const getHistoryIconAndColor = (item) => {
    const { type } = item;
    const isIncome = isHost ? Number(item.payoutStatus) === 0 : !!item.isIncome;

    if (type === HISTORY_TYPE.PRIVATE_AUDIO_CALL) {
      return {
        Icon: Phone,
        bgClass: 'bg-accent-success-20',
        iconClass: 'text-accent-success',
      };
    }

    if (type === HISTORY_TYPE.PRIVATE_VIDEO_CALL) {
      return {
        Icon: Video,
        bgClass: 'bg-purple-primary-from/20',
        iconClass: 'text-purple-300',
      };
    }

    if (type === HISTORY_TYPE.CHAT_WITH_HOST) {
      return {
        Icon: MessageCircle,
        bgClass: 'bg-blue-500/20',
        iconClass: 'text-blue-300',
      };
    }

    if (
      type === HISTORY_TYPE.GIFT_IN_LIVE ||
      type === HISTORY_TYPE.GIFT_IN_VIDEO_CALL ||
      type === HISTORY_TYPE.GIFT_IN_CHAT
    ) {
      return {
        Icon: Gift,
        bgClass: 'bg-accent-gold-20',
        iconClass: 'text-accent-gold',
      };
    }

    if (isIncome) {
      return {
        Icon: ArrowDownRight,
        bgClass: 'bg-accent-success-20',
        iconClass: 'text-accent-success',
      };
    }

    return {
      Icon: ArrowUpRight,
      bgClass: 'bg-accent-error-20',
      iconClass: 'text-accent-error',
    };
  };

  const getHistoryAmountMeta = (item) => {
    if (isHost) {
      const amount = Number(item.hostCoin || 0);
      const isIncoming = Number(item.payoutStatus) === 0;
      return {
        label: `${isIncoming ? '+' : '-'}${amount} ${t('coins')}`,
        isIncoming,
      };
    }

    const amount = Number(item.userCoin || 0);
    const isIncoming = !!item.isIncome;
    const sign = isIncoming ? '+' : amount > 0 ? '-' : '';
    return {
      label: `${sign}${amount} ${t('coins')}`,
      isIncoming,
    };
  };

  const getHistorySubtitle = (item) => {
    const dateLabel = formatDateTime(item.createdAt);
    const senderName = item.senderName || '';

    if (isHost) {
      switch (item.type) {
        case HISTORY_TYPE.PRIVATE_AUDIO_CALL:
        case HISTORY_TYPE.PRIVATE_VIDEO_CALL:
          return senderName ? `${dateLabel} • ${senderName}` : dateLabel;
        case HISTORY_TYPE.GIFT_IN_CHAT:
          return senderName ? `${dateLabel} • Gift from ${senderName}` : dateLabel;
        case HISTORY_TYPE.CHAT_WITH_HOST:
          return senderName ? `${dateLabel} • Chat by ${senderName}` : dateLabel;
        case HISTORY_TYPE.WITHDRAW_BY_HOST:
          return dateLabel;
        default:
          return senderName ? `${dateLabel} • ${senderName}` : dateLabel;
      }
    }

    switch (item.type) {
      case HISTORY_TYPE.CHAT_WITH_HOST: {
        const receiver = item.receiverName || '';
        if (receiver) {
          return `${dateLabel} • Chat with ${receiver}`;
        }
        return dateLabel;
      }
      case HISTORY_TYPE.GIFT_IN_LIVE:
      case HISTORY_TYPE.GIFT_IN_VIDEO_CALL:
      case HISTORY_TYPE.GIFT_IN_CHAT: {
        const receiver = item.receiverName || '';
        if (receiver) {
          return `${dateLabel} • To ${receiver}`;
        }
        return dateLabel;
      }
      default:
        return dateLabel;
    }
  };

  const selectedPlan = useMemo(
    () => coinPlans.find((plan) => plan._id === selectedPlanId) || null,
    [coinPlans, selectedPlanId],
  );

  const handlePlanSelect = (planId) => {
    setSelectedPlanId(planId);
    setSelectedPaymentMethod(null);
    setPaymentError(null);
    setShowPaymentModal(true);
  };

  const resolveUserPayload = useCallback(() => {
    const fullName =
      profileUser?.name ||
      [profileUser?.firstName, profileUser?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      `${process.env.NEXT_PUBLIC_PROJECT_NAME} User`;

    return {
      name: fullName,
      email: profileUser?.email || 'test@example.com',
      phone:
        profileUser?.phone ||
        profileUser?.phoneNumber ||
        '',
    };
  }, [profileUser]);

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
      const { amountMajorNumber } = normalizeMajorAmount(selectedPlan.price);
      const gatewayApiMap = {
        razorpay: '/api/payments/razorpay/create-order',
        stripe: '/api/payments/stripe/create-session',
        cashfree: '/api/payments/cashfree/create-order',
      };
      const paymentResponse = await startPayment({
        gateway: selectedPaymentMethod, // 'stripe'
        amount: amountMajorNumber, // amount
        currency: selectedGatewayCurrency.code, // setting mathi currency code
        credentials: gatewayCredentials,
        customer: resolveUserPayload(),
        apiUrl: gatewayApiMap[selectedPaymentMethod],
        metadata: {
          planId: selectedPlan._id,
          planType: 'coinPlan',
          coins: selectedPlan.coins,
        },
      });

      if (selectedPaymentMethod === 'stripe') {
        return;
      }

      if (!paymentResponse?.success) {
        throw new Error(paymentResponse?.message || 'Payment failed');
      }

      

      const historyData =
        await recordPurchaseHistory({
          coinPlanId:
            selectedPlan._id,

          paymentGateway:
            selectedPaymentMethod,
        });
      setSnackbar({
        open: true,
        type: 'success',
        message:
          historyData.message || 'Coin plan purchased successfully.',
      });

      setShowPaymentModal(false);
      setSelectedPlanId(null);
      setSelectedPaymentMethod(null);
      dispatch(fetchUserProfile());
      await fetchHistoryPage({ page: 1, append: false });
    } catch (err) {
      console.error(err);
      setPaymentError(
        err?.response?.data?.message ||
        err.message ||
        'Failed to process payment',
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6 overflow-x-hidden">
      {/* Header - Desktop only */}
      <div className="mb-4 lg:mb-5 hidden lg:block">
        <h1 className="mb-1">{t('wallet')}</h1>
        <p className="text-sm text-foreground-secondary">{t('manage_your_coins_and_transations')}</p>
      </div>

      <div className="space-y-4 lg:space-y-5">
        {/* Balance Card */}
        <div className="gradient-purple rounded-2xl p-5 lg:p-6 relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-3 text-white">
              <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-full flex items-center justify-center">
                <Image src="/images/coinIcon.png" alt={t('coins')} fill className="h-full w-full object-cover static!" />
                {/* <Coins className="w-5 h-5 lg:w-6 lg:h-6" /> */}
              </div>
              <div>
                <p className="text-xs text-white/80">{t('available_coins')}</p>
                {/* <p className="text-xs text-white/80">Available Balance</p> */}
                <h2 className="text-3xl lg:text-4xl font-bold">
                  {Number(coinBalance || 0).toLocaleString()}
                </h2>
              </div>
            </div>
            {/* <p className="text-xs text-white/80">{t('coins')}</p> */}
          </div>
          <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
        </div>


        {/* Recharge Packages */}
        {!isHost && <div className="glass rounded-2xl p-4 lg:p-5 border border-card-border">
          <div className="flex items-center justify-between mb-3 lg:mb-4 text-white">
            <h2 className="text-base lg:text-lg font-bold">{t('recharge_packages')}</h2>
            {plansLoading && (
              <span className="text-xs text-foreground-muted">{t('loading_plans')}</span>
            )}
          </div>

          {plansError && !plansLoading ? (
            <div className="rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error mb-3 text-white">
              {plansError}
            </div>
          ) : null}

          {plansLoading ? (
            <RechargePlansSkeleton />
          ) : !plansError && coinPlans.length === 0 ? (
            <p className="text-sm text-foreground-secondary">{t('no_coin_packages_available')}</p>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
              {coinPlans.map((plan) => {
                const hasBonus = Number(plan.bonusCoins || 0) > 0;
                const isPremium = !!plan.isFeatured;

                return (
                  <button
                    type="button"
                    key={plan._id}
                    onClick={() => handlePlanSelect(plan._id)}
                    className={`relative rounded-2xl p-6 text-center transition-all hover:scale-105 overflow-hidden cursor-pointer ${isPremium
                      ? 'bg-linear-to-br from-amber-200 via-yellow-100 to-amber-300'
                      : 'bg-linear-to-br from-purple-600 via-purple-500 to-fuchsia-600'
                      } ${selectedPlanId === plan._id ? 'ring-4 ring-white' : ''}`}
                  >
                    {/* VIP Bonus Ribbon - Top Left */}
                    {hasBonus && (
                      <div className="absolute -left-8 top-3 w-32 bg-linear-to-r from-purple-700 to-purple-600 text-white text-[9px] font-bold py-1 px-8 -rotate-45 shadow-lg">
                        {t('bonus')} +{plan.bonusCoins}
                      </div>
                    )}

                    {/* Premium Ribbon - Top Right */}
                    {isPremium && (
                      <div className="absolute -right-8 top-3 w-32 bg-linear-to-r from-amber-800 to-amber-700 text-white text-[9px] font-bold py-1 px-8 rotate-45 shadow-lg">
                        {t('featured')}
                      </div>
                    )}

                    {/* Decorative Sparkles */}
                    {!isPremium && (
                      <>
                        <div className="absolute top-4 left-4 text-yellow-300">
                          <Sparkles className="w-3 h-3" />
                        </div>
                        <div className="absolute bottom-20 right-3 text-yellow-300">
                          <Sparkles className="w-2 h-2" />
                        </div>
                      </>
                    )}

                    {/* Coin Icon with Layered Gradient */}
                    <div className="relative w-16 h-16 mx-auto mb-3 flex items-center justify-center">
                      <Image src="/images/coinIcon.png" alt={t('coins')} fill className="h-full w-full object-cover static!" />
                      {/* <div className="absolute inset-0 bg-gradient-to-br from-yellow-400 to-amber-500 rounded-full"></div>
                      <div className="absolute inset-1 bg-gradient-to-br from-amber-400 to-yellow-600 rounded-full"></div>
                      <Star className="relative w-8 h-8 text-yellow-100 z-10 fill-yellow-100" /> */}
                    </div>

                    {/* Coin Amount */}
                    <div className="mb-1">
                      <span
                        className={`font-bold text-lg ${isPremium ? 'text-amber-900' : 'text-white'
                          }`}
                      >
                        {plan.coins} {t('coins')}
                      </span>
                    </div>

                    {(plan.isPopular || plan.popular || isPremium) && (
                      <div className="mb-3">
                        <span
                          className={`text-xs ${isPremium ? 'text-amber-900' : 'text-white'}`}
                        >
                          ({t('popular_plan')})
                        </span>
                      </div>
                    )}


                    {/* Price Button */}
                    <div
                      className={`px-5 rounded-full py-1.5 mt-3 ${isPremium
                        ? 'bg-linear-to-r from-amber-900 to-amber-800'
                        : 'bg-white'
                        }`}
                    >
                      <span
                        className={`font-bold text-sm  ${isPremium ? 'text-white' : 'text-orange-500'
                          }`}
                      >
                        {currencySymbol} {Number(plan.price || 0).toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>}


        {/* Transaction History */}
        <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
          <div className="flex items-center justify-between mb-3 md:mb-4">
            <h2 className="text-lg md:text-xl font-bold text-white">{t('transaction_history')}</h2>
            {(historyLoading || historyLoadingMore) && (
              <span className="text-xs text-foreground-muted">{t('loading')}</span>
            )}
          </div>

          {historyError && !historyLoading && (
            <div className="rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error mb-3 text-white">
              {historyError}
            </div>
          )}

          {historyLoading ? (
            <TransactionHistorySkeleton />
          ) : !historyError && sortedHistory.length === 0 ? (
            <p className="text-sm text-foreground-secondary">
              {t('no_transactions_found_yet')}
            </p>
          ) : (
            <div className="grid gap-2 md:gap-3">
              {sortedHistory.map((item) => {
                const { Icon, bgClass, iconClass } = getHistoryIconAndColor(item);
                const amountMeta = getHistoryAmountMeta(item);
                const subtitle = getHistorySubtitle(item);
                const hostSenderImage = item.senderImage || '';
                const hostSenderName = item.senderName || '';
                const receiverImage = item.receiverImage || '';
                const receiverName = item.receiverName || '';
                const receiverUniqueId = item.receiverUniqueId || '';

                return (
                  <div
                    key={item._id}
                    className="glass rounded-2xl p-3 md:p-4 flex items-center justify-between border border-card-border hover:border-purple-primary-from/30 transition-all"
                  >
                    <div className="flex items-center gap-2 md:gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center ${bgClass}`}
                      >
                        <Icon className={`w-4 h-4 md:w-5 md:h-5 ${iconClass}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm md:text-base text-white">
                          {item.typeDescription || t('transaction')}
                        </p>
                        {subtitle && (
                          <p className="text-xs md:text-sm text-foreground-muted">
                            {subtitle}
                          </p>
                        )}
                        {isHost && hostSenderName && (
                          <div className="mt-1 flex items-center gap-2 min-w-0">
                            <ImageWithFallback
                              src={buildImageUrl(hostSenderImage)}
                              alt={hostSenderName}
                              width={18}
                              height={18}
                              className="w-[18px] h-[18px] rounded-full object-cover"
                            />
                            <p className="text-xs text-foreground-muted truncate">
                              {hostSenderName}
                            </p>
                          </div>
                        )}
                        {!isHost && receiverName && (
                          <div className="mt-1 flex items-center gap-2 min-w-0">
                            <ImageWithFallback
                              src={buildImageUrl(receiverImage)}
                              alt={receiverName}
                              width={18}
                              height={18}
                              className="w-[18px] h-[18px] rounded-full object-cover"
                            />
                            <p className="text-xs text-foreground-muted truncate">
                              {receiverName}
                              {receiverUniqueId ? ` (${receiverUniqueId})` : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-semibold text-sm md:text-base ${isHost
                          ? amountMeta.isIncoming
                            ? 'text-accent-success'
                            : 'text-accent-error'
                          : amountMeta.isIncoming
                            ? 'text-accent-success'
                            : 'text-accent-error'
                          }`}
                      >
                        {amountMeta.label}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {!historyLoading && !historyError && sortedHistory.length > 0 && (
            <div ref={historySentinelRef} className="h-1 w-full" aria-hidden="true" />
          )}
          {historyLoadingMore && (
            <p className="text-xs text-foreground-muted pt-3 text-center">{t('loading')}</p>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && selectedPlan && (
        <div className="fixed inset-0 bg-linear-to-br from-[#1A0033] via-purple-900/95 to-[#1A0033] backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl p-6 md:p-8 w-full max-w-[700px] border border-purple-500/30 shadow-2xl shadow-purple-500/20 max-h-[90vh] overflow-y-auto text-white">
            {/* Header */}
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <h2 className="text-xl md:text-2xl font-bold">{t('complete_payment')}</h2>
              <button
                type="button"
                className="text-foreground-muted hover:text-white transition-colors cursor-pointer"
                onClick={() => {
                  setShowPaymentModal(false);
                  setSelectedPlanId(null);
                  setSelectedPaymentMethod(null);
                  setPaymentError(null);
                }}
              >
                {/* <span className="sr-only">Close</span>
                × */}
                <X className="w-5 h-5 md:w-6 md:h-6" />
              </button>
            </div>

            {/* Selected Package */}
            <div className="glass-2 rounded-2xl p-3 md:p-4 mb-4 md:mb-6 border border-purple-500/30">
              <p className="text-xs md:text-sm text-foreground-muted mb-2">
                {t('selected_package')}
              </p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 md:gap-3">
                  <Image src="/images/coinIcon.png" alt={t('coins')} width={24} height={24} />
                  <div>
                    <p className="text-lg md:text-xl font-bold">
                      {Number(selectedPlan.coins || 0).toLocaleString()} {t('coins')}
                    </p>
                    {Number(selectedPlan.bonusCoins || 0) > 0 && (
                      <p className="text-xs md:text-sm text-accent-success">
                        +{selectedPlan.bonusCoins} {t('bonus')}
                      </p>
                    )}
                  </div>
                </div>
                <p className="text-xl md:text-2xl font-bold text-amber-400">
                  {currencySymbol} {Number(selectedPlan.price || 0).toFixed(2)}
                </p>
              </div>
            </div>

            {/* Payment Methods */}
            <div className="mb-4 md:mb-6">
              <h3 className="font-semibold mb-3 text-sm md:text-base">
                {t('select_payment_method')}
              </h3>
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

            {/* Proceed Button */}
            <GradientButton
              className="w-full cursor-pointer"
              size="lg"
              onClick={handleCompletePayment}
              disabled={!selectedPaymentMethod || processing || enabledGateways.length === 0}
            >
              {processing ? t('processing_payment') : t('proceed_to_payment')}
            </GradientButton>

            <p className="text-[10px] md:text-xs text-center text-foreground-muted mt-3 md:mt-4">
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

      <style jsx global>{`
        @keyframes ${process.env.NEXT_PUBLIC_PROJECT_NAME}Shimmer {
          0% {
            transform: translateX(-120%);
          }
          100% {
            transform: translateX(120%);
          }
        }

        .shimmer__highlight {
          background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0) 0%,
            rgba(255, 255, 255, 0.14) 45%,
            rgba(255, 255, 255, 0.22) 55%,
            rgba(255, 255, 255, 0) 100%
          );
          transform: translateX(-120%);
          animation: ${process.env.NEXT_PUBLIC_PROJECT_NAME}Shimmer 1.35s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .shimmer__highlight {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
};

export default WalletPage;
