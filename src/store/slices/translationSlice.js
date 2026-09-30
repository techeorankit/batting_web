import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import httpClient from '@/lib/httpClient';
import { loadTranslationCache, saveTranslationCache } from '@/lib/translationStorage';

const MODULE = 'web';
const DEFAULT_LIMIT = 10;

function normaliseLanguageDoc(doc) {
  if (!doc) return null;
  return {
    _id: doc._id,
    languageTitle: doc.languageTitle,
    languageCode: doc.languageCode,
    localLanguageTitle: doc.localLanguageTitle,
    languageIcon: doc.languageIcon,
    errorCount: doc.errorCount,
    isActive: doc.isActive,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function getDefaultLanguageCode(languages) {
  const list = Array.isArray(languages) ? languages : [];
  const def = list.find((l) => l?.isDefault === true && l?.languageCode);
  if (def?.languageCode) return String(def.languageCode);
  const first = list.find((l) => l?.languageCode);
  return first?.languageCode ? String(first.languageCode) : null;
}

export const fetchActiveLanguages = createAsyncThunk(
  'translation/fetchActiveLanguages',
  async ({ start = 1, limit = DEFAULT_LIMIT } = {}, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/translation/getAllActiveLanguages', {
        params: { start, limit },
      });
      const docs = Array.isArray(res.data?.docs) ? res.data.docs.map(normaliseLanguageDoc).filter(Boolean) : [];
      const total = Number(res.data?.total || 0);
      return { docs, total, start: Number(start) || 1, limit: Number(limit) || DEFAULT_LIMIT };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load languages',
      );
    }
  },
);

export const fetchLatestTranslationsVersion = createAsyncThunk(
  'translation/fetchLatestTranslationsVersion',
  async (_, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/translation/getLatestVersionOfTranslations');
      const v = res.data?.data ?? res.data?.version ?? res.data;
      return v != null ? String(v) : null;
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load translations version',
      );
    }
  },
);

export const fetchTranslations = createAsyncThunk(
  'translation/fetchTranslations',
  async ({ languageCode, module = MODULE } = {}, { rejectWithValue }) => {
    try {
      const res = await httpClient.get('/api/client/translation/getSingleLanguageTranslations', {
        params: { languageCode, module },
      });
      const translations = res.data?.doc?.translations || {};
      const version = res.data?.version ?? res.data?.doc?.version;
      return {
        languageCode: languageCode != null ? String(languageCode) : null,
        module,
        translations,
        version: version != null ? String(version) : null,
      };
    } catch (err) {
      return rejectWithValue(
        err?.response?.data?.message || err.message || 'Failed to load translations',
      );
    }
  },
);

export const bootstrapTranslations = createAsyncThunk(
  'translation/bootstrapTranslations',
  async (_, { dispatch, getState }) => {
    const cached = loadTranslationCache() || {};

    if (cached.selectedLanguageCode) {
      dispatch(translationSlice.actions.setSelectedLanguage(String(cached.selectedLanguageCode)));
    }

    if (cached.translationsByLanguageCode && typeof cached.translationsByLanguageCode === 'object') {
      dispatch(
        translationSlice.actions.hydrateCachedTranslations({
          translationsByLanguageCode: cached.translationsByLanguageCode,
          cachedVersion: cached.translationsVersion != null ? String(cached.translationsVersion) : null,
        }),
      );
    }

    const latestVersionAction = await dispatch(fetchLatestTranslationsVersion());
    const latestVersion = latestVersionAction.payload != null ? String(latestVersionAction.payload) : null;

    const state = getState();
    const selectedLanguageCode = state.translation?.selectedLanguageCode || null;
    const cachedVersion = state.translation?.translationsVersion || null;

    // New user (no selected language): fetch languages, choose default, fetch translations.
    if (!selectedLanguageCode) {
      const langsAction = await dispatch(fetchActiveLanguages({ start: 1, limit: DEFAULT_LIMIT }));
      const docs = langsAction.payload?.docs || [];
      const defaultCode = getDefaultLanguageCode(docs);
      if (defaultCode) {
        dispatch(translationSlice.actions.setSelectedLanguage(defaultCode));
        await dispatch(fetchTranslations({ languageCode: defaultCode, module: MODULE }));
      }
      if (latestVersion) {
        dispatch(translationSlice.actions.setTranslationsVersion(latestVersion));
        saveTranslationCache({ translationsVersion: latestVersion });
      }
      return { selectedLanguageCode: defaultCode, version: latestVersion };
    }

    // Returning user: if version changed, refetch selected language translations.
    if (latestVersion && cachedVersion && latestVersion !== cachedVersion) {
      await dispatch(fetchTranslations({ languageCode: selectedLanguageCode, module: MODULE }));
      dispatch(translationSlice.actions.setTranslationsVersion(latestVersion));
      saveTranslationCache({ translationsVersion: latestVersion });
      return { selectedLanguageCode, version: latestVersion, updated: true };
    }

    // If no cached translations for selected language, ensure we have them.
    const haveSelectedTranslations =
      !!state.translation?.translationsByLanguageCode?.[selectedLanguageCode];
    if (!haveSelectedTranslations) {
      await dispatch(fetchTranslations({ languageCode: selectedLanguageCode, module: MODULE }));
    }

    if (latestVersion && !cachedVersion) {
      dispatch(translationSlice.actions.setTranslationsVersion(latestVersion));
      saveTranslationCache({ translationsVersion: latestVersion });
    }

    return { selectedLanguageCode, version: latestVersion, updated: false };
  },
);

