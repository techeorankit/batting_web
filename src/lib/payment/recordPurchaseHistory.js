import httpClient from '@/lib/httpClient';

export const recordPurchaseHistory = async ({
  planType = 'coinPlan',
  planId,
  coinPlanId,
  vipPlanId,
  paymentGateway,
}) => {
  const resolvedPlanType = planType === 'vipPlan'
    ? 'vipPlan'
    : 'coinPlan';

  const resolvedPlanId = planId
    || (resolvedPlanType === 'vipPlan'
      ? vipPlanId
      : coinPlanId);

  const planParamKey = resolvedPlanType === 'vipPlan'
    ? 'vipPlanId'
    : 'coinPlanId';

  const purchaseApiPath = resolvedPlanType === 'vipPlan'
    ? '/api/client/vipPlan/purchaseVipPlan'
    : '/api/client/coinPlan/recordCoinPlanPurchase';

  if (!resolvedPlanId) {
    throw new Error('Plan ID missing');
  }

  const coinPlanPurchaseParams =
    new URLSearchParams({
      [planParamKey]: String(resolvedPlanId),

      paymentGateway: String(
        paymentGateway,
      ),
    });

  const historyRes =
    await httpClient.post(
      `${purchaseApiPath}?${coinPlanPurchaseParams.toString()}`,
    );

  const historyData =
    historyRes.data || historyRes;

  if (!historyData?.status) {
    throw new Error(
      historyData?.message ||
      'Failed to create purchase history',
    );
  }

  return historyData;
};