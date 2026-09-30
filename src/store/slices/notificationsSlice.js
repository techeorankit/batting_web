import { createSlice } from '@reduxjs/toolkit';

const MAX_NOTIFICATIONS = 50;

const initialState = {
  items: [],
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (state, action) => {
      const n = action.payload;
      if (!n) return;

      const id = n.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);
      const createdAt = Number.isFinite(n.createdAt) ? n.createdAt : Date.now();

      state.items.unshift({
        id,
        title: n.title || '',
        message: n.message || '',
        imageUrl: n.imageUrl ?? null,
        url: n.url ?? null,
        createdAt,
        unread: n.unread !== false,
      });

      if (state.items.length > MAX_NOTIFICATIONS) {
        state.items.length = MAX_NOTIFICATIONS;
      }
    },
    markNotificationRead: (state, action) => {
      const id = action.payload;
      const item = state.items.find((x) => x.id === id);
      if (!item) return;
      item.unread = false;
    },
    markAllNotificationsRead: (state) => {
      state.items.forEach((x) => {
        x.unread = false;
      });
    },
    clearNotifications: (state) => {
      state.items = [];
    },
  },
});

export const {
  addNotification,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
} = notificationsSlice.actions;

export default notificationsSlice.reducer;
