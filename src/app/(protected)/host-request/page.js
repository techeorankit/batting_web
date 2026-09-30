"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { buildLanguageSelectOptions } from "@/lib/languages";
import {
  fetchIdentityDocuments,
  fetchPersonalityImpressions,
  startHostRequestResubmission,
  verifyHostRequestStatus,
} from "@/store/slices/hostRequestSlice";
import HostRequestWizard from "@/components/host-request/HostRequestWizard";
import { useT } from "@/lib/translate";
import { buildImageUrl } from "@/lib/api";

export default function HostRequestPage() {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const fcmToken = useSelector((s) => s.auth.fcmToken);
  const authUser = useSelector((s) => s.auth.user);
  const profileUser = useSelector((s) => s.userProfile.profileUser);
  const isHost = useSelector((s) => s.userProfile.isHost);
  const hostRequest = useSelector((s) => s.hostRequest);

  const [countries, setCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [countriesError, setCountriesError] = useState(null);
  const [languagesCatalog, setLanguagesCatalog] = useState({});

  useEffect(() => {
    if (!isHost) return;
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.replace("/profile");
  }, [isHost, router]);

  useEffect(() => {
    if (isHost) return;
    if (hostRequest?.status !== null) return;
    if (hostRequest?.loading) return;
    if (hostRequest?.error) return;
    dispatch(verifyHostRequestStatus());
  }, [isHost, hostRequest?.status, hostRequest?.loading, hostRequest?.error, dispatch]);

  useEffect(() => {
    let cancelled = false;
    setCountriesLoading(true);
    setCountriesError(null);
    (async () => {
      try {
        const [cRes, lRes] = await Promise.all([
          fetch("/countries.json", { cache: "force-cache" }),
          fetch("/languages.json", { cache: "force-cache" }),
        ]);
        if (!cRes.ok) throw new Error("Failed to load countries");
        const data = await cRes.json();
        if (cancelled) return;
        setCountries(Array.isArray(data) ? data : []);
        if (!cancelled && lRes.ok) {
          const langData = await lRes.json();
          if (langData && typeof langData === "object") setLanguagesCatalog(langData);
        }
      } catch (e) {
        if (cancelled) return;
        setCountriesError(e?.message || "Failed to load countries");
        setCountries([]);
      } finally {
        if (!cancelled) setCountriesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const languageOptions = useMemo(
    () => buildLanguageSelectOptions(languagesCatalog),
    [languagesCatalog],
  );

  const initialDisplayName = useMemo(
    () =>
      String(profileUser?.name || authUser?.name || authUser?.username || "").trim(),
    [profileUser, authUser],
  );
  const initialEmail = useMemo(
    () => String(profileUser?.email || authUser?.email || "").trim(),
    [profileUser, authUser],
  );
  const initialDob = useMemo(
    () =>
      String(profileUser?.dob || authUser?.dob || profileUser?.dateOfBirth || authUser?.dateOfBirth || "").trim(),
    [profileUser, authUser],
  );

  useEffect(() => {
    if (isHost) return;
    if (hostRequest?.personalityImpressionsLoading) return;
    if (Array.isArray(hostRequest?.personalityImpressions) && hostRequest.personalityImpressions.length) return;
    dispatch(fetchPersonalityImpressions());
  }, [
    isHost,
    hostRequest?.personalityImpressionsLoading,
    hostRequest?.personalityImpressions,
    dispatch,
  ]);

  useEffect(() => {
    if (isHost) return;
    if (hostRequest?.identityDocumentsLoading) return;
    if (Array.isArray(hostRequest?.identityDocuments) && hostRequest.identityDocuments.length) return;
    dispatch(fetchIdentityDocuments());
  }, [
    isHost,
    hostRequest?.identityDocumentsLoading,
    hostRequest?.identityDocuments,
    dispatch,
  ]);

  const pageLoading =
    !isHost &&
    ((hostRequest?.loading && hostRequest?.status === null) ||
      countriesLoading ||
      hostRequest?.personalityImpressionsLoading ||
      hostRequest?.identityDocumentsLoading);

  const showRequestSubmitted = !isHost && hostRequest?.status === true;
  const showForm = isHost ? false : hostRequest?.status === false;

  const canRetryStatus = !isHost && hostRequest?.error && !hostRequest?.loading;

  useEffect(() => {
    if (isHost) return;
    if (!showRequestSubmitted) return;
    if (hostRequest?.requestCode !== 2) return;
    router.replace("/profile");
  }, [isHost, showRequestSubmitted, hostRequest?.requestCode, router]);

  return (
    <div className="mx-auto max-w-4xl px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      {pageLoading ? (
        <div className="rounded-3xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm sm:p-8">
          <div className="flex flex-col items-center justify-center py-10">
            <div className="w-14 h-14 border-4 border-[#6b46c1]/10 border-t-[#6b46c1] rounded-full animate-spin mb-4" />
            <p className="text-white/75">{t('loading')}</p>
          </div>
        </div>
      ) : null}

      {!pageLoading && canRetryStatus ? (
        <div className="rounded-3xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm sm:p-8">
          <div className="space-y-4">
            <p className="text-red-400 text-sm">{hostRequest.error}</p>
            <button
              type="button"
              onClick={() => dispatch(verifyHostRequestStatus())}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white font-medium hover:opacity-90 transition-opacity"
            >
              {t('retry')}
            </button>
          </div>
        </div>
      ) : null}

      {!pageLoading && !canRetryStatus && showRequestSubmitted ? (
        <div className="rounded-3xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm sm:p-8">
          <div className="space-y-4">
            {(() => {
              const code = hostRequest?.requestCode;
              const details = hostRequest?.details || {};
              const statusMeta =
                code === 1
                  ? { label: "Pending", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" }
                  : code === 2
                    ? { label: "Accepted", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" }
                    : code === 3
                      ? { label: "Rejected", cls: "border-red-500/40 bg-red-500/10 text-red-300" }
                      : { label: "Submitted", cls: "border-white/10 bg-black/10 text-white/70" };

              const profileImageUrl = buildImageUrl(details?.image);
              const gallery = Array.isArray(details?.photoGallery) ? details.photoGallery : [];

              return (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-white font-semibold text-lg">{t("request_already_submitted")}</h2>
                      <p className="text-white/70 text-sm">
                        {t("your_host_request_has_already_been_submitted_we_ll_notify_you_once_it_s_reviewed")}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.cls}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {details?.appliedDate ? (
                    <p className="text-xs text-white/60">
                      <span className="text-white/70">Submitted:</span> {String(details.appliedDate)}
                    </p>
                  ) : null}

                  <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-white/60">Profile image</p>
                      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/10 aspect-[3/4]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={profileImageUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                          <p className="text-xs font-semibold text-white/60">{t("name")}</p>
                          <p className="text-sm text-white mt-1">{details?.name || "-"}</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                          <p className="text-xs font-semibold text-white/60">{t("date_of_birth")}</p>
                          <p className="text-sm text-white mt-1">{details?.dob || "-"}</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                          <p className="text-xs font-semibold text-white/60">{t("gender")}</p>
                          <p className="text-sm text-white mt-1">{details?.gender || "-"}</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                          <p className="text-xs font-semibold text-white/60">{t("country")}</p>
                          <p className="text-sm text-white mt-1">
                            {details?.countryFlagImage ? (
                              <span className="mr-2">{String(details.countryFlagImage)}</span>
                            ) : null}
                            {details?.country || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                        <p className="text-xs font-semibold text-white/60">{t("bio")}</p>
                        <p className="text-sm text-white/80 mt-2 whitespace-pre-wrap">
                          {details?.bio || "-"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white/60">Photo gallery</p>
                    {gallery.length ? (
                      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                        {gallery.map((p, idx) => {
                          const url = buildImageUrl(p);
                          return (
                            <div
                              key={`${p || "photo"}-${idx}`}
                              className="overflow-hidden rounded-xl border border-white/10 bg-black/10 aspect-square"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={url} alt="" className="h-full w-full object-cover" />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-white/60">-</p>
                    )}
                  </div>

                  {hostRequest?.requestCode === 3 ? (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => dispatch(startHostRequestResubmission())}
                        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#B026FF] to-[#E879F9] text-white font-medium hover:opacity-90 transition-opacity"
                      >
                        Submit again
                      </button>
                    </div>
                  ) : null}
                </>
              );
            })()}
          </div>
        </div>
      ) : null}

      {!pageLoading && !canRetryStatus && showForm ? (
        <div className="space-y-6">
          {countriesError ? (
            <p className="text-red-400 text-sm">{countriesError}</p>
          ) : null}
          {hostRequest?.personalityImpressionsError ? (
            <p className="text-red-400 text-sm">
              {hostRequest.personalityImpressionsError}
            </p>
          ) : null}
          {hostRequest?.identityDocumentsError ? (
            <p className="text-red-400 text-sm">
              {hostRequest.identityDocumentsError}
            </p>
          ) : null}

          <HostRequestWizard
            fcmToken={fcmToken}
            countries={countries}
            languageOptions={languageOptions}
            impressionOptions={hostRequest?.personalityImpressions || []}
            identityDocuments={hostRequest?.identityDocuments || []}
            initialDisplayName={initialDisplayName}
            initialEmail={initialEmail}
            initialDob={initialDob}
            onSubmitted={() => {
              dispatch(verifyHostRequestStatus());
            }}
          />
        </div>
      ) : null}

      {!pageLoading &&
      !canRetryStatus &&
      !showRequestSubmitted &&
      !showForm ? (
        <div className="rounded-3xl border border-border/60 bg-card/40 p-5 backdrop-blur-sm sm:p-8">
          <div className="space-y-3">
            {isHost ? (
              <p className="text-white/75">{t('you_are_already_a_host')}</p>
            ) : (
              <p className="text-white/75">
                {t('unable_to_determine_host_request_status')}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
