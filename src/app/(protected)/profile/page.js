'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUserProfile, clearUserProfile } from '@/store/slices/userProfileSlice';
import { fetchPersonalityImpressions } from '@/store/slices/hostRequestSlice';
import { fetchHostInfo, modifyHostDetails } from '@/store/slices/hostProfileSlice';
import { User as UserIcon, Mail, Calendar, MapPin, Hash, Camera, Save, X, ChevronDown, Check, Search, Smile, Copy } from 'lucide-react';
import Image from 'next/image';
import { buildFlagImageUrl, buildImageUrl } from '@/lib/api';
import { flagCdnUrl, resolveCountryIso2 } from '@/lib/countryFlags';
import Link from 'next/link';
import HostProfileSkeleton from '@/components/profile/HostProfileSkeleton';
import HostProfileHeader from '@/components/profile/HostProfileHeader';
import HostProfileAbout from '@/components/profile/HostProfileAbout';
import HostProfileRates from '@/components/profile/HostProfileRates';
import HostProfileGallery from '@/components/profile/HostProfileGallery';
import HostProfileRatesModal from '@/components/profile/HostProfileRatesModal';
import HostProfileGalleryEditor from '@/components/profile/HostProfileGalleryEditor';
import TagMultiSelect from '@/components/host-request/TagMultiSelect';
import { buildLanguageSelectOptions, resolveLanguageLabel } from '@/lib/languages';
import { useT } from '@/lib/translate';
import httpClient from '@/lib/httpClient';
import DatePickerField from '@/components/DatePickerField';

