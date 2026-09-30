'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { X, ArrowRight, CalendarClock, Coins, CreditCard } from 'lucide-react';
import { GradientButton } from '@/components/GradientButton';
import DatePickerField from '@/components/DatePickerField';
import { buildImageUrl, handleImageError } from '@/lib/api';
import { fetchActivePaymentMethods } from '@/store/slices/paymentMethodsSlice';
import {
  clearWithdrawalSubmitState,
  listPayoutRequests,
  resetPayoutRequests,
  submitWithdrawalRequest,
} from '@/store/slices/withdrawalSlice';
import { useT } from '@/lib/translate';

function normalizeMethodFields(method) {
  const raw = Array.isArray(method?.details) ? method.details : [];
  const out = [];
  raw.forEach((item) => {
    const txt = (item ?? '').toString();
    txt
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((label) => out.push(label));
  });
  return Array.from(new Set(out));
}

const StatusSelect = ({ value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const items = useMemo(
    () => [
      { value: 1, label: 'Pending' },
      { value: 2, label: 'Approved' },
      { value: 3, label: 'Rejected' },
    ],
    [],
  );

  const selected = items.find((i) => i.value === value) || items[0];

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="w-full h-10 px-3 rounded-xl border border-white/10 bg-white/5 text-white flex items-center justify-between cursor-pointer disabled:opacity-60"
      >
        <span className="text-sm">{selected?.label}</span>
        <ArrowRight className="h-4 w-4 rotate-90 text-white/60" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[60] cursor-pointer"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute z-[70] mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-[#1A0033] shadow-[0_12px_48px_rgba(0,0,0,0.8)]">
            <div className="p-1 space-y-1">
              {items.map((it) => (
                <button
                  key={it.value}
                  type="button"
                  onClick={() => {
                    onChange(it.value);
                    setOpen(false);
                  }}
                  className={`w-full cursor-pointer flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/10 ${
                    value === it.value ? 'bg-white/10 text-white' : 'text-white/90'
                  }`}
                >
                  <span>{it.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

const PAYOUT_STATUS_META = {
  1: {
    label: 'Pending',
    pill: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
    dot: 'bg-amber-400',
  },
  2: {
    label: 'Approved',
    pill: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
    dot: 'bg-emerald-400',
  },
  3: {
    label: 'Rejected',
    pill: 'bg-rose-500/15 text-rose-200 border-rose-400/30',
    dot: 'bg-rose-400',
  },
};

function payoutStatusMeta(status) {
  return (
    PAYOUT_STATUS_META[status] || {
      label: 'Unknown',
      pill: 'bg-white/10 text-white/80 border-white/15',
      dot: 'bg-white/50',
    }
  );
}

export default function WithdrawPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();

  const isHost = useSelector((s) => s.userProfile.isHost);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const hostProfile = useSelector((s) => s.hostProfile?.host || null);
  const appSettings = useSelector((s) => s.settings.appSettings);

  const methods = useSelector((s) => s.paymentMethods.methods);
  const methodsLoading = useSelector((s) => s.paymentMethods.loading);
  const methodsError = useSelector((s) => s.paymentMethods.error);

  const payoutLoading = useSelector((s) => s.withdrawal.loading);
  const payoutLoadingMore = useSelector((s) => s.withdrawal.loadingMore);
  const payoutError = useSelector((s) => s.withdrawal.error);
  const payoutHasMore = useSelector((s) => s.withdrawal.hasMore);
  const payoutPage = useSelector((s) => s.withdrawal.page);
  const payoutItems = useSelector((s) => s.withdrawal.items);
  const payoutTotal = useSelector((s) => s.withdrawal.total);

  const submitLoading = useSelector((s) => s.withdrawal.submitLoading);
  const submitError = useSelector((s) => s.withdrawal.submitError);
  const submitSuccessMessage = useSelector((s) => s.withdrawal.submitSuccessMessage);

  const hostId = hostProfile?._id;
  const availableCoins = Number(hostProfile?.coin || 0);

  const minCoinsToConvert = appSettings?.minCoinsToConvert;
  const minCoinsForHostPayout = appSettings?.minCoinsForHostPayout;
  const currency = appSettings?.currency.symbol;

  const [status, setStatus] = useState(1);
  const [startDate, setStartDate] = useState('All');
  const [endDate, setEndDate] = useState('All');
  const startDateValue = startDate === 'All' ? '' : startDate;
  const endDateValue = endDate === 'All' ? '' : endDate;

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [selectedMethodId, setSelectedMethodId] = useState('');
  const [methodOpen, setMethodOpen] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState({});
  const [coin, setCoin] = useState('');

  const sentinelRef = useRef(null);

  const selectedMethod = useMemo(() => {
    if (!selectedMethodId) return null;
    return methods.find((m) => m?._id === selectedMethodId) || null;
  }, [methods, selectedMethodId]);

  const methodFields = useMemo(
    () => normalizeMethodFields(selectedMethod),
    [selectedMethod],
  );

  const conversionLabel = useMemo(() => {
    if (!minCoinsToConvert || !currency) return '';
    return `${minCoinsToConvert} coins = 1 ${currency}`;
  }, [minCoinsToConvert, currency]);

  const coinNumber = useMemo(() => {
    const n = Number(coin);
    return Number.isFinite(n) ? n : 0;
  }, [coin]);

  const coinError = useMemo(() => {
    const min = Number(minCoinsForHostPayout || 0);
    if (!coin) return null;
    if (!Number.isFinite(Number(coin))) return 'Enter a valid coin amount.';
    if (min > 0 && coinNumber < min) {
      return `Minimum ${min} coins required.`;
    }
    if (coinNumber > availableCoins) {
      return 'Insufficient coins.';
    }
    return null;
  }, [coin, coinNumber, minCoinsForHostPayout, availableCoins]);

  const missingDetailLabels = useMemo(() => {
    return methodFields.filter((label) => {
      const val = paymentDetails?.[label];
      return !val || !String(val).trim();
    });
  }, [methodFields, paymentDetails]);

  const canSubmit = useMemo(() => {
    if (!hostId) return false;
    if (!selectedMethod) return false;
    if (!coin || coinNumber <= 0) return false;
    if (coinError) return false;
    if (missingDetailLabels.length) return false;
    return true;
  }, [hostId, selectedMethod, coin, coinNumber, coinError, missingDetailLabels.length]);

  const fetchFirstPage = useMemo(() => {
    return () => {
      if (!hostId) return;
      dispatch(resetPayoutRequests());
      dispatch(
        listPayoutRequests({
          hostId,
          status,
          startDate,
          endDate,
          start: 1,
          limit: 20,
        }),
      );
    };
  }, [dispatch, hostId, status, startDate, endDate]);

  useEffect(() => {
    if (!isHost) {
      router.push('/wallet');
      return;
    }
    dispatch(fetchActivePaymentMethods());
  }, [dispatch, isHost, router]);

  useEffect(() => {
    if (!isHost) return;
    if (!hostId) return;
    fetchFirstPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, hostId, status, startDate, endDate]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    if (!isHost) return;
    if (!hostId) return;

    const el = sentinelRef.current;
    const io = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (!first?.isIntersecting) return;
        if (payoutLoading || payoutLoadingMore) return;
        if (!payoutHasMore) return;
        dispatch(
          listPayoutRequests({
            hostId,
            status,
            startDate,
            endDate,
            start: (payoutPage || 1) + 1,
            limit: 20,
          }),
        );
      },
      { root: null, rootMargin: '200px', threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [
    dispatch,
    hostId,
    isHost,
    payoutHasMore,
    payoutLoading,
    payoutLoadingMore,
    payoutPage,
    status,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    if (!withdrawOpen) return;
    dispatch(clearWithdrawalSubmitState());
  }, [dispatch, withdrawOpen]);

  const handleOpenWithdraw = () => {
    setWithdrawOpen(true);
    setMethodOpen(false);
    setSelectedMethodId('');
    setPaymentDetails({});
    setCoin('');
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await dispatch(
        submitWithdrawalRequest({
          hostId,
          paymentGateway: selectedMethod?.name,
          paymentDetails,
          coin: coinNumber,
        }),
      ).unwrap();
      setWithdrawOpen(false);
      fetchFirstPage();
    } catch {
      // handled in slice state
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6 overflow-x-hidden">
      <div className="mb-4 lg:mb-5 hidden lg:block">
        <h1 className="mb-1">{t('withdraw')}</h1>
        <p className="text-sm text-foreground-secondary">
          {t('withdraw_your_earned_coins')}
        </p>
      </div>

      <div className="space-y-4 lg:space-y-5">
        <div className="gradient-purple rounded-2xl p-5 lg:p-6 relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-white">
              <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-full flex items-center justify-center relative">
                <Image
                  src="/images/coinIcon.png"
                  alt={t('coins')}
                  fill
                  className="h-full w-full object-cover static!"
                />
              </div>
              <div>
                <p className="text-xs text-white/80">{t('available_coins')}</p>
                <h2 className="text-3xl lg:text-4xl font-bold">
                  {Number(availableCoins || 0).toLocaleString()}
                </h2>
              </div>
            </div>

            <GradientButton
              className="cursor-pointer"
              variant="white"
              size="lg"
              onClick={handleOpenWithdraw}
              disabled={!isHost}
            >
              {t('withdraw')}
            </GradientButton>
          </div>
          <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
        </div>

        <div className="glass rounded-2xl p-4 md:p-6 border border-card-border space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg md:text-xl font-bold text-white">
                {t('payout_requests')}
              </h2>
            </div>
            {payoutLoading ? (
              <span className="text-xs text-foreground-muted">{t('loading')}</span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <p className="text-xs text-white/70">{t('status')}</p>
              <StatusSelect
                value={status}
                onChange={setStatus}
                disabled={!isHost}
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs text-white/70">{t('start_date')}</p>
              <DatePickerField
                id="withdraw-start-date"
                value={startDateValue}
                onChange={(next) => setStartDate(next || 'All')}
                max={endDateValue || undefined}
                placeholder={t('start_date')}
                className="w-full px-3 rounded-xl border border-white/10 bg-white/5 text-white text-sm cursor-pointer focus:outline-none"
                aria-label={t('start_date')}
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs text-white/70">{t('end_date')}</p>
              <DatePickerField
                id="withdraw-end-date"
                value={endDateValue}
                onChange={(next) => setEndDate(next || 'All')}
                min={startDateValue || undefined}
                placeholder={t('end_date')}
                className="w-full px-3 rounded-xl border border-white/10 bg-white/5 text-white text-sm cursor-pointer focus:outline-none"
                aria-label={t('end_date')}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStartDate('All');
                setEndDate('All');
              }}
              className="h-9 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-sm text-white/80 cursor-pointer"
            >
              All dates
            </button>
          </div>

          {payoutError ? (
            <div className="rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error text-white">
              {payoutError}
            </div>
          ) : null}

          <div className="space-y-3">
            {payoutLoading && (!payoutItems || payoutItems.length === 0) ? (
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 space-y-4 animate-pulse">
                <div className="flex justify-between gap-3">
                  <div className="h-4 w-28 rounded-lg bg-white/10" />
                  <div className="h-6 w-20 rounded-full bg-white/10" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-white/10" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-32 rounded bg-white/10" />
                    <div className="h-3 w-24 rounded bg-white/10" />
                  </div>
                </div>
                <div className="h-14 rounded-xl bg-white/10" />
              </div>
            ) : null}

            {!payoutLoading && (!payoutItems || payoutItems.length === 0) ? (
              <div className="rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                  <CreditCard className="h-7 w-7 text-white/40" />
                </div>
                <p className="text-sm font-medium text-white/90">No payout requests yet</p>
                <p className="mt-1 text-xs text-white/50 max-w-sm mx-auto">
                  Try adjusting filters, or submit a new withdrawal from the button above.
                </p>
              </div>
            ) : null}

            {payoutItems?.length > 0
              ? payoutItems.map((req) => {
                  const host = req?.hostId && typeof req.hostId === 'object' ? req.hostId : null;
                  const meta = payoutStatusMeta(req?.status);
                  const detailEntries =
                    req?.paymentDetails && typeof req.paymentDetails === 'object'
                      ? Object.entries(req.paymentDetails).filter(
                          ([, v]) => v != null && String(v).trim() !== '',
                        )
                      : [];

                  return (
                    <div
                      key={req?._id || req?.uniqueId}
                      className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.09] to-white/[0.02] p-4 md:p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] transition"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-wider text-white/45 font-medium">
                            Request ID
                          </p>
                          <p className="font-mono text-sm md:text-base text-white font-semibold truncate">
                            {req?.uniqueId || '—'}
                          </p>
                        </div>
                        <div
                          className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1 text-xs font-medium ${meta.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </div>
                      </div>

                      {host ? (
                        <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/5 bg-black/20 px-3 py-2.5">
                          <img
                            src={buildImageUrl(
                              host.image || host.profileImage || host.avatar,
                              '/images/noData.png',
                            )}
                            alt={host.name || 'Host'}
                            className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-purple-500/30"
                            onError={handleImageError}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{host.name}</p>
                            <p className="text-xs text-white/50">
                              Host ID{' '}
                              <span className="font-mono text-white/70">{host.uniqueId}</span>
                            </p>
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="flex items-center gap-3 rounded-xl bg-purple-500/10 border border-purple-400/20 px-3 py-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500/20">
                            <Coins className="h-4 w-4 text-amber-200" />
                          </div>
                          <div>
                            <p className="text-[11px] text-white/55">Coins</p>
                            <p className="text-base font-semibold tabular-nums text-white">
                              {Number(req?.coin ?? 0).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 rounded-xl bg-emerald-500/10 border border-emerald-400/15 px-3 py-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15">
                            <span className="text-sm font-bold text-emerald-200">
                              {currency || '$'}
                            </span>
                          </div>
                          <div>
                            <p className="text-[11px] text-white/55">Amount</p>
                            <p className="text-base font-semibold tabular-nums text-emerald-100">
                              {currency}
                              {Number(req?.amount ?? 0).toLocaleString(undefined, {
                                minimumFractionDigits: 0,
                                maximumFractionDigits: 2,
                              })}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.04] px-3 py-3">
                        <div className="flex items-center gap-2 text-white/80 mb-2">
                          <CreditCard className="h-4 w-4 text-white/45 shrink-0" />
                          <span className="text-sm font-medium">
                            {req?.paymentGateway || 'Payment method'}
                          </span>
                        </div>
                        {detailEntries.length ? (
                          <ul className="space-y-1.5 pl-6 border-l border-white/10 ml-1">
                            {detailEntries.map(([k, v]) => (
                              <li key={k} className="text-xs sm:text-sm">
                                <span className="text-white/50">{k}: </span>
                                <span className="text-white/90 break-all">{String(v)}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-white/45 pl-1">No payment details</p>
                        )}
                      </div>

                      <div className="mt-3 flex flex-col gap-2 text-xs text-white/55 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                          Request: {req?.requestDate || '—'}
                        </span>
                        {req?.acceptOrDeclineDate ? (
                          <span className="inline-flex items-center gap-1.5 text-white/70">
                            <span className="inline-block h-1 w-1 rounded-full bg-white/30 shrink-0" />
                            Resolved: {req.acceptOrDeclineDate}
                          </span>
                        ) : null}
                      </div>

                      {req?.reason && String(req.reason).trim() ? (
                        <div className="mt-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-100/90">
                          <span className="font-medium text-rose-200/90">Note: </span>
                          {req.reason}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              : null}
          </div>

          <div ref={sentinelRef} />
          {payoutLoadingMore ? (
            <div className="text-xs text-white/60">Loading more...</div>
          ) : null}
        </div>
      </div>

      {withdrawOpen ? (
        <div className="fixed inset-0 bg-linear-to-br from-[#1A0033] via-purple-900/95 to-[#1A0033] backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl p-6 md:p-8 w-full max-w-md border border-purple-500/30 shadow-2xl shadow-purple-500/20 max-h-[90vh] overflow-y-auto text-white">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <h2 className="text-xl md:text-2xl font-bold">Withdraw</h2>
              <button
                type="button"
                className="text-foreground-muted hover:text-white transition-colors cursor-pointer"
                onClick={() => setWithdrawOpen(false)}
              >
                <X className="w-5 h-5 md:w-6 md:h-6" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs text-white/70">Payment method</p>
                <div className="relative">
                  <button
                    type="button"
                    disabled={methodsLoading}
                    onClick={() => setMethodOpen((v) => !v)}
                    className="w-full h-10 px-3 rounded-xl border border-white/10 bg-white/5 text-white flex items-center justify-between cursor-pointer disabled:opacity-60"
                  >
                    <span className="text-sm truncate">
                      {selectedMethod?.name ||
                        (methodsLoading ? t('loading') : t('select_method'))}
                    </span>
                    <ArrowRight className="h-4 w-4 rotate-90 text-white/60" />
                  </button>

                  {methodOpen ? (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-[60] cursor-pointer"
                        onClick={() => setMethodOpen(false)}
                        aria-hidden
                      />
                      <div className="absolute z-[70] mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-[#1A0033] shadow-[0_12px_48px_rgba(0,0,0,0.8)]">
                        <div className="max-h-60 overflow-auto p-1">
                          {methods.map((m) => (
                            <button
                              key={m?._id}
                              type="button"
                              onClick={() => {
                                setSelectedMethodId(m?._id || '');
                                setPaymentDetails({});
                                setMethodOpen(false);
                              }}
                              className={`w-full cursor-pointer flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/10 ${
                                selectedMethodId === m?._id
                                  ? 'bg-white/10 text-white'
                                  : 'text-white/90'
                              }`}
                            >
                              <span className="truncate flex-1">{m?.name || 'Method'}</span>
                            </button>
                          ))}
                          {!methodsLoading && methods.length === 0 ? (
                            <div className="px-3 py-3 text-sm text-white/60">
                              {t('no_payment_methods_available')}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                {methodsError ? (
                  <div className="rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error">
                    {methodsError}
                  </div>
                ) : null}
              </div>

              {methodFields.length ? (
                <div className="space-y-3">
                  {methodFields.map((label) => (
                    <div key={label} className="space-y-1">
                      <p className="text-xs text-white/70">{label}</p>
                      <input
                        type="text"
                        value={paymentDetails?.[label] || ''}
                        onChange={(e) =>
                          setPaymentDetails((prev) => ({
                            ...(prev || {}),
                            [label]: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-white/10 bg-white/5 text-white text-sm"
                        placeholder={label}
                      />
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="space-y-1">
                <p className="text-xs text-white/70">{t('coins')}</p>
                <input
                  type="number"
                  value={coin}
                  onChange={(e) => setCoin(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-white/10 bg-white/5 text-white text-sm"
                  placeholder={t('enter_coins_to_withdraw')}
                />
                {conversionLabel ? (
                  <p className="text-xs text-white/60">{conversionLabel}</p>
                ) : null}
                {coinError ? (
                  <p className="text-xs text-accent-error">{coinError}</p>
                ) : null}
              </div>

              {submitError ? (
                <div className="rounded-xl border border-accent-error/40 bg-accent-error/10 px-3 py-2 text-xs text-accent-error">
                  {submitError}
                </div>
              ) : null}

              {submitSuccessMessage ? (
                <div className="rounded-xl border border-accent-success/40 bg-accent-success/10 px-3 py-2 text-xs text-accent-success">
                  {submitSuccessMessage}
                </div>
              ) : null}

              <GradientButton
                className="w-full cursor-pointer"
                size="lg"
                onClick={handleSubmit}
                disabled={!canSubmit || submitLoading}
              >
                {submitLoading ? t('submitting') : t('Submit withdraw request')}
              </GradientButton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

