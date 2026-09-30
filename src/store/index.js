import { configureStore } from '@reduxjs/toolkit';
import {
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
  persistReducer,
  persistStore,
} from 'redux-persist';
import { listenerMiddleware } from './listeners';
import authReducer from './slices/authSlice';
import { authPersistConfig } from './persistConfig';
import hostsReducer from './slices/hostsSlice';
import uiReducer from './slices/uiSlice';
import giftsReducer from './slices/giftSlice';
import userProfileReducer from './slices/userProfileSlice';
import settingsReducer from './slices/settingsSlice';
import blockListReducer from './slices/blockListSlice';
import followingListReducer from './slices/followingListSlice';
import vipPrivilegeReducer from './slices/vipPrivilegeSlice';
import hostRequestReducer from './slices/hostRequestSlice';
import hostProfileReducer from './slices/hostProfileSlice';
import paymentMethodsReducer from './slices/paymentMethodsSlice';
import withdrawalReducer from './slices/withdrawalSlice';
import translationReducer from './slices/translationSlice';
import liveBroadcastReducer from './slices/liveBroadcastSlice';
import notificationsReducer from './slices/notificationsSlice';
import reportReducer from './slices/reportSlice';

const persistedAuthReducer = persistReducer(authPersistConfig, authReducer);

export const store = configureStore({
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }).prepend(listenerMiddleware.middleware),
  reducer: {
    auth: persistedAuthReducer,
    hosts: hostsReducer,
    ui: uiReducer,
    gifts: giftsReducer,
    userProfile: userProfileReducer,
    hostRequest: hostRequestReducer,
    hostProfile: hostProfileReducer,
    settings: settingsReducer,
    blockList: blockListReducer,
    followingList: followingListReducer,
    vipPrivilege: vipPrivilegeReducer,
    paymentMethods: paymentMethodsReducer,
    withdrawal: withdrawalReducer,
    translation: translationReducer,
    liveBroadcast: liveBroadcastReducer,
    notifications: notificationsReducer,
    report: reportReducer,
  },
});

export const persistor = persistStore(store);
