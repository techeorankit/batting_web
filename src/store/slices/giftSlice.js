import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';

export const fetchGiftCategories = createAsyncThunk(
  'gifts/fetchGiftCategories',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/giftCategory/listGiftCategories');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load gift categories');
    }
  },
);

export const fetchGiftsByCategory = createAsyncThunk(
  'gifts/fetchGiftsByCategory',
  async (giftCategoryId, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/gift/fetchGiftList', {
        params: { giftCategoryId },
      });
      return {
        giftCategoryId,
        gifts: Array.isArray(res.data?.data) ? res.data.data : [],
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load gifts');
    }
  },
);

const initialState = {
  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  activeCategoryId: null,
  giftsByCategory: {}, // { [categoryId]: Gift[] }
  giftsLoadingByCategory: {}, // { [categoryId]: boolean }
  giftsErrorByCategory: {}, // { [categoryId]: string | null }
};

const giftSlice = createSlice({
  name: 'gifts',
  initialState,
  reducers: {
    setActiveCategory(state, action) {
      state.activeCategoryId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchGiftCategories.pending, (state) => {
        state.categoriesLoading = true;
        state.categoriesError = null;
      })
      .addCase(fetchGiftCategories.fulfilled, (state, action) => {
        state.categoriesLoading = false;
        state.categoriesError = null;
        state.categories = action.payload;
        if (!state.activeCategoryId && state.categories.length > 0) {
          state.activeCategoryId = state.categories[0]._id;
        }
      })
      .addCase(fetchGiftCategories.rejected, (state, action) => {
        state.categoriesLoading = false;
        state.categoriesError =
          action.payload || action.error?.message || 'Failed to load gift categories';
      })
      .addCase(fetchGiftsByCategory.pending, (state, action) => {
        const id = action.meta?.arg;
        if (!id) return;
        state.giftsLoadingByCategory[id] = true;
        state.giftsErrorByCategory[id] = null;
      })
      .addCase(fetchGiftsByCategory.fulfilled, (state, action) => {
        const { giftCategoryId, gifts } = action.payload;
        state.giftsLoadingByCategory[giftCategoryId] = false;
        state.giftsErrorByCategory[giftCategoryId] = null;
        state.giftsByCategory[giftCategoryId] = gifts;
      })
      .addCase(fetchGiftsByCategory.rejected, (state, action) => {
        const id = action.meta?.arg;
        if (!id) return;
        state.giftsLoadingByCategory[id] = false;
        state.giftsErrorByCategory[id] =
          action.payload || action.error?.message || 'Failed to load gifts';
      });
  },
});

export const { setActiveCategory } = giftSlice.actions;
export default giftSlice.reducer;

