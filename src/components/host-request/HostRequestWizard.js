import { useEffect, useMemo, useRef, useState } from 'react';
import { Formik, getIn } from 'formik';
import * as Yup from 'yup';
import { ArrowLeft, ArrowRight, ChevronLeft, IdCard, Pause, Play, Trash2, UploadCloud, X } from 'lucide-react';
import Link from 'next/link';
import { useDispatch } from 'react-redux';
import { initiateHostRequest } from '@/store/slices/hostRequestSlice';
import { cn } from '@/lib/utils';
import { Stepper } from './Stepper';
import { ImageUploader } from './ImageUploader';
import CountrySelect from './CountrySelect';
import IdentityDocumentSelect from './IdentityDocumentSelect';
import LanguageMultiSelect from './LanguageMultiSelect';
import { getUserEmail } from '@/utils/commonFunctions';
import { useT } from '@/lib/translate';
import { projectName } from '@/util/config';
import DatePickerField from '@/components/DatePickerField';

const inputCls =
  'h-12 w-full rounded-xl border border-border/60 bg-input/40 px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#B026FF] focus:outline-none focus:ring-1 focus:ring-[#B026FF]/40 transition';

const errBorderCls = 'border-destructive/90 focus:border-destructive focus:ring-destructive/40';

function Field({ label, error, children }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-foreground-secondary">{label}</label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function photoGalleryErrorMessage(errors) {
  const e = errors?.photoGallery;
  if (typeof e === 'string') return e;
  if (Array.isArray(e)) {
    const first = e.find((x) => x != null && x !== '');
    return typeof first === 'string' ? first : null;
  }
  return null;
}

function stepFieldsHaveErrors(formErrors, keys) {
  return keys.some((k) => {
    const e = getIn(formErrors, k);
    if (e == null || e === '') return false;
    if (typeof e === 'string') return true;
    if (Array.isArray(e)) return e.some((x) => x != null && x !== '');
    return true;
  });
}

function IdFilePreview({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore
      }
    };
  }, [file]);
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="h-full w-full rounded-2xl object-cover" />
  );
}

