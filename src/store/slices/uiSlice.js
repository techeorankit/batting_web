import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  loginModalOpen: false,
  loginRedirectPath: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    openLoginModal(state, action) {
      state.loginModalOpen = true;
      if (action.payload?.redirectPath) {
        state.loginRedirectPath = action.payload.redirectPath;
      }
    },
    closeLoginModal(state) {
      state.loginModalOpen = false;
    },
    clearLoginRedirect(state) {
      state.loginRedirectPath = null;
    },
  },
});

export const { openLoginModal, closeLoginModal, clearLoginRedirect } = uiSlice.actions;
export default uiSlice.reducer;

