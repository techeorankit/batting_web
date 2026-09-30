import { createTransform } from 'redux-persist';
import storage from './persistStorage';

const USER_SAFE_KEYS = ['_id', 'uid', 'email', 'name', 'username', 'isHost', 'hostId'];

const authUserTransform = createTransform(
  (state) => {
    if (!state?.user || typeof state.user !== 'object') return state;
    const safeUser = {};
    for (const key of USER_SAFE_KEYS) {
      if (state.user[key] != null) safeUser[key] = state.user[key];
    }
    return { ...state, user: safeUser };
  },
  (state) => state,
);

export const authPersistConfig = {
  key: `${process.env.NEXT_PUBLIC_BASE_URL}-auth-v2`,
  storage,
  whitelist: ['isAuthenticated', 'loginType', 'user'],
  transforms: [authUserTransform],
};
