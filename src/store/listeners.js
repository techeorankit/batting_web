import { createListenerMiddleware } from '@reduxjs/toolkit';
import { fetchUserProfile, clearUserProfile } from '@/store/slices/userProfileSlice';
import { setUser, logout } from '@/store/slices/authSlice';
import { clearHostProfile } from '@/store/slices/hostProfileSlice';
import { clearNotifications } from '@/store/slices/notificationsSlice';
import { clearVipPrivilege } from '@/store/slices/vipPrivilegeSlice';
import { clearFollowingList } from '@/store/slices/followingListSlice';
import { clearLiveSession } from '@/store/slices/liveBroadcastSlice';
import { clearPaymentMethods } from '@/store/slices/paymentMethodsSlice';
import { resetPayoutRequests } from '@/store/slices/withdrawalSlice';
import { clearHostRequestStatus } from '@/store/slices/hostRequestSlice';

export const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  actionCreator: fetchUserProfile.fulfilled,
  effect: (action, listenerApi) => {
    const user = action.payload?.user;
    if (user && user._id) {
      listenerApi.dispatch(setUser(user));
    }
  },
});

listenerMiddleware.startListening({
  actionCreator: logout,
  effect: (_action, listenerApi) => {
    listenerApi.dispatch(clearUserProfile());
    listenerApi.dispatch(clearHostProfile());
    listenerApi.dispatch(clearNotifications());
    listenerApi.dispatch(clearVipPrivilege());
    listenerApi.dispatch(clearFollowingList());
    listenerApi.dispatch(clearLiveSession());
    listenerApi.dispatch(clearPaymentMethods());
    listenerApi.dispatch(resetPayoutRequests());
    listenerApi.dispatch(clearHostRequestStatus());
  },
});
