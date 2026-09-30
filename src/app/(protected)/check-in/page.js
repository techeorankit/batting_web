'use client';

import { Calendar, Gift, Check } from 'lucide-react';
import { useState, useEffect } from 'react';
import { GradientButton } from '@/components/GradientButton';
import httpClient from '@/lib/httpClient';
import { useT } from '@/lib/translate';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { fetchUserProfile } from '@/store/slices/userProfileSlice';
import CheckInSuccessDialog from '@/components/check-in/CheckInSuccessDialog';

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Next calendar day check-in opens (skips Sunday). */
function getNextCheckInAvailableAt() {
  const next = new Date();
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + 1);
  while (next.getDay() === 0) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

function formatNextCheckInDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export default function CheckInPage() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [checkInData, setCheckInData] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const t = useT();
  const router = useRouter();
  const { user } = useSelector((s) => s.auth);

  useEffect(() => {
    if (user?.isHost === true) {
      router.back();
    }
  }, [user, router]);

  // Get current day of week (Monday = 1, Tuesday = 2, ..., Saturday = 6)
  const getCurrentCheckInDay = () => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    // Convert to check-in day: Monday = 1, Tuesday = 2, ..., Saturday = 6
    // If Sunday (0), return null or handle appropriately
    if (dayOfWeek === 0) {
      // Sunday - no check-in available, return null
      return null;
    }
    return dayOfWeek; // Monday=1, Tuesday=2, ..., Saturday=6
  };

  // Fetch daily rewards data
  useEffect(() => {
    const fetchDailyRewards = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await httpClient.get('/api/client/dailyRewardCoin/retrieveDailyCoins');
        const data = response.data || response;

        if (data.status && data.data) {
          setCheckInData(data);
          // Check if current day is already checked in
          const currentDayNumber = getCurrentCheckInDay();
          if (currentDayNumber) {
            const todayReward = data.data.find((item) => item.day === currentDayNumber);
            if (todayReward && todayReward.isCheckIn) {
              setCheckedInToday(true);
            }
          }
        } else {
          setError(data.message || 'Failed to load daily rewards');
        }
      } catch (err) {
        setError(err.message || 'Failed to load daily rewards');
      } finally {
        setLoading(false);
      }
    };

    fetchDailyRewards();
  }, []);

  // Handle check-in
  const handleCheckIn = async () => {
    if (!checkInData || checkingIn) return;

    const currentDayNumber = getCurrentCheckInDay();
    if (!currentDayNumber) return; // No check-in on Sunday

    const todayReward = checkInData.data.find((item) => item.day === currentDayNumber);
    if (!todayReward || todayReward.isCheckIn) return;

    try {
      setCheckingIn(true);
      await httpClient.post('/api/client/dailyRewardCoin/processDailyCheckIn', null, {
        params: {
          dailyRewardCoin: todayReward.reward,
        },
      });

      // Update local state optimistically
      setCheckedInToday(true);
      setCheckInData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          data: prev.data.map((item) =>
            item.day === currentDayNumber
              ? { ...item, isCheckIn: true, checkInDate: new Date().toISOString() }
              : item
          ),
          streak: prev.streak + 1,
        };
      });

      // Refresh data to get updated state
      const response = await httpClient.get('/api/client/dailyRewardCoin/retrieveDailyCoins');
      const data = response.data || response;
      if (data.status && data.data) {
        setCheckInData(data);
        setCheckedInToday(true);
      }
      await dispatch(fetchUserProfile());

      setEarnedCoins(todayReward.reward);
      setShowSuccessDialog(true);
    } catch (err) {
      setError(err.message || 'Failed to check in');
      // Revert optimistic update
      setCheckedInToday(false);
    } finally {
      setCheckingIn(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[800px] mx-auto px-4 lg:px-6 py-4 md:py-6 pb-24 lg:pb-6 overflow-x-hidden">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="h-10 w-10 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (error && !checkInData) {
    return (
      <div className="max-w-[800px] mx-auto px-4 lg:px-6 py-4 md:py-6 pb-24 lg:pb-6 overflow-x-hidden">
        <div className="glass rounded-2xl p-6 border border-card-border text-center">
          <p className="text-red-500 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="gradient-purple text-white px-6 py-2 rounded-xl"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!checkInData || !checkInData.data) {
    return (
      <div className="max-w-[800px] mx-auto px-4 lg:px-6 py-4 md:py-6 pb-24 lg:pb-6 overflow-x-hidden">
        <div className="glass rounded-2xl p-6 border border-card-border text-center">
          <p className="text-foreground-secondary">{t('no_check_in_data_available')}</p>
        </div>
      </div>
    );
  }

  const dailyRewards = checkInData.data;
  const currentDayNumber = getCurrentCheckInDay();
  const todayReward = currentDayNumber
    ? dailyRewards.find((item) => item.day === currentDayNumber)
    : null;
  const isCheckInButtonDisabled =
    checkingIn || checkedInToday || (todayReward && todayReward.isCheckIn);
  const showNextCheckInTooltip =
    !checkingIn && (checkedInToday || (todayReward && todayReward.isCheckIn));
  const nextCheckInTooltip = showNextCheckInTooltip
    ? t('next_check_in_available_on', {
        date: formatNextCheckInDate(getNextCheckInAvailableAt()),
      })
    : '';
  const totalCheckedIn = dailyRewards.filter((item) => item.isCheckIn).length;
  const totalCoinsEarned = dailyRewards
    .filter((item) => item.isCheckIn)
    .reduce((sum, item) => sum + item.reward, 0);

  return (
    <div className="max-w-[800px] mx-auto px-4 lg:px-6 py-4 md:py-6 pb-24 lg:pb-6 overflow-x-hidden">
      {/* Header */}
      <div className="text-center mb-4 md:mb-6">
        <div className="w-12 h-12 md:w-16 md:h-16 gradient-purple rounded-2xl flex items-center justify-center mx-auto mb-3 md:mb-4">
          <Calendar className="w-6 text-white h-6 md:w-8 md:h-8" />
        </div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2 text-foreground">{t('daily_check_in')}</h1>
        <p className="text-sm md:text-base text-foreground-secondary">
          {t('check_in_every_day_to_earn_free_coins')}
        </p>
      </div>

      {/* Check-In Calendar */}
      <div className="glass rounded-2xl p-4 md:p-8 border border-card-border mb-4 md:mb-6">
        <h2 className="text-base md:text-xl font-bold mb-6 md:mb-8 text-center text-foreground">
          {t('weekly_rewards')}
        </h2>

        <div className="grid grid-cols-6 gap-2 md:gap-4 mb-6 md:mb-8">
          {dailyRewards.map((reward, index) => {
            const isToday = currentDayNumber && reward.day === currentDayNumber;
            const isChecked = reward.isCheckIn;
            const isAvailable = isToday && !isChecked;
            // A day is "lost" if it's before today and not checked in
            const isLost = currentDayNumber && reward.day < currentDayNumber && !isChecked;

            return (
              <div key={reward.day} className="flex flex-col items-center">
                {/* Day Label */}
                <p className="text-[10px] md:text-sm text-foreground-muted mb-2">
                  {weekDays[index]}
                </p>

                {/* Reward Card */}
                <div
                  className={`w-full aspect-square rounded-xl md:rounded-2xl flex flex-col items-center justify-center p-1 transition-all ${
                    isChecked
                      ? 'bg-accent-success-20 border-2 border-accent-success'
                      : isAvailable
                        ? 'gradient-purple shadow-lg shadow-purple-primary-from-30'
                        : isLost
                          ? 'glass border border-card-border opacity-50'
                          : 'glass border border-card-border'
                  }`}
                >
                  {isChecked ? (
                    <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-accent-success flex items-center justify-center">
                      <Check className="w-4 h-4 md:w-5 md:h-5 text-white" />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center">
                      <Gift
                        className={`w-5 h-5 md:w-6 md:h-6 mb-0.5 md:mb-1 ${
                          isAvailable ? 'text-white' : 'text-accent-gold'
                        }`}
                      />
                      <p
                        className={`text-[10px] md:text-sm font-bold ${
                          isAvailable ? 'text-white' : 'text-accent-gold'
                        }`}
                      >
                        +{reward.reward}
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Label */}
                <p className="text-[9px] md:text-xs text-foreground-muted mt-1.5 md:mt-2">
                  Day {reward.day}
                </p>
              </div>
            );
          })}
        </div>

        {/* Check-In Button */}
        <div className="text-center">
          {!currentDayNumber ? (
            <div className="glass rounded-xl p-6 border border-card-border">
              <p className="text-foreground-secondary mb-2">
                {t('check_in_is_not_available_on_sunday')}
              </p>
            </div>
          ) : (todayReward && !todayReward.isCheckIn) || checkedInToday ? (
            <>
              <span
                className={`relative inline-block w-full max-w-xs mx-auto ${
                  showNextCheckInTooltip ? 'group cursor-help' : ''
                }`}
              >
                <GradientButton
                  onClick={handleCheckIn}
                  disabled={isCheckInButtonDisabled}
                  className={`w-full rounded-xl md:rounded-2xl ${
                    showNextCheckInTooltip ? 'pointer-events-none' : 'cursor-pointer'
                  }`}
                  size="lg"
                  aria-describedby={showNextCheckInTooltip ? 'next-check-in-tooltip' : undefined}
                >
                  {checkingIn
                    ? t('checking_in')
                    : checkedInToday || (todayReward && todayReward.isCheckIn)
                      ? t('checked_in')
                      : `${t('check_in')} (${t('day')} ${currentDayNumber})`}
                </GradientButton>
                {showNextCheckInTooltip && (
                  <span
                    id="next-check-in-tooltip"
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-[min(280px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-white/10 bg-[#1a0a2e]/95 px-3 py-2 text-xs leading-snug text-white/90 opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 group-active:opacity-100"
                  >
                    {nextCheckInTooltip}
                    <span
                      className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-[#1a0a2e]/95"
                      aria-hidden
                    />
                  </span>
                )}
              </span>
              <p className="text-xs md:text-sm text-foreground-muted mt-3">
                {t('today_reward')}:{' '}
                <span className="text-accent-gold font-semibold">
                  +{todayReward.reward} {t('coin')}
                </span>
              </p>
            </>
          ) : todayReward && todayReward.isCheckIn ? (
            <div className="glass rounded-xl p-6 border border-card-border">
              <p className="text-foreground-secondary mb-2">
                {t('you_have_already_checked_in_today')}
              </p>
            </div>
          ) : null}
        </div>

      </div>

      {/* Info Cards */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-6 border border-card-border">
          <h3 className="font-semibold mb-2 flex items-center gap-2 text-foreground">
            <Gift className="w-5 h-5 text-accent-gold" />
            {t('check_in_streak')}
          </h3>
          <p className="text-3xl font-bold mb-1 text-foreground">
            {checkInData.streak || 0} {checkInData.streak === 1 ? t('day') : t('days')}
          </p>
          <p className="text-sm text-foreground-secondary">
            {t('keep_your_streak_going_to_earn_more_rewards')}
          </p>
        </div>

        <div className="glass rounded-2xl p-6 border border-card-border">
          <h3 className="font-semibold mb-2 flex items-center gap-2 text-foreground">
            <Calendar className="w-5 h-5 text-purple-primary-from" />
            {t('total_check_ins')}
          </h3>
          <p className="text-3xl font-bold mb-1 text-foreground">
            {totalCheckedIn} {totalCheckedIn === 1 ? t('day') : t('days')}
          </p>
          <p className="text-sm text-foreground-secondary">
            {t('you_have_earned')}{' '}
            <span className="text-accent-gold font-semibold">
              {totalCoinsEarned} {t('coin')}
            </span>{' '}
            {t('from_check_ins')}
          </p>
        </div>
      </div>

      {/* Rules */}
      <div className="glass rounded-2xl p-6 border border-card-border mt-6">
        <h3 className="font-semibold mb-3 text-foreground">{t('check_in_rules')}</h3>
        <ul className="space-y-2 text-sm text-foreground-secondary">
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-primary-from mt-2"></div>
            <span>{t('check_in_daily_to_receive_free_coins')}</span>
          </li>
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-primary-from mt-2"></div>
            <span>{t('rewards_increase_each_consecutive_day')}</span>
          </li>
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-primary-from mt-2"></div>
            <span>{t('missing_a_day_will_reset_your_streak')}</span>
          </li>
          <li className="flex items-start gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-primary-from mt-2"></div>
            <span>{t('check_in_requires_an_active_recharge_this_month')}</span>
          </li>
        </ul>
      </div>

      {error && checkInData && (
        <div className="mt-4 glass rounded-xl p-4 border border-card-border">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      <CheckInSuccessDialog
        open={showSuccessDialog}
        onOpenChange={setShowSuccessDialog}
        coins={earnedCoins}
        t={t}
      />
    </div>
  );
}