function CountryFlagImage({ iso2, fallbackUrl = '', className = '' }) {
  const code = (iso2 || '').trim().toLowerCase();
  const fromIso = code.length === 2 ? flagCdnUrl(code) : '';
  const fallback = typeof fallbackUrl === 'string' ? fallbackUrl.trim() : '';
  const fallbackSrc =
    fallback && !/^https?:\/\//i.test(fallback) ? buildFlagImageUrl(fallback, '') : fallback;
  const src = fromIso || fallbackSrc;
  if (!src) {
    return (
      <span
        className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center rounded border border-white/15 bg-white/10 text-[10px] font-medium text-white/50 ${className}`}
        aria-hidden
      >
        —
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={24}
      height={18}
      className={`inline-block h-[18px] w-6 shrink-0 rounded object-cover shadow-sm ring-1 ring-white/10 ${className}`}
      loading="lazy"
      decoding="async"
    />
  );
}

function HostOwnProfileEditor({ host, hostId }) {
  const t = useT();
  const dispatch = useDispatch();
  const impressionOptions = useSelector((s) => s.hostRequest?.personalityImpressions || []);
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState(null);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [newPhotoFiles, setNewPhotoFiles] = useState([]);
  const [existingVideos, setExistingVideos] = useState([]);
  const [videoFiles, setVideoFiles] = useState([]);
  const [ratesOpen, setRatesOpen] = useState(false);
  const [rateErrors, setRateErrors] = useState({});
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(null);
  const saving = useSelector((s) => s.hostProfile?.updateLoading === true);
  const reduxUpdateError = useSelector((s) => s.hostProfile?.updateError || null);
  const reduxUpdateSuccessMessage = useSelector((s) => s.hostProfile?.updateSuccessMessage || null);
  const appSettings = useSelector((s) => s.settings?.appSettings || null);
  const [countries, setCountries] = useState([]);
  const [languagesCatalog, setLanguagesCatalog] = useState({});
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const countrySearchInputRef = useRef(null);
  const [impressionLimitError, setImpressionLimitError] = useState(null);
  const [videosTouched, setVideosTouched] = useState(false);

  const initialRef = useRef(null);

  const splitCsvUnique = (input) => {
    const raw = Array.isArray(input) ? input.join(',') : typeof input === 'string' ? input : '';
    const parts = raw
      .split(',')
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const p of parts) {
      const key = p.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }
    return out;
  };

  const joinCsv = (arr) => (Array.isArray(arr) ? arr.map((x) => String(x || '').trim()).filter(Boolean).join(',') : '');

  const toDateInputValue = (v) => {
    if (!v) return '';
    if (typeof v !== 'string') return '';
    const t = v.trim();
    if (!t) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const d = new Date(t);
    if (Number.isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const languageOptions = useMemo(
    () => buildLanguageSelectOptions(languagesCatalog),
    [languagesCatalog],
  );

  const impressionOptionsUnique = useMemo(() => {
    const list = Array.isArray(impressionOptions) ? impressionOptions : [];
    const seen = new Set();
    const out = [];
    for (const o of list) {
      const value = o?.value ?? o?.label;
      const label = o?.label ?? o?.value;
      if (!value || !label) continue;
      const k = String(value).trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({ value: String(value), label: String(label) });
    }
    return out;
  }, [impressionOptions]);

  useEffect(() => {
    if (Array.isArray(impressionOptions) && impressionOptions.length) return;
    dispatch(fetchPersonalityImpressions());
  }, [dispatch, impressionOptions]);

  useEffect(() => {
    if (!host) return;
    initialRef.current = host;
    const photos = (Array.isArray(host?.photoGallery) ? host.photoGallery : [])
      .map((p) => (p == null ? '' : String(p)))
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => ({
        originalIndex: i,
        rawValue: p,
        isRemoved: false,
      }));
    setExistingPhotos(photos);
    setNewPhotoFiles([]);
    const videoSources = [
      ...(Array.isArray(host?.profileVideo) ? host.profileVideo : []),
      ...(Array.isArray(host?.video) ? host.video : []),
      ...(Array.isArray(host?.liveVideo) ? host.liveVideo : []),
    ]
      .map((v) => (v == null ? '' : String(v)))
      .map((v) => v.trim())
      .filter(Boolean);
    setExistingVideos(
      videoSources.map((v, i) => ({
        originalIndex: i,
        rawValue: v,
        isRemoved: false,
      })),
    );
    setVideosTouched(false);
    setValues({
      name: host?.name || host?.username || host?.hostName || '',
      bio: host?.bio || host?.about || host?.selfIntro || host?.description || '',
      dob: toDateInputValue(host?.dob || ''),
      gender: host?.gender || '',
      country: host?.country || '',
      countryFlagImage: host?.countryFlagImage || '',
      language: joinCsv(splitCsvUnique(host?.language || '')),
      impression: joinCsv(splitCsvUnique(host?.impression || '')),
      randomCallRate: host?.randomCallRate ?? '',
      randomCallFemaleRate: host?.randomCallFemaleRate ?? '',
      randomCallMaleRate: host?.randomCallMaleRate ?? '',
      chatRate: host?.chatRate ?? '',
      privateCallRate: host?.privateCallRate ?? '',
      audioCallRate: host?.audioCallRate ?? '',
    });
    setProfileImageFile(null);
    setVideoFiles([]);
    setProfileImagePreview('');
    setIsEditing(false);
    setSaveError(null);
    setSaveSuccess(null);
    setRatesOpen(false);
    setImpressionLimitError(null);
  }, [host]);

  useEffect(() => {
    return () => {
      if (profileImagePreview && typeof profileImagePreview === 'string' && profileImagePreview.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(profileImagePreview);
        } catch {
          // ignore
        }
      }
    };
  }, [profileImagePreview]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cRes, lRes] = await Promise.all([
          fetch('/countries.json', { cache: 'force-cache' }),
          fetch('/languages.json', { cache: 'force-cache' }),
        ]);
        if (!cancelled && cRes.ok) {
          const data = await cRes.json();
          if (Array.isArray(data)) setCountries(data);
        }
        if (!cancelled && lRes.ok) {
          const langData = await lRes.json();
          if (langData && typeof langData === 'object') setLanguagesCatalog(langData);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const photoPreviews = useMemo(() => {
    const urls = [];
    const toRevoke = [];
    (Array.isArray(newPhotoFiles) ? newPhotoFiles : []).forEach((f) => {
      if (!f) return;
      try {
        const u = URL.createObjectURL(f);
        urls.push(u);
        toRevoke.push(u);
      } catch {
        // ignore
      }
    });
    return { urls, toRevoke };
  }, [newPhotoFiles]);

  useEffect(() => {
    return () => {
      (photoPreviews.toRevoke || []).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, [photoPreviews]);

  const canRemoveAnyVideo = useMemo(() => {
    const existingRemaining = (Array.isArray(existingVideos) ? existingVideos : []).filter(
      (v) => v && v.isRemoved !== true,
    ).length;
    const total = existingRemaining + (Array.isArray(videoFiles) ? videoFiles.length : 0);
    return total > 1;
  }, [existingVideos, videoFiles]);

  const videoPreviews = useMemo(() => {
    const urls = [];
    const toRevoke = [];
    (Array.isArray(videoFiles) ? videoFiles : []).forEach((f) => {
      if (!f) return;
      try {
        const u = URL.createObjectURL(f);
        urls.push(u);
        toRevoke.push(u);
      } catch {
        // ignore
      }
    });
    return { urls, toRevoke };
  }, [videoFiles]);

  useEffect(() => {
    return () => {
      (videoPreviews.toRevoke || []).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, [videoPreviews]);

  const name = host?.name || host?.username || host?.hostName || 'Unknown';
  const age = host?.age ?? '';
  const country = host?.country || 'Unknown';
  const about = host?.bio || host?.about || host?.selfIntro || host?.description || '';

  const languageCodesForHeader = useMemo(() => {
    const src = isEditing && values ? values?.language : host?.language;
    if (typeof src === 'string') return src.split(',').map((l) => l.trim()).filter(Boolean);
    return Array.isArray(src) ? src : [];
  }, [isEditing, values, host]);

  const languageLabelsForHeader = useMemo(
    () => languageCodesForHeader.map((code) => resolveLanguageLabel(code, languagesCatalog)),
    [languageCodesForHeader, languagesCatalog],
  );

  const impressionsForAbout = useMemo(() => {
    const raw = isEditing && values ? values?.impression : host?.impression;
    return splitCsvUnique(raw || '');
  }, [isEditing, values, host]);

  const handleFieldChange = (k, v) => {
    setValues((prev) => ({ ...(prev || {}), [k]: v }));
  };

  const toNumberOrNull = (v) => {
    if (v == null) return null;
    const s = String(v).trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };

  const minRateMessage = (min) =>
    `Minimum ${min} coins required. Rate must be equal or greater than minimum.`;

  const minRates = useMemo(() => {
    const getMin = (key) => {
      const n = Number(appSettings?.[key]);
      return Number.isFinite(n) ? n : 0;
    };
    return {
      randomCallRate: getMin('generalRandomCallRate'),
      randomCallFemaleRate: getMin('femaleRandomCallRate'),
      randomCallMaleRate: getMin('maleRandomCallRate'),
      chatRate: getMin('chatInteractionRate'),
      audioCallRate: getMin('audioPrivateCallRate'),
      privateCallRate: getMin('videoPrivateCallRate'),
    };
  }, [appSettings]);

  const validateRates = (nextValues) => {
    const v = nextValues || values || {};
    const out = {};
    Object.entries(minRates || {}).forEach(([k, min]) => {
      const n = toNumberOrNull(v?.[k]);
      if (n == null) return;
      if (Number(min || 0) > 0 && n < Number(min || 0)) {
        out[k] = minRateMessage(min);
      }
    });
    return out;
  };

  const resetToInitial = () => {
    const h = initialRef.current || host;
    if (!h) return;
    const photos = (Array.isArray(h?.photoGallery) ? h.photoGallery : [])
      .map((p) => (p == null ? '' : String(p)))
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => ({
        originalIndex: i,
        rawValue: p,
        isRemoved: false,
      }));
    setExistingPhotos(photos);
    setNewPhotoFiles([]);
    const videoSources = [
      ...(Array.isArray(h?.profileVideo) ? h.profileVideo : []),
      ...(Array.isArray(h?.video) ? h.video : []),
      ...(Array.isArray(h?.liveVideo) ? h.liveVideo : []),
    ]
      .map((v) => (v == null ? '' : String(v)))
      .map((v) => v.trim())
      .filter(Boolean);
    setExistingVideos(
      videoSources.map((v, i) => ({
        originalIndex: i,
        rawValue: v,
        isRemoved: false,
      })),
    );
    setVideosTouched(false);
    setValues({
      name: h?.name || h?.username || h?.hostName || '',
      bio: h?.bio || h?.about || h?.selfIntro || h?.description || '',
      dob: toDateInputValue(h?.dob || ''),
      gender: h?.gender || '',
      country: h?.country || '',
      countryFlagImage: h?.countryFlagImage || '',
      language: joinCsv(splitCsvUnique(h?.language || '')),
      impression: joinCsv(splitCsvUnique(h?.impression || '')),
      randomCallRate: h?.randomCallRate ?? '',
      randomCallFemaleRate: h?.randomCallFemaleRate ?? '',
      randomCallMaleRate: h?.randomCallMaleRate ?? '',
      chatRate: h?.chatRate ?? '',
      privateCallRate: h?.privateCallRate ?? '',
      audioCallRate: h?.audioCallRate ?? '',
    });
    if (profileImagePreview && typeof profileImagePreview === 'string' && profileImagePreview.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(profileImagePreview);
      } catch {
        // ignore
      }
    }
    setProfileImagePreview('');
    setProfileImageFile(null);
    setVideoFiles([]);
    setIsEditing(false);
    setSaveError(null);
    setSaveSuccess(null);
    setRatesOpen(false);
    setImpressionLimitError(null);
  };

  const appendIfChanged = (form, key, nextVal, prevVal) => {
    const n = nextVal ?? '';
    const p = prevVal ?? '';
    if (String(n) === String(p)) return;
    form.append(key, String(n));
  };

  const handleSaveHost = async () => {
    if (!values || saving) return;
    if (!hostId) return;
    setSaveError(null);
    setSaveSuccess(null);
    setImpressionLimitError(null);

    try {
      const initial = initialRef.current || host || {};
      const impressionArr = splitCsvUnique(values.impression);
      if (impressionArr.length < 1) {
        throw new Error('Please select at least 1 impression.');
      }
      if (impressionArr.length > 5) {
        throw new Error('Pick up to 5 impressions.');
      }
      const form = new FormData();
      form.append('hostId', String(hostId));

      appendIfChanged(form, 'name', values.name, initial?.name || initial?.username || initial?.hostName || '');
      appendIfChanged(form, 'bio', values.bio, initial?.bio || initial?.about || initial?.selfIntro || initial?.description || '');
      appendIfChanged(form, 'dob', values.dob, initial?.dob || '');
      appendIfChanged(form, 'gender', values.gender, initial?.gender || '');
      appendIfChanged(form, 'country', values.country, initial?.country || '');
      appendIfChanged(form, 'countryFlagImage', values.countryFlagImage, initial?.countryFlagImage || '');
      appendIfChanged(form, 'language', joinCsv(splitCsvUnique(values.language)), initial?.language || '');
      appendIfChanged(form, 'impression', joinCsv(impressionArr), initial?.impression || '');
      appendIfChanged(form, 'randomCallRate', values.randomCallRate, initial?.randomCallRate ?? '');
      appendIfChanged(form, 'randomCallFemaleRate', values.randomCallFemaleRate, initial?.randomCallFemaleRate ?? '');
      appendIfChanged(form, 'randomCallMaleRate', values.randomCallMaleRate, initial?.randomCallMaleRate ?? '');
      appendIfChanged(form, 'chatRate', values.chatRate, initial?.chatRate ?? '');
      appendIfChanged(form, 'privateCallRate', values.privateCallRate, initial?.privateCallRate ?? '');
      appendIfChanged(form, 'audioCallRate', values.audioCallRate, initial?.audioCallRate ?? '');

      if (profileImageFile) {
        form.append('image', profileImageFile);
      }
      const removePhotoGalleryIndex = (Array.isArray(existingPhotos) ? existingPhotos : [])
        .filter((p) => p && p.isRemoved === true && typeof p.originalIndex === 'number')
        .map((p) => p.originalIndex);
      const photosTouched =
        removePhotoGalleryIndex.length || (Array.isArray(newPhotoFiles) && newPhotoFiles.length);
      if (photosTouched) {
        if (removePhotoGalleryIndex.length) {
          form.append('removePhotoGalleryIndex', JSON.stringify(removePhotoGalleryIndex));
        }
        (Array.isArray(existingPhotos) ? existingPhotos : [])
          .filter((p) => p && p.isRemoved !== true && p.rawValue)
          .forEach((p) => {
            form.append('photoGallery', String(p.rawValue));
          });
        (Array.isArray(newPhotoFiles) ? newPhotoFiles : []).forEach((f) => {
          if (f) form.append('photoGallery', f);
        });
      }

      const totalVideos =
        (Array.isArray(existingVideos) ? existingVideos.filter((v) => v && v.isRemoved !== true).length : 0) +
        (Array.isArray(videoFiles) ? videoFiles.length : 0);
      if (totalVideos < 1) {
        throw new Error('At least 1 video must be present.');
      }
      const removeProfileVideoIndex = (Array.isArray(existingVideos) ? existingVideos : [])
        .filter((v) => v && v.isRemoved === true && typeof v.originalIndex === 'number')
        .map((v) => v.originalIndex);
      if (removeProfileVideoIndex.length) {
        form.append('removeProfileVideoIndex', JSON.stringify(removeProfileVideoIndex));
      }
      if (
        videosTouched ||
        (Array.isArray(videoFiles) && videoFiles.length) ||
        removeProfileVideoIndex.length
      ) {
        (Array.isArray(existingVideos) ? existingVideos : [])
          .filter((v) => v && v.isRemoved !== true && v.rawValue)
          .forEach((v) => {
            form.append('profileVideo', String(v.rawValue));
          });
        (videoFiles || []).forEach((f) => {
          if (f) form.append('profileVideo', f);
        });
      }

      const result = await dispatch(modifyHostDetails(form)).unwrap();
      setSaveSuccess(result?.message || 'Host profile updated successfully.');
      setIsEditing(false);
      setProfileImageFile(null);
      setNewPhotoFiles([]);
      setVideoFiles([]);
      setVideosTouched(false);
      setRatesOpen(false);
      dispatch(fetchHostInfo(hostId));
    } catch (err) {
      setSaveError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to update host profile.',
      );
    }
  };

  const handleSaveRates = async () => {
    if (!values || saving) return;
    if (!hostId) return;
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const errors = validateRates(values);
      setRateErrors(errors);
      if (errors && Object.keys(errors).length) {
        throw new Error(Object.values(errors)[0] || 'Please update your rates.');
      }
      const form = new FormData();
      form.append('hostId', String(hostId));
      [
        'randomCallRate',
        'randomCallFemaleRate',
        'randomCallMaleRate',
        'chatRate',
        'privateCallRate',
        'audioCallRate',
      ].forEach((k) => {
        const v = values?.[k];
        if (v != null && String(v) !== '') form.append(k, String(v));
      });

      const result = await dispatch(modifyHostDetails(form)).unwrap();
      setSaveSuccess(result?.message || 'Host rates updated successfully.');
      setRatesOpen(false);
      setRateErrors({});

      dispatch(fetchHostInfo(hostId));
    } catch (err) {
      setSaveError(err?.response?.data?.message || err?.message || 'Failed to update host rates.');
    }
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-0 overflow-x-hidden">
      <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 md:py-6 sm:pt-[96px]">
        <div className="flex items-center flex-col sm:flex-row justify-between gap-3 mb-4 md:mb-6">
          <h1 className="text-white text-2xl lg:text-[28px] font-semibold w-full text-left sm:w-auto">{t('my_host_profile')}</h1>
          {!isEditing ? (
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => {
                  setRatesOpen(true);
                  setSaveError(null);
                  setSaveSuccess(null);
                }}
                className="px-4 h-9 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm text-white/75 cursor-pointer"
              >
                {t('edit_rates')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setSaveError(null);
                  setSaveSuccess(null);
                }}
                className="px-4 h-9 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm cursor-pointer"
              >
                {t('edit_profile')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRatesOpen(true);
                  setSaveError(null);
                  setSaveSuccess(null);
                }}
                className="px-4 h-9 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm text-white/75 cursor-pointer"
              >
                {t('edit_rates')}
              </button>
              <button
                type="button"
                onClick={resetToInitial}
                className="px-4 h-9 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm text-white/75 flex items-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleSaveHost}
                disabled={saving}
                className="px-4 h-9 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? t('saving') : t('save')}
              </button>
            </div>
          )}
        </div>

        {saveError ? (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {saveError}
          </div>
        ) : null}
        {saveSuccess ? (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
            {saveSuccess}
          </div>
        ) : null}

        <HostProfileHeader
          host={
            isEditing && values
              ? {
                ...host,
                ...values,
              }
              : host
          }
          name={name}
          age={age}
          country={country}
          isOnline={false}
          followersCount={host?.followers ?? host?.followerCount ?? 0}
          languages={languageLabelsForHeader}
          imageUrl={profileImagePreview || buildImageUrl(host?.profileImage || host?.image || host?.avatar, '/images/noData.png')}
          isEditing={isEditing}
          values={values}
          onChange={handleFieldChange}
          onSelectProfileImage={(f) => {
            if (!f) return;
            if (profileImagePreview && typeof profileImagePreview === 'string' && profileImagePreview.startsWith('blob:')) {
              try {
                URL.revokeObjectURL(profileImagePreview);
              } catch {
                // ignore
              }
            }
            const u = URL.createObjectURL(f);
            setProfileImageFile(f);
            setProfileImagePreview(u);
          }}
          leftColumnAfterImage={
            !isEditing ? (
              <div className="hidden lg:block mt-4 md:mt-6 w-full min-w-0">
                <HostProfileRates host={host} variant="sidebar" />
              </div>
            ) : null
          }
        >
          {isEditing ? (
            <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
              <h2 className="font-semibold text-base md:text-lg mb-3 md:mb-4 text-white">{t('basic_details')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-white/75 font-medium mb-2">{t('date_of_birth')}</label>
                  <DatePickerField
                    value={values?.dob ?? ''}
                    onChange={(next) => handleFieldChange('dob', next)}
                    className="w-full px-3 py-2.5 bg-white/5 rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-sm text-white"
                    max={new Date().toISOString().slice(0, 10)}
                    fromYear={new Date().getFullYear() - 120}
                    toYear={new Date().getFullYear()}
                    placeholder={t('date_of_birth')}
                    aria-label={t('date_of_birth')}
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/75 font-medium mb-2">{t('gender')}</label>
                  <div className="grid grid-cols-2 gap-3">
                    {['male', 'female'].map((g) => {
                      const active = values?.gender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => handleFieldChange('gender', g)}
                          className={`px-4 py-3 rounded-2xl border text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#B026FF]/60 bg-[#B026FF]/20 text-white'
                              : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          {g === 'male' ? 'Male' : 'Female'}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm text-white/75 font-medium mb-2">{t('country')}</label>
                  <div className="w-full">
                    <Popover.Root
                      open={countryOpen}
                      onOpenChange={(open) => {
                        setCountryOpen(open);
                        if (!open) setCountryQuery('');
                      }}
                    >
                      <Popover.Trigger asChild>
                        <button
                          type="button"
                          className="group w-full px-3 py-2.5 bg-white/5 backdrop-blur-[20px] rounded-xl border border-white/10 hover:bg-white/10 focus:border-[#B026FF] focus:outline-none focus:ring-2 focus:ring-[#B026FF]/30 transition-colors text-sm text-white flex items-center justify-between gap-3 data-[state=open]:border-[#B026FF]/60"
                          aria-expanded={countryOpen}
                          aria-haspopup="dialog"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <CountryFlagImage iso2={resolveCountryIso2(values?.country, values?.countryFlagImage, countries)} fallbackUrl={values?.countryFlagImage} />
                            <span className="truncate text-left">{values?.country || t('select_country')}</span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 text-white/60 transition-transform duration-200 ${countryOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </Popover.Trigger>
                      <Popover.Portal>
                        <Popover.Content
                          align="start"
                          side="bottom"
                          sideOffset={8}
                          collisionPadding={16}
                          onEscapeKeyDown={() => {
                            setCountryOpen(false);
                            setCountryQuery('');
                          }}
                          onPointerDownOutside={() => {
                            setCountryOpen(false);
                            setCountryQuery('');
                          }}
                          onOpenAutoFocus={(e) => {
                            e.preventDefault();
                            queueMicrotask(() => countrySearchInputRef.current?.focus());
                          }}
                          className="z-[200] w-[min(calc(100vw-2rem),20rem)] overflow-hidden rounded-xl border border-white/10 bg-[#0b0614]/98 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl outline-none"
                        >
                          <div className="border-b border-white/10 p-2">
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                              <input
                                ref={countrySearchInputRef}
                                value={countryQuery}
                                onChange={(e) => setCountryQuery(e.target.value)}
                                placeholder={t('search_country')}
                                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-[#B026FF] focus:outline-none"
                              />
                            </div>
                          </div>
                          <div
                            className="max-h-[min(60vh,280px)] overflow-y-auto overscroll-contain py-1"
                            role="listbox"
                            aria-label="Countries"
                          >
                            {(() => {
                              const q = (countryQuery || '').trim().toLowerCase();
                              const filtered = !q
                                ? countries
                                : countries.filter(
                                  (c) =>
                                    (c?.name || '').toLowerCase().includes(q) ||
                                    (c?.iso2 || '').toLowerCase().includes(q) ||
                                    (c?.iso3 || '').toLowerCase().includes(q),
                                );
                              if (!filtered.length) {
                                return <div className="px-3 py-3 text-sm text-white/60">No matches.</div>;
                              }
                              return filtered.slice(0, 300).map((c) => {
                                const countryName = c?.name || '';
                                const iso = (c?.iso2 || '').toString().toUpperCase();
                                const selected = Boolean(countryName && countryName === values?.country);
                                return (
                                  <button
                                    key={c?.id ?? `${countryName}-${c?.iso2 ?? ''}`}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => {
                                      const iso2 = String(c?.iso2 || '').toLowerCase();
                                      handleFieldChange('country', countryName);
                                      handleFieldChange('countryFlagImage', c?.emoji || '');
                                      setCountryOpen(false);
                                      setCountryQuery('');
                                    }}
                                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/10 ${
                                      selected ? 'bg-white/10' : ''
                                    }`}
                                  >
                                    <span className="flex min-w-0 items-center gap-2.5">
                                      <CountryFlagImage iso2={iso} />
                                      <span className="truncate text-white">{countryName}</span>
                                      {iso && <span className="shrink-0 text-xs text-white/40">{iso}</span>}
                                    </span>
                                    {selected && <Check className="h-4 w-4 shrink-0 text-[#E879F9]" />}
                                  </button>
                                );
                              });
                            })()}
                          </div>
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {isEditing ? (
            <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
              <div className="flex items-center gap-2">
                <Smile className="w-4 h-4 text-white font-bold mb-3 md:mb-4" />
              <h2 className="font-semibold text-base md:text-lg mb-3 md:mb-4 text-white">{t('languages_and_impressions')}</h2>
              </div>
              <div className="space-y-5">
                <TagMultiSelect
                  label={t('languages')}
                  options={languageOptions}
                  values={splitCsvUnique(values?.language || '')}
                  onChange={(next) => {
                    setImpressionLimitError(null);
                    handleFieldChange('language', joinCsv(next));
                  }}
                  placeholder={t('select_languages')}
                  disabled={saving}
                />
                <div>
                  <TagMultiSelect
                    label={t('personality_impressions')}
                    options={impressionOptionsUnique}
                    values={splitCsvUnique(values?.impression || '')}
                    onChange={(next) => {
                      if (Array.isArray(next) && next.length > 5) {
                        setImpressionLimitError(t('pick_up_to_5_impressions'));
                        return;
                      }
                      setImpressionLimitError(null);
                      handleFieldChange('impression', joinCsv(next));
                    }}
                    placeholder={t('select_impressions')}
                    error={impressionLimitError}
                    disabled={saving}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {isEditing ? (
            <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
              <h2 className="font-semibold text-base md:text-lg mb-2 md:mb-3 text-white">{t('about')}</h2>
              <textarea
                value={values?.bio ?? ''}
                onChange={(e) => handleFieldChange('bio', e.target.value)}
                rows={4}
                className="w-full px-3 py-2.5 bg-white/5 rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors resize-none text-sm text-white"
                placeholder={t('tell_us_about_yourself')}
              />
            </div>
          ) : (
            <HostProfileAbout about={about} impressions={impressionsForAbout} />
          )}

          <div className={!isEditing ? 'lg:hidden' : ''}>
            <HostProfileRates host={host} isEditing={isEditing} values={values} onChange={handleFieldChange} />
          </div>

          <HostProfileGalleryEditor
            isEditing={isEditing}
            existingPhotos={existingPhotos}
            setExistingPhotos={setExistingPhotos}
            newPhotoFiles={newPhotoFiles}
            setNewPhotoFiles={setNewPhotoFiles}
            photoPreviews={photoPreviews}
            existingVideos={existingVideos}
            setExistingVideos={setExistingVideos}
            videoFiles={videoFiles}
            setVideoFiles={setVideoFiles}
            videoPreviews={videoPreviews}
            canRemoveAnyVideo={canRemoveAnyVideo}
            setVideosTouched={setVideosTouched}
          />

          {!isEditing ? <HostProfileGallery host={host} name={name} /> : null}
        </HostProfileHeader>

        <HostProfileRatesModal
          open={ratesOpen}
          values={values}
          saving={saving}
          errors={rateErrors}
          onClose={() => setRatesOpen(false)}
          onSave={handleSaveRates}
          onChange={(k, v) => {
            handleFieldChange(k, v);
            const nextValues = { ...(values || {}), [k]: v };
            setRateErrors(validateRates(nextValues));
          }}
        />
      </div>
    </div>
  );
}

/**
 * Logged-in user profile: matches design reference Profile.tsx from project-design
 */
export default function MyProfilePage() {
  const t = useT();
  const dispatch = useDispatch();
  const { profileUser, loading, error } = useSelector((s) => s.userProfile);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const vipPrivilege = useSelector((s) => s.vipPrivilege.privilege);
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const authHydrationDone = useSelector((s) => s.auth.authHydrationDone);
  const EMPTY_PROFILE_FALLBACK = '/images/empty_img.png';
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(null);
  const [countries, setCountries] = useState([]);
  const [languagesCatalog, setLanguagesCatalog] = useState({});
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const countrySearchInputRef = useRef(null);
  const photoInputRef = useRef(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoRenderSrc, setPhotoRenderSrc] = useState(EMPTY_PROFILE_FALLBACK);
  const [userIdCopied, setUserIdCopied] = useState(false);
  const hostProfile = useSelector((s) => s.hostProfile?.host || null);
  const hostProfileLoading = useSelector((s) => s.hostProfile?.loading === true);
  const hostProfileError = useSelector((s) => s.hostProfile?.error || null);

  useEffect(() => {
    if (!authHydrationDone || !isAuthenticated) return;
    dispatch(fetchUserProfile());
  }, [authHydrationDone, isAuthenticated, dispatch]);

  useEffect(() => {
    if (!authHydrationDone || !isAuthenticated) return;
    if (!isHost) {
      return;
    }
    const hostId = profileUser?.hostId;
    if (!hostId) {
      return;
    }

    dispatch(fetchHostInfo(hostId));
  }, [authHydrationDone, isAuthenticated, isHost, profileUser?.hostId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cRes, lRes] = await Promise.all([
          fetch('/countries.json', { cache: 'force-cache' }),
          fetch('/languages.json', { cache: 'force-cache' }),
        ]);
        if (!cancelled && cRes.ok) {
          const data = await cRes.json();
          if (Array.isArray(data)) setCountries(data);
        }
        if (!cancelled && lRes.ok) {
          const langData = await lRes.json();
          if (langData && typeof langData === 'object') setLanguagesCatalog(langData);
        }
      } catch {
        // ignore; fallback is empty list
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const splitCsvUnique = (input) => {
    const raw = Array.isArray(input) ? input.join(',') : typeof input === 'string' ? input : '';
    const parts = raw
      .split(',')
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const p of parts) {
      const key = p.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }
    return out;
  };

  const joinCsv = (arr) =>
    Array.isArray(arr) ? arr.map((x) => String(x || '').trim()).filter(Boolean).join(',') : '';

  const languageOptions = useMemo(
    () => buildLanguageSelectOptions(languagesCatalog),
    [languagesCatalog],
  );

  useEffect(() => {
    if (profileUser) {
      const rawPhoto = profileUser.image;
      const resolvedPhotoUrl = buildImageUrl(rawPhoto, EMPTY_PROFILE_FALLBACK);
      setEditForm({
        name: profileUser.name || profileUser.username || profileUser.displayName || '',
        userId: profileUser.uniqueId || profileUser.identity || profileUser._id || '',
        email: profileUser.email || '',
        bio: profileUser.bio || profileUser.description || profileUser.about || profileUser.selfIntro || '',
        country: profileUser.country || '',
        countryFlag: profileUser.countryFlag || '',
        dob: profileUser.dob || profileUser.dateOfBirth || '',
        language: joinCsv(splitCsvUnique(profileUser.language || '')),
        photoUrl: resolvedPhotoUrl,
      });
      setPhotoRenderSrc(resolvedPhotoUrl || EMPTY_PROFILE_FALLBACK);
    }
  }, [profileUser]);

  useEffect(() => {
    if (!editForm) return;
    setPhotoRenderSrc(editForm.photoUrl || EMPTY_PROFILE_FALLBACK);
  }, [editForm?.photoUrl]);

  useEffect(() => {
    if (!userIdCopied) return;
    const id = setTimeout(() => setUserIdCopied(false), 1200);
    return () => clearTimeout(id);
  }, [userIdCopied]);

  useEffect(() => {
    return () => {
      if (editForm?.photoUrl && typeof editForm.photoUrl === 'string' && editForm.photoUrl.startsWith('blob:')) {
        URL.revokeObjectURL(editForm.photoUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!authHydrationDone) {
    return (
      <main className="min-h-screen max-w-[900px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6  flex flex-col items-center justify-center">
        <div className="w-14 h-14 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin mb-4" />
        <p className="text-white/75">{t('loading_profile')}</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (loading && !profileUser) {
    return (
      <main className="min-h-screen max-w-[900px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6  flex flex-col items-center justify-center">
        <div className="w-14 h-14 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin mb-4" />
        <p className="text-white/75">{t('loading_profile')}</p>
      </main>
    );
  }

  if (error && !profileUser) {
    return (
      <main className="min-h-screen max-w-[900px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6  flex flex-col items-center justify-center">
        <p className="text-red-400 text-lg mb-4">{error}</p>
        <Link
          href="/"
          className="px-6 py-3 rounded-xl bg-linear-to-r from-[#B026FF] to-[#E879F9] text-white font-medium hover:opacity-90 transition-opacity"
        >
          {t('back_to_discover')}
        </Link>
      </main>
    );
  }

  if (!profileUser || !editForm) {
    return (
      <main className="min-h-screen max-w-[900px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6  flex flex-col items-center justify-center">
        <p className="text-white/75 mb-4">{t('no_profile_data')}</p>
        <Link href="/" className="text-[#B026FF] font-medium hover:underline">
          {t('back_to_discover')}
        </Link>
      </main>
    );
  }

  if (isHost) {
    if (hostProfileLoading && !hostProfile) {
      return <HostProfileSkeleton />;
    }

    if (hostProfileError && !hostProfile) {
      return (
        <main className="min-h-screen max-w-[1240px] mx-auto mt-24 sm:mt-28 px-4 sm:px-6 flex flex-col items-center justify-center py-16">
          <p className="text-red-400 text-lg mb-4">{hostProfileError}</p>
          <Link
            href="/"
            className="px-6 py-3 rounded-2xl gradient-purple text-white font-semibold hover:shadow-lg transition-all"
          >
            {t('back_to_discover')}
          </Link>
        </main>
      );
    }

    if (!hostProfile) {
      return (
        <main className="min-h-screen max-w-[1240px] mx-auto mt-24 sm:mt-28 px-4 sm:px-6 flex flex-col items-center justify-center py-16">
          <p className="text-white/75 mb-4">{t('no_host_profile_data')}</p>
          <Link href="/" className="text-[#B026FF] font-medium hover:underline">
            {t('back_to_discover')}
          </Link>
        </main>
      );
    }

    return (
      <HostOwnProfileEditor
        host={hostProfile}
        hostId={profileUser?.hostId}
      />
    );
  }

  const isVipUser = !!profileUser?.vipPlan?.validityType;
  const isVipFlag = profileUser?.isVip === true || isVipUser;
  const vipFrameBadge = vipPrivilege?.vipFrameBadge;

  const age = editForm.dob ? new Date().getFullYear() - new Date(editForm.dob).getFullYear() : null;
  const countryIso2Resolved = resolveCountryIso2(editForm.country, editForm.countryFlag, countries);
  const filteredCountries = (() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        (c?.name || '').toLowerCase().includes(q) ||
        (c?.iso2 || '').toLowerCase().includes(q) ||
        (c?.iso3 || '').toLowerCase().includes(q),
    );
  })();

  const handleSave = async () => {
    if (!editForm || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const iso = resolveCountryIso2(editForm.country, editForm.countryFlag, countries);
      const flagUrl = iso ? flagCdnUrl(iso.toLowerCase()) : editForm.countryFlag?.startsWith('http') ? editForm.countryFlag : undefined;
      const payload = {
        name: editForm.name || undefined,
        bio: editForm.bio || undefined,
        country: editForm.country || undefined,
        countryFlagImage: flagUrl,
        dob: editForm.dob || undefined,
        language: joinCsv(splitCsvUnique(editForm.language || '')) || undefined,
      };

      const res = await (photoFile
        ? (() => {
          const form = new FormData();
          Object.entries(payload).forEach(([k, v]) => {
            if (v != null) form.append(k, String(v));
          });
          // Try common field names used by backend implementations.
          // form.append('profileImage', photoFile);
          form.append('image', photoFile);
          return httpClient.patch('/api/client/user/modifyUserProfile', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        })()
        : httpClient.patch('/api/client/user/modifyUserProfile', payload));
      const data = res.data ?? res;
      if (data.status === false) {
        throw new Error(data.message || 'Failed to update profile');
      }

      setSaveSuccess(data.message || 'Profile updated successfully.');
      setIsEditing(false);
      setPhotoFile(null);
      dispatch(fetchUserProfile());
    } catch (err) {
      setSaveError(
        err?.response?.data?.message ||
          err.message ||
          'Failed to update profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (editForm?.photoUrl && typeof editForm.photoUrl === 'string' && editForm.photoUrl.startsWith('blob:')) {
      URL.revokeObjectURL(editForm.photoUrl);
    }
    setPhotoFile(null);
    setEditForm({
      name: profileUser.name || '',
      userId: profileUser.uniqueId || '',
      email: profileUser.email || '',
      bio: profileUser.bio || '',
      country: profileUser.country || '',
      countryFlag: profileUser.countryFlag || '',
      dob: profileUser.dob || '',
      language: joinCsv(splitCsvUnique(profileUser.language || '')),
      photoUrl: buildImageUrl(profileUser.image, EMPTY_PROFILE_FALLBACK),
    });
    setIsEditing(false);
    setSaveError(null);
    setSaveSuccess(null);
  };

  return (
    <div className="max-w-[900px] mx-auto px-4 lg:px-6 py-4 lg:py-6 pb-24 lg:pb-6 ">
      {/* Header */}
      <div className="mb-4 lg:mb-6 flex items-start justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-white text-2xl lg:text-[28px] font-semibold">{t('my_profile')}</h1>
          <p className="text-sm text-white/75 mt-1">{t('view_and_manage_your_profile_information')}</p>
        </div>
        
        {/* Edit/Save/Cancel Buttons - Desktop & Tablet */}
        <div className="hidden sm:flex gap-2 flex-shrink-0">
          {!isEditing ? (
            <button
              onClick={() => {
                setIsEditing(true);
                setSaveError(null);
                setSaveSuccess(null);
              }}
              className="px-4 h-9 rounded-2xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm cursor-pointer"
            >
              {t('edit_profile')}
            </button>
          ) : (
            <>
              <button
                onClick={handleCancel}
                className="px-4 h-9 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm text-white/75 flex items-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
                {t('cancel')}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 h-9 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? t('saving') : t('save')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Edit Button - Top */}
      <div className="sm:hidden mb-4">
        {!isEditing ? (
          <button
            onClick={() => {
              setIsEditing(true);
              setSaveError(null);
              setSaveSuccess(null);
            }}
            className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm"
          >
            Edit Profile
          </button>
        ) : null}
      </div>

      {saveError && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {saveError}
        </div>
      )}
      {saveSuccess && (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
          {saveSuccess}
        </div>
      )}

      {/* Profile Card */}
      <div className="bg-white/5 backdrop-blur-[20px] rounded-2xl border border-white/10 overflow-hidden">
        {/* Top Section */}
        <div className="p-5 lg:p-6">
          {/* Profile Photo & Name Section */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 lg:gap-6">
            {/* Profile Photo */}
            <div className="relative flex-shrink-0">
              <div className="relative w-24 h-24 lg:w-28 lg:h-28 flex items-center justify-center">
                <Image
                  src={photoRenderSrc || EMPTY_PROFILE_FALLBACK}
                  alt={editForm.name || 'Profile photo'}
                  width={112}
                  height={112}
                  className="w-16 h-16 lg:w-20 lg:h-20 rounded-full object-cover ring-4 ring-[#B026FF]/30"
                  unoptimized
                  onError={() => setPhotoRenderSrc(EMPTY_PROFILE_FALLBACK)}
                />
                {!isHost && isVipFlag && vipFrameBadge ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={buildImageUrl(vipFrameBadge)}
                    alt=""
                    className="pointer-events-none absolute inset-0 w-24 h-24 lg:w-28 lg:h-28 object-contain"
                    aria-hidden
                  />
                ) : null}
              </div>
              {isEditing && (
                <>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (editForm?.photoUrl && typeof editForm.photoUrl === 'string' && editForm.photoUrl.startsWith('blob:')) {
                        URL.revokeObjectURL(editForm.photoUrl);
                      }
                      const blobUrl = URL.createObjectURL(file);
                      setPhotoFile(file);
                      setEditForm((prev) => ({ ...prev, photoUrl: blobUrl }));
                      setPhotoRenderSrc(blobUrl);
                      // Allow re-selecting the same file again.
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-9 h-9 bg-gradient-to-r from-[#B026FF] to-[#E879F9] rounded-full flex items-center justify-center shadow-lg cursor-pointer"
                    aria-label="Change profile photo"
                  >
                  <Camera className="w-4 h-4 text-white" />
                  </button>
                </>
              )}
            </div>

            {/* Name & Basic Info */}
            <div className="flex-1 w-full">
              {/* Name */}
              <div className="mb-4">
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white/5 backdrop-blur-[20px] rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-lg font-semibold text-white"
                    placeholder={t('enter_your_name')}
                  />
                ) : (
                  <h2 className="text-center sm:text-left text-white text-xl lg:text-2xl font-semibold">{editForm.name}</h2>
                )}
              </div>
              
              {/* User ID & Email */}
              <div className="space-y-2.5">
                {/* User ID */}
                <div className="flex items-center justify-center sm:justify-start gap-2 text-white/75">
                  <span className="text-sm font-medium">ID :</span>
                  <span className="text-sm font-medium">{editForm.userId}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const text = String(editForm.userId || '').trim();
                      if (!text) return;
                      try {
                        await navigator.clipboard.writeText(text);
                        setUserIdCopied(true);
                      } catch {
                        try {
                          const el = document.createElement('textarea');
                          el.value = text;
                          el.setAttribute('readonly', '');
                          el.style.position = 'fixed';
                          el.style.left = '-9999px';
                          document.body.appendChild(el);
                          el.select();
                          document.execCommand('copy');
                          document.body.removeChild(el);
                          setUserIdCopied(true);
                        } catch {
                          // ignore
                        }
                      }
                    }}
                    className="p-1 rounded-md hover:bg-white/10 transition-colors text-white/70 hover:text-white cursor-pointer"
                    aria-label="Copy user ID"
                    title={userIdCopied ? 'Copied' : 'Copy'}
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  {userIdCopied ? (
                    <span className="text-[11px] text-emerald-400 font-medium">Copied</span>
                  ) : null}
                </div>
                
                {/* Email */}
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <Mail className="w-4 h-4 flex-shrink-0 text-white/50" />
                  <span className="text-sm text-white/75">{editForm.email || '—'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-white/10"></div>

        {/* Details Section */}
        <div className="p-5 lg:p-6">
          <h3 className="mb-5 lg:mb-6 text-white font-semibold">{t('personal_information')}</h3>

          <div className="space-y-5 lg:space-y-6">
            {/* Date of Birth */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-3 w-full sm:w-48 flex-shrink-0">
                <Calendar className="w-5 h-5 text-white/50" />
                <label className="text-sm text-white/75 font-medium">{t('date_of_birth')}</label>
              </div>
              <div className="sm:flex-1">
                {isEditing ? (
                  <DatePickerField
                    value={editForm.dob}
                    onChange={(next) => setEditForm({ ...editForm, dob: next })}
                    className="w-full sm:max-w-xs px-3 py-2.5 bg-white/5 backdrop-blur-[20px] rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors text-sm text-white"
                    max={new Date().toISOString().slice(0, 10)}
                    fromYear={new Date().getFullYear() - 120}
                    toYear={new Date().getFullYear()}
                    placeholder={t('date_of_birth')}
                    aria-label={t('date_of_birth')}
                  />
                ) : (
                  <p className="font-medium text-sm text-white">
                    {editForm.dob ? new Date(editForm.dob).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }) : '—'}{' '}
                    {age != null && <span className="text-white/50">({age} {t('years_old')})</span>}
                  </p>
                )}
              </div>
            </div>

            {/* Country */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-3 w-full sm:w-48 flex-shrink-0">
                <MapPin className="w-5 h-5 text-white/50" />
                <label className="text-sm text-white/75 font-medium">{t('country')}</label>
              </div>
              <div className="sm:flex-1">
                {isEditing ? (
                  <div className="w-full sm:max-w-xs">
                    <Popover.Root
                      open={countryOpen}
                      onOpenChange={(open) => {
                        setCountryOpen(open);
                        if (!open) setCountryQuery('');
                      }}
                    >
                      <Popover.Trigger asChild>
                        <button
                          type="button"
                          className="group w-full px-3 py-2.5 bg-white/5 backdrop-blur-[20px] rounded-xl border border-white/10 hover:bg-white/10 focus:border-[#B026FF] focus:outline-none focus:ring-2 focus:ring-[#B026FF]/30 transition-colors text-sm text-white flex items-center justify-between gap-3 data-[state=open]:border-[#B026FF]/60"
                          aria-expanded={countryOpen}
                          aria-haspopup="dialog"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            {/* <CountryFlagImage iso2={countryIso2Resolved} fallbackUrl={editForm.countryFlag} /> */}
                            <span className="truncate text-left">{editForm.country || 'Select country'}</span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 text-white/60 transition-transform duration-200 ${countryOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </Popover.Trigger>
                      <Popover.Portal>
                        <Popover.Content
                          align="start"
                          side="bottom"
                          sideOffset={8}
                          collisionPadding={16}
                          onOpenAutoFocus={(e) => {
                            e.preventDefault();
                            queueMicrotask(() => countrySearchInputRef.current?.focus());
                          }}
                          className="z-[200] w-[min(calc(100vw-2rem),20rem)] overflow-hidden rounded-xl border border-white/10 bg-[#0b0614]/98 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl outline-none"
                        >
                          <div className="border-b border-white/10 p-2">
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                              <input
                                ref={countrySearchInputRef}
                                value={countryQuery}
                                onChange={(e) => setCountryQuery(e.target.value)}
                                placeholder={t('search_country')}
                                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-[#B026FF] focus:outline-none"
                              />
                            </div>
                          </div>
                          <div
                            className="max-h-[min(60vh,280px)] overflow-y-auto overscroll-contain py-1"
                            role="listbox"
                            aria-label="Countries"
                          >
                            {filteredCountries.length === 0 ? (
                              <div className="px-3 py-3 text-sm text-white/60">{t('no_matches')}</div>
                            ) : (
                              filteredCountries.slice(0, 300).map((c) => {
                                const name = c?.name || '';
                                const iso = (c?.iso2 || '').toString().toUpperCase();
                                const selected = Boolean(name && name === editForm.country);
                                return (
                                  <button
                                    key={c?.id ?? `${name}-${c?.iso2 ?? ''}`}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => {
                                      const url = c?.iso2 ? flagCdnUrl(String(c.iso2).toLowerCase()) : editForm.countryFlag;
                                      setEditForm({
                                        ...editForm,
                                        country: name,
                                        countryFlag: url || editForm.countryFlag,
                                      });
                                      setCountryOpen(false);
                                      setCountryQuery('');
                                    }}
                                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/10 ${
                                      selected ? 'bg-white/10' : ''
                                    }`}
                                  >
                                    <span className="flex min-w-0 items-center gap-2.5">
                                      <CountryFlagImage iso2={iso} />
                                      <span className="truncate text-white">{name}</span>
                                      {iso && <span className="shrink-0 text-xs text-white/40">{iso}</span>}
                                    </span>
                                    {selected && <Check className="h-4 w-4 shrink-0 text-[#E879F9]" />}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 font-medium text-sm text-white">
                    {/* <CountryFlagImage iso2={countryIso2Resolved} fallbackUrl={editForm.countryFlag} /> */}
                    <span>{editForm.country || '—'}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Bio */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
              <div className="flex items-center gap-3 w-full sm:w-48 flex-shrink-0">
                <UserIcon className="w-5 h-5 text-white/50" />
                <label className="text-sm text-white/75 font-medium">{t('bio')}</label>
              </div>
              <div className="sm:flex-1">
                {isEditing ? (
                  <div>
                    <textarea
                      value={editForm.bio}
                      onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                      rows={4}
                      maxLength={300}
                      className="w-full px-3 py-2.5 bg-white/5 backdrop-blur-[20px] rounded-xl border border-white/10 focus:border-[#B026FF] focus:outline-none transition-colors resize-none text-sm text-white"
                      placeholder={t('tell_us_about_yourself')}
                    />
                  </div>
                ) : (
                  <p className="text-sm text-white/75 leading-relaxed">{editForm.bio || '—'}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Edit/Save Buttons - Bottom */}
        {isEditing && (
          <div className="sm:hidden border-t border-white/10 p-4 flex gap-3">
            <button
              onClick={handleCancel}
              className="flex-1 px-4 h-10 rounded-xl bg-white/5 backdrop-blur-[20px] border border-white/10 hover:bg-white/10 transition-colors font-medium text-sm flex items-center justify-center gap-2 text-white/75"
            >
              <X className="w-4 h-4" />
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex-1 px-4 h-10 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white hover:opacity-90 transition-opacity font-medium text-sm flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              Save
            </button>
          </div>
        )}
      </div>

      {/* Mobile Edit Button - Floating (View Mode) */}
      {!isEditing && (
        <div className="sm:hidden fixed bottom-[90px] right-4 z-40">
          <button
            onClick={() => setIsEditing(true)}
            className="rounded-full w-14 h-14 bg-gradient-to-r from-[#B026FF] to-[#E879F9] shadow-lg shadow-[#B026FF]/40 flex items-center justify-center"
          >
            <Save className="w-5 h-5 text-white" />
          </button>
        </div>
      )}
    </div>
  );
}