const initialState = {
  // Languages dropdown (paginated)
  languages: [],
  totalLanguages: 0,
  start: 1,
  limit: DEFAULT_LIMIT,
  loadingLanguages: false,
  loadingLanguagesMore: false,
  languagesError: null,

  // Selection + translations cache
  selectedLanguageCode: null,
  translationsByLanguageCode: {},
  translationsVersion: null,
  loadingTranslations: false,
  translationsError: null,

  // Bootstrap
  bootstrapLoading: false,
  bootstrapDone: false,
};

export const translationSlice = createSlice({
  name: 'translation',
  initialState,
  reducers: {
    setSelectedLanguage(state, action) {
      state.selectedLanguageCode = action.payload != null ? String(action.payload) : null;
      state.translationsError = null;
      saveTranslationCache({ selectedLanguageCode: state.selectedLanguageCode });
    },
    hydrateCachedTranslations(state, action) {
      const next = action.payload?.translationsByLanguageCode;
      if (next && typeof next === 'object') {
        state.translationsByLanguageCode = next;
      }
      if (action.payload?.cachedVersion != null) {
        state.translationsVersion = String(action.payload.cachedVersion);
      }
    },
    setTranslationsVersion(state, action) {
      state.translationsVersion = action.payload != null ? String(action.payload) : null;
    },
    clearLanguages(state) {
      state.languages = [];
      state.totalLanguages = 0;
      state.start = 1;
      state.languagesError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveLanguages.pending, (state, action) => {
        const start = Number(action.meta?.arg?.start || 1);
        if (start > 1) state.loadingLanguagesMore = true;
        else state.loadingLanguages = true;
        state.languagesError = null;
      })
      .addCase(fetchActiveLanguages.fulfilled, (state, action) => {
        const { docs, total, start, limit } = action.payload || {};
        const incoming = Array.isArray(docs) ? docs : [];
        const s = Number(start || 1);

        state.totalLanguages = Number(total || 0);
        state.start = s;
        state.limit = Number(limit || DEFAULT_LIMIT);
        state.loadingLanguages = false;
        state.loadingLanguagesMore = false;
        state.languagesError = null;

        if (s > 1) {
          const existingCodes = new Set((state.languages || []).map((l) => l?.languageCode));
          const merged = [...(state.languages || [])];
          incoming.forEach((l) => {
            if (!l?.languageCode) return;
            if (existingCodes.has(l.languageCode)) return;
            merged.push(l);
            existingCodes.add(l.languageCode);
          });
          state.languages = merged;
        } else {
          state.languages = incoming;
        }
      })
      .addCase(fetchActiveLanguages.rejected, (state, action) => {
        state.loadingLanguages = false;
        state.loadingLanguagesMore = false;
        state.languagesError = action.payload || action.error?.message || 'Failed to load languages';
      })
      .addCase(fetchTranslations.pending, (state) => {
        state.loadingTranslations = true;
        state.translationsError = null;
      })
      .addCase(fetchTranslations.fulfilled, (state, action) => {
        state.loadingTranslations = false;
        state.translationsError = null;
        const { languageCode, translations, version } = action.payload || {};
        if (languageCode) {
          state.translationsByLanguageCode[languageCode] = translations || {};
          saveTranslationCache({
            translationsByLanguageCode: state.translationsByLanguageCode,
          });
        }
        if (version != null) {
          state.translationsVersion = String(version);
          saveTranslationCache({ translationsVersion: String(version) });
        }
      })
      .addCase(fetchTranslations.rejected, (state, action) => {
        state.loadingTranslations = false;
        state.translationsError = action.payload || action.error?.message || 'Failed to load translations';
      })
      .addCase(bootstrapTranslations.pending, (state) => {
        state.bootstrapLoading = true;
        state.bootstrapDone = false;
      })
      .addCase(bootstrapTranslations.fulfilled, (state) => {
        state.bootstrapLoading = false;
        state.bootstrapDone = true;
      })
      .addCase(bootstrapTranslations.rejected, (state) => {
        state.bootstrapLoading = false;
        state.bootstrapDone = true;
      });
  },
});

export const { setSelectedLanguage, hydrateCachedTranslations, setTranslationsVersion, clearLanguages } =
  translationSlice.actions;

export default translationSlice.reducer;