export default function HostRequestWizard({
  fcmToken,
  countries,
  languageOptions,
  impressionOptions,
  identityDocuments,
  onSubmitted,
  initialDisplayName = '',
  initialEmail = '',
  initialDob = '',
}) {
  const dispatch = useDispatch();
  const t = useT();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [step1ShowErrors, setStep1ShowErrors] = useState(false);
  const [step2ShowErrors, setStep2ShowErrors] = useState(false);
  const [step3ShowErrors, setStep3ShowErrors] = useState(false);
  const videoInputRef = useRef(null);
  const videoRefs = useRef([]);
  const [playingIndex, setPlayingIndex] = useState(-1);
  const formikRef = useRef(null);

  useEffect(() => {
    const inst = formikRef.current;
    if (!inst) return;
    const v = String(initialDisplayName || '').trim();
    if (!v) return;
    const cur = String(inst.values?.name || '').trim();
    if (!cur) inst.setFieldValue('name', v);
  }, [initialDisplayName]);

  useEffect(() => {
    const inst = formikRef.current;
    if (!inst) return;
    const v = String(initialDob || '').trim();
    if (!v) return;
    const cur = String(inst.values?.dob || '').trim();
    if (!cur) inst.setFieldValue('dob', v);
  }, [initialDob]);

  const isAtLeast18YearsOld = (raw) => {
    if (!raw) return false;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return false;
    const today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
    return age >= 18;
  };

  const identityOptions = useMemo(() => {
    if (!Array.isArray(identityDocuments)) return [];
    return identityDocuments
      .map((d) => ({ value: d?._id, label: d?.title }))
      .filter((d) => d.value && d.label);
  }, [identityDocuments]);

  useEffect(() => {
    if (step === 1) setStep1ShowErrors(false);
    if (step === 2) setStep2ShowErrors(false);
    if (step === 3) setStep3ShowErrors(false);
  }, [step]);

  const step1Schema = useMemo(
    () =>
      Yup.object({
        photoGallery: Yup.array()
          .of(Yup.mixed().required('Image is required'))
          .test('three-images', '3 images are required', (arr) => {
            if (!Array.isArray(arr)) return false;
            return arr.filter(Boolean).length === 3;
          }),
        name: Yup.string()
          .trim()
          .required('Name is required')
          .min(2, 'Name must be at least 2 characters'),
        dob: Yup.string()
          .required('Date of birth is required')
          .test('min-age-18', 'You must be at least 18 years old', (value) => isAtLeast18YearsOld(value)),
        country: Yup.string().required('Please select a country'),
        gender: Yup.string().oneOf(['male', 'female']).required('Select a gender'),
        bio: Yup.string()
          .trim()
          .required('Bio is required')
          .min(10, 'Bio must be at least 10 characters'),
      }),
    [],
  );

  const step2Schema = useMemo(
    () =>
      Yup.object({
        impressions: Yup.array()
          .of(Yup.string())
          .min(1, 'Pick at least one impression')
          .max(5, 'Pick up to 5 impressions'),
        languages: Yup.array().of(Yup.string()).min(1, 'Select at least one language'),
        agencyCode: Yup.string().nullable(),
      }),
    [],
  );

  const step3Schema = useMemo(
    () =>
      Yup.object({
        identityProofType: Yup.string().required('Select a document type'),
        identityProofFront: Yup.mixed().required('Image is required'),
        identityProofBack: Yup.mixed().required('Image is required'),
        profileVideo: Yup.array().of(Yup.mixed()).min(1, 'Video is required'),
      }),
    [],
  );

  const currentSchema = step === 1 ? step1Schema : step === 2 ? step2Schema : step3Schema;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8 flex items-center gap-4">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border/60 !border-white/10 bg-card/60 text-muted-foreground transition hover:text-foreground text-white cursor-pointer"
          aria-label="Back"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl text-white">{t('host_request')}</h1>
          <p className="text-sm text-white/60">
            {t('complete_all_steps', { appName: projectName })}
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-card/40 p-6 shadow-[0_0_0_1px_rgba(176,38,255,0.12)] backdrop-blur-sm sm:p-8">
        <Stepper current={step} />

        <Formik
          innerRef={formikRef}
          initialValues={{
            photoGallery: [null, null, null],
            name: String(initialDisplayName || '').trim(),
            dob: String(initialDob || '').trim(),
            country: '',
            gender: '',
            bio: '',
            impressions: [],
            languages: [],
            agencyCode: '',
            identityProofType: '',
            identityProofFront: null,
            identityProofBack: null,
            profileVideo: [],
          }}
          validationSchema={currentSchema}
          validateOnMount={false}
          validateOnChange={false}
          validateOnBlur={false}
          enableReinitialize={false}
          onSubmit={async (values) => {
            setSubmitting(true);
            setSubmitError(null);
            try {
              const selectedCountry = Array.isArray(countries)
                ? countries.find((c) => c?.name === values.country)
                : null;
              const countryFlagImage = selectedCountry?.emoji || '';

              const form = new FormData();
              form.append('fcmToken', fcmToken != null ? String(fcmToken) : '');
              const resolvedEmail =
                String(initialEmail || '').trim() || getUserEmail() || '';
              form.append('email', resolvedEmail);
              form.append('name', values.name || '');
              form.append('bio', values.bio || '');
              form.append('dob', values.dob || '');
              form.append('gender', values.gender || '');
              form.append('country', values.country || '');
              form.append('countryFlagImage', countryFlagImage || '');
              form.append('language', (values.languages || []).join(','));
              form.append('impression', (values.impressions || []).join(','));
              values.agencyCode && form.append('agencyCode', values.agencyCode || '');
              form.append('identityProofType', values.identityProofType || '');

              const gallery = values.photoGallery || [];
              if (gallery[0]) form.append('image', gallery[0]);
              gallery.slice(1).forEach((f) => {
                if (f) form.append('photoGallery', f);
              });
              if (values.identityProofFront) form.append('identityProof', values.identityProofFront);
              if (values.identityProofBack) form.append('identityProof', values.identityProofBack);
              (values.profileVideo || []).forEach((f) => {
                if (f) form.append('profileVideo', f);
              });

              const result = await dispatch(initiateHostRequest(form)).unwrap();
              if (typeof onSubmitted === 'function') onSubmitted(result?.raw ?? result);
            } catch (err) {
              const msg =
                (typeof err === 'string' && err) ||
                err?.message ||
                err?.payload?.message ||
                err?.response?.data?.message ||
                'Failed to submit. Please try again.';
              setSubmitError(msg);
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {({
            values,
            errors,
            touched,
            setFieldValue,
            setTouched,
            setErrors,
            validateForm,
            handleSubmit,
          }) => {
            const impressions = values.impressions || [];
            const languages = values.languages || [];

            const toggleImpression = (item) => {
              const next = impressions.includes(item)
                ? impressions.filter((i) => i !== item)
                : [...impressions, item];
              setFieldValue('impressions', next, step2ShowErrors);
            };

            const toggleLanguage = (lang) => {
              const next = languages.includes(lang)
                ? languages.filter((l) => l !== lang)
                : [...languages, lang];
              setFieldValue('languages', next, step2ShowErrors);
            };

            const goNext = async () => {
              const stepFields =
                step === 1
                  ? ['photoGallery', 'name', 'dob', 'country', 'gender', 'bio']
                  : step === 2
                    ? ['impressions', 'languages', 'agencyCode']
                    : ['identityProofType', 'identityProofFront', 'identityProofBack', 'profileVideo'];

              if (step === 1) setStep1ShowErrors(true);
              if (step === 2) setStep2ShowErrors(true);

              const nextTouched = {};
              stepFields.forEach((k) => {
                nextTouched[k] = true;
              });
              const merged = { ...touched, ...nextTouched };
              await setTouched(merged, false);
              const nextErrors = await validateForm();
              if (stepFieldsHaveErrors(nextErrors, stepFields)) return;

              if (step === 2) {
                await setTouched(
                  {
                    ...merged,
                    identityProofType: false,
                    identityProofFront: false,
                    identityProofBack: false,
                  },
                  false,
                );
                setErrors((prev) => {
                  const next = { ...(prev || {}) };
                  delete next.identityProofType;
                  delete next.identityProofFront;
                  delete next.identityProofBack;
                  return next;
                });
              }

              setStep((s) => s + 1);
            };

            const gallery = values.photoGallery || [null, null, null];
            const photoGalleryErr = photoGalleryErrorMessage(errors);
            const showPhotoGalleryErr = touched.photoGallery && photoGalleryErr;

            const videoPreviews = useMemo(() => {
              const urls = [];
              const toRevoke = [];
              (values.profileVideo || []).forEach((f) => {
                if (!f) return urls.push(null);
                try {
                  const u = URL.createObjectURL(f);
                  urls.push(u);
                  toRevoke.push(u);
                } catch {
                  urls.push(null);
                }
              });
              return { urls, toRevoke };
              // eslint-disable-next-line react-hooks/exhaustive-deps
            }, [values.profileVideo]);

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

            useEffect(() => {
              if (step !== 3) return;
              setTouched(
                {
                  ...(touched || {}),
                  identityProofType: false,
                  identityProofFront: false,
                  identityProofBack: false,
                },
                false,
              );
              setErrors((prev) => {
                if (!prev) return prev;
                const next = { ...prev };
                delete next.identityProofType;
                delete next.identityProofFront;
                delete next.identityProofBack;
                return next;
              });
              // eslint-disable-next-line react-hooks/exhaustive-deps
            }, [step]);

            return (
              <form onSubmit={handleSubmit} className="space-y-8" noValidate>
                {submitError ? (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
                    {submitError}
                  </div>
                ) : null}
                {step === 1 ? (
                  <div className="space-y-8">
                    <section>
                      <h3 className="mb-4 text-lg font-semibold text-white">{t('upload_your_images')}</h3>
                      <div className="grid grid-cols-3 gap-4">
                          <ImageUploader
                            value={gallery[0]}
                            onChange={(f) => {
                              const next = [...gallery];
                              next[0] = f;
                              setFieldValue('photoGallery', next, step1ShowErrors);
                            }}
                            label={t('profile_image')}
                            hasError={Boolean(showPhotoGalleryErr)}
                          />
                        {[1, 2].map((i) => (
                          <ImageUploader
                            key={i}
                            value={gallery[i]}
                            onChange={(f) => {
                              const next = [...gallery];
                              next[i] = f;
                              setFieldValue('photoGallery', next, step1ShowErrors);
                            }}
                            className="cursor-pointer!"
                            hasError={Boolean(showPhotoGalleryErr)}
                          />
                        ))}
                      </div>
                      {showPhotoGalleryErr ? (
                        <p className="mt-2 text-xs text-destructive">{photoGalleryErr}</p>
                      ) : null}
                    </section>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label={t('name')} error={touched.name ? errors.name : null}>
                        <input
                          value={values.name}
                          onChange={(e) => {
                            setFieldValue('name', e.target.value, step1ShowErrors);
                          }}
                          placeholder={t('enter_your_name')}
                          className={cn(inputCls, touched.name && errors.name && errBorderCls)}
                        />
                      </Field>
                      <Field label={t('date_of_birth')} error={touched.dob ? errors.dob : null}>
                        <DatePickerField
                          value={values.dob}
                          onChange={(next) => {
                            setFieldValue('dob', next, step1ShowErrors);
                          }}
                          className={cn(
                            inputCls,
                            'cursor-pointer! text-foreground',
                            touched.dob && errors.dob && errBorderCls,
                          )}
                          max={new Date().toISOString().slice(0, 10)}
                          fromYear={new Date().getFullYear() - 120}
                          toYear={new Date().getFullYear()}
                          placeholder={t('date_of_birth')}
                          aria-label={t('date_of_birth')}
                        />
                      </Field>
                      <Field label={t('country')} error={touched.country ? errors.country : null}>
                        <CountrySelect
                          value={values.country}
                          onChange={(next) => {
                            setFieldValue('country', next, step1ShowErrors);
                          }}
                          countries={countries}
                          className={cn(inputCls,'cursor-pointer!', touched.country && errors.country && errBorderCls)}
                          placeholder={t('search_country')}
                        />
                      </Field>
                      <Field label={t('gender')} error={touched.gender ? errors.gender : null}>
                        <div className="grid grid-cols-2 gap-3">
                          {['male', 'female'].map((g) => {
                            const active = values.gender === g;
                            const genderErr = touched.gender && errors.gender;
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => {
                                  setFieldValue('gender', g, step1ShowErrors);
                                }}
                                className={cn(
                                  'flex h-12 items-center justify-between rounded-xl border px-4 text-sm font-medium capitalize transition text-foreground cursor-pointer!',
                                  active
                                    ? 'border-[#B026FF] bg-[#B026FF]/20'
                                    : 'border-border/60 bg-input/40',
                                  genderErr && 'border-destructive/90 ring-1 ring-destructive/35',
                                )}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="text-lg text-foreground-secondary">{g === 'male' ? '👨' : '👩'}</span>
                                  {g}
                                </span>
                                <span
                                  className={`h-4 w-4 rounded-full border-2 ${
                                    active ? 'border-[#B026FF] bg-[#B026FF]' : 'border-[#B026FF]/60'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </Field>
                    </div>

                    <Field label={t('bio')} error={touched.bio ? errors.bio : null}>
                      <textarea
                        value={values.bio}
                          onChange={(e) => {
                          setFieldValue('bio', e.target.value, step1ShowErrors);
                        }}
                        placeholder={t('tell_us_about_yourself')}
                        rows={4}
                        className={cn(
                          'rounded-xl border border-border/60 bg-input/40 w-full px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#B026FF] focus:outline-none focus:ring-1 focus:ring-[#B026FF]/40 transition',
                          touched.bio && errors.bio && errBorderCls,
                        )}
                      />
                    </Field>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="space-y-8">
                    <section>
                      <h3 className="mb-1 text-lg font-semibold text-white">{t('select_impression')}</h3>
                      <p className="mb-4 text-xs text-white/60">{t('pickup_traits_that_describe_you')}</p>
                      <div className="flex flex-wrap gap-2">
                        {(impressionOptions || []).map((opt) => {
                          const item = opt?.label || opt?.value;
                          if (!item) return null;
                          const active = impressions.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleImpression(item)}
                              className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                                active
                                  ? 'border-transparent text-foreground'
                                  : 'border-border/60 bg-input/40 text-foreground-secondary !hover:text-foreground'
                              }`}
                              style={active ? { background: 'var(--gradient-primary)' } : undefined}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                      {touched.impressions && errors.impressions ? (
                        <p className="mt-2 text-xs text-destructive">{errors.impressions}</p>
                      ) : null}
                    </section>

                    <Field
                      label={t('select_multiple_languages')}
                      error={touched.languages ? errors.languages : null}
                    >
                      <LanguageMultiSelect
                        value={languages}
                        onToggle={toggleLanguage}
                        options={languageOptions}
                        className={cn(inputCls, touched.languages && errors.languages && errBorderCls)}
                        hasError={Boolean(touched.languages && errors.languages)}
                        placeholder="Select Language"
                      />
                    </Field>

                    {languages.length ? (
                      <section>
                        <h4 className="mb-3 text-sm font-semibold text-white/60">{t('my_languages')}</h4>
                        <div className="flex flex-wrap gap-2">
                          {languages.map((code) => {
                            const opt = (languageOptions || []).find((o) => o.value === code);
                            const display = opt?.label || code;
                            return (
                            <span
                              key={code}
                              className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card/60 px-3 py-2 text-sm text-white"
                            >
                              {display}
                              <button
                                type="button"
                                onClick={() => toggleLanguage(code)}
                                className="text-white/60 hover:text-destructive"
                                aria-label={`Remove ${display}`}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </span>
                            );
                          })}
                        </div>
                      </section>
                    ) : null}

                    <Field label={t('agency_code')} error={touched.agencyCode ? errors.agencyCode : null}>
                      <input
                        value={values.agencyCode}
                          onChange={(e) => {
                          setFieldValue('agencyCode', e.target.value, step2ShowErrors);
                        }}
                        placeholder={t('enter_agency_code')}
                        className={cn(inputCls, touched.agencyCode && errors.agencyCode && errBorderCls)}
                      />
                    </Field>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className="space-y-8">
                    <Field
                      label={t('select_document_type')}
                      error={step3ShowErrors ? errors.identityProofType : null}
                    >
                      <IdentityDocumentSelect
                        value={values.identityProofType}
                          onChange={(next) => {
                          setFieldValue('identityProofType', next, step3ShowErrors);
                        }}
                        options={identityOptions}
                        className={inputCls}
                        placeholder={t('select_document_type')}
                        hasError={Boolean(step3ShowErrors && errors.identityProofType)}
                      />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        { name: 'identityProofFront', label: `${t('upload_id')} (${t('front')})` },
                        { name: 'identityProofBack', label: `${t('upload_id')} (${t('back')})` },
                      ].map(({ name, label }) => {
                        const file = values[name];
                        const err = step3ShowErrors ? errors[name] : null;
                        return (
                          <div
                            key={name}
                            className={cn(
                              'rounded-2xl border bg-card/40 p-6',
                              err ? 'border-destructive/70' : 'border-border/60',
                            )}
                          >
                            <div className="flex flex-col items-center gap-3">
                              <div className="flex h-20 w-24 items-center justify-center rounded-2xl glass border-none! overflow-hidden">
                                {file ? (
                                  <IdFilePreview file={file} />
                                ) : (
                                  <IdCard className="h-10 w-10 text-foreground-secondary" />
                                )}
                              </div>
                              <p className="text-sm font-medium text-foreground-secondary">{label}</p>
                              <label className="cursor-pointer rounded-full border border-border/60 px-6 py-2 text-sm font-semibold transition text-foreground-secondary glass-2 border-none!">
                                {file ? t('replace') : t('attach')}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0] ?? null;
                                    setFieldValue(name, f, step3ShowErrors);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {file ? (
                                <p className="truncate text-xs text-foreground-secondary">{file?.name}</p>
                              ) : null}
                              {err ? <p className="text-xs text-destructive">{err}</p> : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <section>
                      <h3 className="mb-3 text-sm font-semibold text-white/70">{t('profile_video')}</h3>
                      <div className="flex flex-wrap gap-4">
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="cursor-pointer flex h-44 w-36 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/70 bg-card/40 text-muted-foreground transition hover:border-primary/60 hover:text-primary"
                        >
                          <UploadCloud className="h-10 w-10 text-foreground-secondary" />
                          <span className="text-sm font-medium text-foreground-secondary">{t('upload_video')}</span>
                          <span className="rounded-full border border-border/60 px-4 py-1 text-xs font-semibold text-foreground-secondary glass-2 border-none!">
                            {t('upload')}
                          </span>
                        </button>
                        <input
                          ref={videoInputRef}
                          type="file"
                          accept="video/*"
                          multiple
                          className="hidden"
                            onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length) setFieldValue('profileVideo', [...(values.profileVideo || []), ...files], step3ShowErrors);
                            e.target.value = '';
                          }}
                        />

                        {(values.profileVideo || []).map((vf, idx) => (
                          <div key={`${vf?.name || 'video'}-${idx}`} className="relative h-44 w-36 overflow-hidden rounded-2xl bg-card/60">
                            {videoPreviews.urls[idx] ? (
                              <video
                                ref={(el) => {
                                  videoRefs.current[idx] = el;
                                }}
                                src={videoPreviews.urls[idx]}
                                className="h-full w-full object-cover"
                                muted={playingIndex !== idx}
                                playsInline
                                onPause={() => {
                                  setPlayingIndex((p) => (p === idx ? -1 : p));
                                }}
                                onEnded={() => {
                                  setPlayingIndex((p) => (p === idx ? -1 : p));
                                }}
                              />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center text-white/50 text-xs">
                                {t('video')}
                              </div>
                            )}
                            <div className="absolute inset-0 flex items-center justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  const el = videoRefs.current[idx];
                                  if (!el) return;
                                  try {
                                    if (playingIndex === idx && !el.paused) {
                                      el.pause();
                                      setPlayingIndex(-1);
                                      return;
                                    }
                                    videoRefs.current.forEach((v, i) => {
                                      if (!v) return;
                                      if (i !== idx) {
                                        try {
                                          v.pause();
                                          v.currentTime = 0;
                                        } catch {
                                          // ignore
                                        }
                                      }
                                    });
                                    setPlayingIndex(idx);
                                    el.currentTime = 0;
                                    void el.play().catch(() => {
                                      setPlayingIndex(-1);
                                    });
                                  } catch {
                                    // ignore
                                  }
                                }}
                                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/30 text-foreground-secondary cursor-pointer"
                                aria-label={playingIndex === idx ? t('pause') : t('play')}
                              >
                                {playingIndex === idx ? (
                                  <Pause className="h-5 w-5 fill-current" />
                                ) : (
                                  <Play className="h-5 w-5 fill-current" />
                                )}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...(values.profileVideo || [])];
                                next.splice(idx, 1);
                                setFieldValue('profileVideo', next);
                                setPlayingIndex((p) => (p === idx ? -1 : p));
                              }}
                              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-destructive text-destructive-foreground cursor-pointer"
                              aria-label={t('remove_video')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {step3ShowErrors && errors.profileVideo ? (
                        <p className="mt-2 text-xs text-destructive">{errors.profileVideo}</p>
                      ) : null}
                    </section>
                  </div>
                ) : null}

                <div className="flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-between">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => setStep(step - 1)}
                      className="h-12 rounded-full border border-border/60 px-8 text-white hover:bg-white/5 transition-colors inline-flex items-center justify-center cursor-pointer"
                    >
                      <ArrowLeft className="mr-2 h-4 w-4" />
                      {t('back')}
                    </button>
                  ) : (
                    <div />
                  )}

                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={goNext}
                      className="h-12 rounded-full px-12 text-base font-semibold text-foreground transition hover:opacity-90 cursor-pointer"
                      style={{ background: 'var(--gradient-primary)' }}
                    >
                      {t('next')}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      onClick={() => {
                        setStep3ShowErrors(true);
                        handleSubmit();
                      }}
                      disabled={submitting}
                      className="h-12 rounded-full px-8 text-base font-semibold text-foreground transition cursor-pointer disabled:opacity-60"
                      style={{ background: 'var(--gradient-primary)' }}
                    >
                      {submitting ? t('sending') : t('send_verification_request')}
                    </button>
                  )}
                </div>
              </form>
            );
          }}
        </Formik>
      </div>
    </div>
  );
}

