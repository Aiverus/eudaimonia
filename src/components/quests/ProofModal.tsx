"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Crown,
  HardDrive,
  ImagePlus,
  Link2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  getBossCriteriaStatus,
  getTierLabel,
  getWeeklyPrerequisiteStatus,
  validateBossProof,
  validateDailyProof,
  validateWeeklyProof,
  type CharacterState,
  type MilestoneTier,
  type Quest,
  type QuestProofInput,
  type Skill,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import {
  compressProofImage,
  formatBytes,
  getLocalProofObjectUrl,
  isCloudProofPath,
  isIdbProofRef,
  saveLocalProofBlob,
} from "@/lib/storage/proofMedia";
import {
  getSignedProofImageUrl,
  uploadBossProofImage,
} from "@/lib/storage/supabase";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";

interface PendingCompressedImage {
  blob: Blob;
  previewUrl: string;
  mimeType: "image/webp" | "image/jpeg";
  bytes: number;
}

interface ProofModalProps {
  quest: Quest;
  skill?: Skill;
  state?: CharacterState;
  onClose: () => void;
  onSubmit: (proof: QuestProofInput) => { ok: boolean; error?: string };
}

export function ProofModal({
  quest,
  skill,
  state: propState,
  onClose,
  onSubmit,
}: ProofModalProps) {
  const { state: ctxState, cloudEmail } = useGame();
  const { lang, dict, interpolate } = useLanguage();
  const state = propState ?? ctxState;

  const [proofText, setProofText] = useState(quest.proofText ?? "");
  const [proofUrl, setProofUrl] = useState(quest.proofUrl ?? "");
  const [proofOutcomeMetric, setProofOutcomeMetric] = useState(
    quest.proofOutcomeMetric ?? ""
  );
  const [proofPrerequisiteOverride, setProofPrerequisiteOverride] = useState(
    quest.proofPrerequisiteOverride ?? ""
  );
  const [proofReflection, setProofReflection] = useState(quest.proofReflection ?? "");
  const [existingImageRef, setExistingImageRef] = useState<string | undefined>(
    quest.proofImageDataUrl
  );
  const [existingImageBytes, setExistingImageBytes] = useState<number | undefined>(
    quest.proofImageBytes
  );
  const [existingPreviewUrl, setExistingPreviewUrl] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<PendingCompressedImage | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [submittingImage, setSubmittingImage] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImageRef = useRef<PendingCompressedImage | null>(null);
  pendingImageRef.current = pendingImage;

  const isVi = lang === "vi";

  // Revoke any active compressed preview ObjectURL on unmount
  useEffect(() => {
    return () => {
      if (
        pendingImageRef.current?.previewUrl &&
        pendingImageRef.current.previewUrl.startsWith("blob:")
      ) {
        URL.revokeObjectURL(pendingImageRef.current.previewUrl);
      }
    };
  }, []);

  // Resolve existing image ref (idb:, cloud path, or direct URL) if quest already had one
  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    if (!existingImageRef) {
      setExistingPreviewUrl(null);
      return;
    }

    const trimmed = existingImageRef.trim();
    if (
      trimmed.startsWith("data:image/") ||
      trimmed.startsWith("blob:") ||
      /^https?:\/\//i.test(trimmed)
    ) {
      setExistingPreviewUrl(trimmed);
      return;
    }

    if (isIdbProofRef(trimmed)) {
      void getLocalProofObjectUrl(trimmed).then((url) => {
        if (!active) {
          if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }
        createdBlobUrl = url;
        setExistingPreviewUrl(url);
      });
    } else if (isCloudProofPath(trimmed)) {
      void getSignedProofImageUrl(trimmed).then((url) => {
        if (!active) return;
        setExistingPreviewUrl(url);
      });
    } else {
      setExistingPreviewUrl(null);
    }

    return () => {
      active = false;
      if (createdBlobUrl && createdBlobUrl.startsWith("blob:")) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [existingImageRef]);

  const effectiveProofImageRef =
    pendingImage?.previewUrl ?? existingImageRef;

  const isBoss = quest.type === "boss";
  const isWeekly = quest.type === "weekly";
  const isPunishment = quest.type === "punishment";
  const usesDailyProofValidation = !isBoss && !isWeekly;

  const dailyCheck = useMemo(
    () => validateDailyProof(proofText, lang),
    [proofText, lang]
  );
  const trimmedProofLen = proofText.trim().length;

  const weeklyPrereq = useMemo(() => {
    if (!isWeekly || !state) return null;
    return getWeeklyPrerequisiteStatus(state, quest);
  }, [isWeekly, state, quest]);

  const bossStatus = useMemo(() => {
    if (!isBoss || !state) return null;
    return getBossCriteriaStatus(
      state,
      quest,
      {
        proofText,
        proofUrl: proofUrl.trim() || undefined,
        proofOutcomeMetric,
        proofReflection,
        proofImageDataUrl: effectiveProofImageRef,
      },
      lang
    );
  }, [
    isBoss,
    state,
    quest,
    proofText,
    proofUrl,
    proofOutcomeMetric,
    proofReflection,
    effectiveProofImageRef,
    lang,
  ]);

  const bossTier: MilestoneTier = (quest.tier ??
    Math.min(4, Math.max(1, quest.chapterIndex))) as MilestoneTier;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setQuotaExceeded(false);
    setCompressingImage(true);

    try {
      const res = await compressProofImage(file);
      if (!res.ok) {
        if (res.code === "INVALID_IMAGE") {
          setError(
            isVi
              ? "Vui lòng chọn tệp ảnh hợp lệ (PNG, JPG, WebP hoặc GIF)."
              : "Please select a valid image file (PNG, JPG, WebP, or GIF)."
          );
        } else if (res.code === "FILE_TOO_LARGE") {
          setError(
            isVi
              ? "Ảnh vượt quá giới hạn 5 MB. Vui lòng chọn ảnh nhỏ hơn."
              : "Image exceeds the 5 MB raw file limit. Please choose a smaller image."
          );
        } else {
          setError(
            isVi
              ? "Không thể nén ảnh minh chứng. Vui lòng thử tệp khác."
              : res.message || "Failed to compress proof image. Please try another file."
          );
        }
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      setPendingImage((prev) => {
        if (prev?.previewUrl && prev.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(prev.previewUrl);
        }
        return {
          blob: res.blob,
          previewUrl: res.previewUrl,
          mimeType: res.mimeType,
          bytes: res.bytes,
        };
      });
      setExistingImageRef(undefined);
      setExistingImageBytes(undefined);
    } catch (err) {
      setError(
        isVi
          ? "Không thể nén ảnh minh chứng. Vui lòng thử tệp khác."
          : err instanceof Error
          ? err.message
          : dict.proof.errProcessImage
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setCompressingImage(false);
    }
  }

  function handleRemoveImage() {
    setPendingImage((prev) => {
      if (prev?.previewUrl && prev.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    setExistingImageRef(undefined);
    setExistingImageBytes(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setQuotaExceeded(false);
    setError(null);
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (compressingImage || submittingImage) return;

    const cleanedUrl = proofUrl.trim();
    if (cleanedUrl && !/^https?:\/\//i.test(cleanedUrl)) {
      setError(dict.proof.errInvalidUrl);
      return;
    }

    const validationPayload: QuestProofInput = {
      proofText,
      proofUrl: cleanedUrl || undefined,
      proofImageDataUrl: effectiveProofImageRef,
      proofImageBytes: pendingImage?.bytes ?? existingImageBytes,
      proofOutcomeMetric: proofOutcomeMetric.trim() || undefined,
      proofPrerequisiteOverride: proofPrerequisiteOverride.trim() || undefined,
      proofReflection: proofReflection.trim() || undefined,
    };

    if (usesDailyProofValidation) {
      const check = validateDailyProof(proofText, lang);
      if (!check.valid) {
        setError(check.error || dict.proof.errDailyMin);
        return;
      }
    } else if (isWeekly && state) {
      const check = validateWeeklyProof(state, quest, validationPayload, lang);
      if (!check.valid) {
        setError(check.error || dict.proof.errWeeklyFields);
        return;
      }
    } else if (isBoss && state) {
      const check = validateBossProof(state, quest, validationPayload, lang);
      if (!check.valid) {
        setError(
          check.error ||
            interpolate(dict.proof.errBossCriteria, {
              total: check.status.totalCount,
              met: check.status.metCount,
            })
        );
        return;
      }
    }

    let finalImageRef = existingImageRef;
    let finalImageBytes = existingImageBytes;

    if (pendingImage) {
      setSubmittingImage(true);
      setError(null);
      setQuotaExceeded(false);

      try {
        if (cloudEmail) {
          const uploadRes = await uploadBossProofImage(
            pendingImage.blob,
            quest.id,
            pendingImage.mimeType
          );
          if (!uploadRes.ok) {
            if (uploadRes.quotaExceeded) {
              setQuotaExceeded(true);
              setError(
                isVi
                  ? "Dung lượng ảnh đám mây đã đầy. Hãy xóa ảnh cũ trong Nhật ký hoặc nâng cấp Pro (500 MB) — nội dung minh chứng bạn đang nhập vẫn được giữ nguyên."
                  : "Your cloud proof storage quota is full. Delete older proof images in Chronicle or upgrade to Pro (500 MB) — your typed proof text is safe."
              );
            } else {
              setError(uploadRes.error || dict.proof.errUploadFailed);
            }
            return;
          }
          finalImageRef = uploadRes.path;
          finalImageBytes = uploadRes.bytes;
        } else {
          const idbRef = await saveLocalProofBlob(pendingImage.blob, {
            isGuestOnly: true,
          });
          finalImageRef = idbRef;
          finalImageBytes = pendingImage.bytes;
        }
      } catch (err) {
        setError(
          isVi
            ? "Không thể lưu ảnh minh chứng. Vui lòng thử lại."
            : err instanceof Error
            ? err.message
            : dict.proof.errUploadFailed
        );
        return;
      } finally {
        setSubmittingImage(false);
      }
    }

    const payload: QuestProofInput = {
      ...validationPayload,
      proofImageDataUrl: finalImageRef,
      proofImageBytes: finalImageBytes,
    };

    const res = onSubmit(payload);
    if (!res.ok) {
      if (pendingImage && finalImageRef) {
        if (pendingImage.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(pendingImage.previewUrl);
        }
        setPendingImage(null);
        setExistingImageRef(finalImageRef);
        setExistingImageBytes(finalImageBytes);
      }
      setError(res.error || dict.proof.errGenericSubmit);
      return;
    }
    onClose();
  }

  const bossProgressRatio =
    bossStatus && bossStatus.totalCount > 0
      ? Math.max(0, Math.min(1, bossStatus.metCount / bossStatus.totalCount))
      : 0;
  const bossProgressPercent = Math.round(bossProgressRatio * 100);

  const weeklyPrereqRatio =
    weeklyPrereq && weeklyPrereq.requiredCount > 0
      ? Math.max(0, Math.min(1, weeklyPrereq.completedCount / weeklyPrereq.requiredCount))
      : 0;
  const weeklyPrereqPercent = Math.round(weeklyPrereqRatio * 100);

  const isBusy = compressingImage || submittingImage;
  const submitDisabled = isBusy || (isBoss && bossStatus ? !bossStatus.allMet : false);
  const previewSrc = pendingImage?.previewUrl ?? existingPreviewUrl;
  const hasAttachedImage = Boolean(pendingImage || existingImageRef);
  const compressedSizeLabel = pendingImage
    ? `${pendingImage.mimeType === "image/webp" ? "WebP" : "JPEG"} · ${formatBytes(
        pendingImage.bytes
      )}`
    : typeof existingImageBytes === "number" && existingImageBytes > 0
    ? formatBytes(existingImageBytes)
    : null;

  return (
    <ModalPortal onClose={onClose} ariaLabel={quest.title}>
      <TavernCard
        variant={isPunishment ? "crimson" : isBoss ? "amber" : "elevated"}
        className="eu-modal-enter my-auto w-full max-w-lg p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                {isPunishment ? (
                  dict.proof.tagRecovery
                ) : isBoss ? (
                  <>
                    <Crown className="h-3 w-3" />
                    {dict.proof.tagBoss}
                  </>
                ) : isWeekly ? (
                  <>
                    <Sparkles className="h-3 w-3" />
                    {dict.proof.tagWeekly}
                  </>
                ) : (
                  dict.proof.tagDaily
                )}
              </p>
              {isBoss && (
                <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                  {interpolate(dict.common.tierBadge, {
                    tier: bossTier,
                    label: getTierLabel(bossTier, lang),
                  })}
                </span>
              )}
            </div>
            <h2 className="font-display mt-1 text-lg font-semibold text-parchment">
              {quest.title}
            </h2>
            <p className="mt-0.5 text-xs text-ash">
              {skill ? `${skill.name} • ` : ""}
              <span className="font-mono-num text-amber-lantern">
                {interpolate(dict.common.xpAmount, { xp: quest.xpReward })}
              </span>
              {quest.servesGoal ? ` • ${dict.tavern.servesPrefix} ${quest.servesGoal}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.proof.closeAria}
            className="rounded-lg p-1 text-ash hover:bg-tavern-walnut hover:text-parchment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-divider my-4" />

        <form onSubmit={handleConfirm} className="space-y-4">
          {/* 90-DAY CHAPTER BOSS: Live Multi-Criteria Checklist + Progress Bar */}
          {isBoss && bossStatus && (
            <div className="rounded-xl border border-amber-lantern/25 bg-tavern-bg p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-parchment">
                  {dict.proof.deliverableChecklist}
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    bossStatus.allMet ? "text-verdant" : "text-amber-lantern"
                  }`}
                >
                  {interpolate(dict.proof.criteriaMet, {
                    met: bossStatus.metCount,
                    total: bossStatus.totalCount,
                  })}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label={dict.proof.criteriaProgressAria}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={bossProgressPercent}
                className="eu-progress-track mt-2 h-1.5 w-full"
              >
                <div
                  className={`eu-progress-fill ${
                    bossStatus.allMet ? "eu-progress-fill--verdant" : ""
                  }`.trim()}
                  style={{ "--progress-ratio": bossProgressRatio } as React.CSSProperties}
                />
              </div>

              <ul className="mt-3 space-y-1.5">
                {bossStatus.criteria.map((c) => (
                  <li
                    key={c.id}
                    className={`flex items-start gap-2 text-[11px] leading-snug ${
                      c.met ? "text-parchment/90" : "text-ash"
                    }`}
                  >
                    {c.met ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-verdant" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ash/50" />
                    )}
                    <span>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* WEEKLY STRETCH: Prerequisite Status Banner + Optional Override */}
          {isWeekly && weeklyPrereq && (
            <div className="rounded-xl border border-tavern-border bg-tavern-bg p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-parchment">
                  {dict.proof.weeklyPrerequisite}
                </span>
                <span
                  className={`font-mono-num font-medium ${
                    weeklyPrereq.met ? "text-verdant" : "text-amber-lantern"
                  }`}
                >
                  {interpolate(dict.proof.weeklyPrereqCount, {
                    done: weeklyPrereq.completedCount,
                    required: weeklyPrereq.requiredCount,
                  })}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={dict.proof.weeklyPrereqProgressAria}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={weeklyPrereqPercent}
                className="eu-progress-track mt-2 h-1.5 w-full"
              >
                <div
                  className={`eu-progress-fill ${
                    weeklyPrereq.met ? "eu-progress-fill--verdant" : ""
                  }`.trim()}
                  style={{ "--progress-ratio": weeklyPrereqRatio } as React.CSSProperties}
                />
              </div>
              {!weeklyPrereq.met && (
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-medium text-amber-lantern/90">
                    {dict.proof.overrideLabel}
                  </label>
                  <input
                    type="text"
                    value={proofPrerequisiteOverride}
                    onChange={(e) => {
                      setProofPrerequisiteOverride(e.target.value);
                      setError(null);
                    }}
                    placeholder={dict.proof.overridePlaceholder}
                    className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* WEEKLY STRETCH: Required Measurable Outcome / Number */}
          {isWeekly && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-parchment/90">
                  {dict.proof.weeklyMetricLabel} <span className="text-amber-lantern">*</span>
                </label>
                <span className="font-mono-num text-[11px] text-ash">
                  {dict.proof.weeklyMetricHint}
                </span>
              </div>
              <input
                type="text"
                autoFocus
                value={proofOutcomeMetric}
                onChange={(e) => {
                  setProofOutcomeMetric(e.target.value);
                  setError(null);
                }}
                placeholder={dict.proof.weeklyMetricPlaceholder}
                className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* BOSS: Key Metric / Real Impact */}
          {isBoss && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-parchment/90">
                  {dict.proof.bossMetricLabel} <span className="text-amber-lantern">*</span>
                </label>
                <span
                  className={`font-mono-num text-[11px] ${
                    proofOutcomeMetric.trim().length >= 10 ? "text-verdant" : "text-ash"
                  }`}
                >
                  {interpolate(dict.proof.bossMetricMin, {
                    current: proofOutcomeMetric.trim().length,
                  })}
                </span>
              </div>
              <input
                type="text"
                value={proofOutcomeMetric}
                onChange={(e) => {
                  setProofOutcomeMetric(e.target.value);
                  setError(null);
                }}
                placeholder={dict.proof.bossMetricPlaceholder}
                className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* PRIMARY PROOF SUMMARY / ARTIFACT DESCRIPTION */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-parchment/90">
                {isBoss
                  ? dict.proof.bossArtifactLabel
                  : isWeekly
                  ? dict.proof.weeklySummaryLabel
                  : isPunishment
                  ? dict.proof.recoveryProofLabel
                  : dict.proof.dailyProofLabel}
              </label>
              <span
                className={`font-mono-num text-[11px] ${
                  isBoss
                    ? trimmedProofLen >= 30 || /^https?:\/\/\S+\.\S+/i.test(proofUrl.trim())
                      ? "text-verdant"
                      : "text-ash"
                    : dailyCheck.valid
                    ? "text-verdant"
                    : "text-ash"
                }`}
              >
                {isBoss
                  ? interpolate(dict.proof.bossCharsCount, { current: trimmedProofLen })
                  : interpolate(dict.common.minChars, { current: trimmedProofLen, min: 15 })}
              </span>
            </div>

            {quest.promptHint && !isPunishment && (
              <p className="mb-2 text-[11px] leading-relaxed text-ash">
                {dict.proof.hintPrefix} {quest.promptHint}
              </p>
            )}

            <textarea
              rows={isBoss ? 3 : 3}
              autoFocus={!isWeekly}
              value={proofText}
              onChange={(e) => {
                setProofText(e.target.value);
                setError(null);
              }}
              placeholder={
                isBoss
                  ? dict.proof.bossArtifactPlaceholder
                  : quest.promptHint
                  ? quest.promptHint
                  : dict.proof.dailyProofPlaceholder
              }
              className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
            />

            {usesDailyProofValidation && trimmedProofLen >= 15 && !dailyCheck.valid && !error && (
              <p className="mt-1.5 text-[11px] text-crimson">{dailyCheck.error}</p>
            )}
          </div>

          {/* BOSS: Reflection Summary */}
          {isBoss && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-parchment/90">
                  {dict.proof.bossReflectionLabel}{" "}
                  <span className="text-amber-lantern">*</span>
                </label>
                <span
                  className={`font-mono-num text-[11px] ${
                    proofReflection.trim().length >= 25 ? "text-verdant" : "text-ash"
                  }`}
                >
                  {interpolate(dict.proof.bossReflectionMin, {
                    current: proofReflection.trim().length,
                  })}
                </span>
              </div>
              <textarea
                rows={2}
                value={proofReflection}
                onChange={(e) => {
                  setProofReflection(e.target.value);
                  setError(null);
                }}
                placeholder={dict.proof.bossReflectionPlaceholder}
                className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* LINK (Boss & Weekly) + OPTIONAL PROOF PHOTO (Daily / Weekly / Boss / All) */}
          <div className="space-y-2">
            <div className={isBoss || isWeekly ? "grid gap-3 sm:grid-cols-2" : ""}>
              {(isBoss || isWeekly) && (
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-[11px] text-ash">
                    <Link2 className="h-3.5 w-3.5" />
                    {isBoss ? dict.proof.bossUrlLabel : dict.proof.weeklyUrlLabel}
                  </label>
                  <input
                    type="url"
                    value={proofUrl}
                    onChange={(e) => {
                      setProofUrl(e.target.value);
                      setError(null);
                    }}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-3 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 flex items-center justify-between gap-1.5 text-[11px] text-ash">
                  <span className="inline-flex items-center gap-1.5">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {isBoss || isWeekly
                      ? dict.proof.photoLabel
                      : isVi
                      ? "Ảnh minh chứng (tùy chọn)"
                      : "Proof photo (optional)"}
                  </span>
                  <span className="font-mono-num text-[10px] text-ash/80">
                    {isVi ? "Tối đa 5 MB" : "Max 5 MB"}
                  </span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={isBusy}
                  onChange={handleFileChange}
                  className="block w-full text-xs text-ash file:mr-2 file:rounded-lg file:border file:border-tavern-border file:bg-tavern-walnut file:px-2.5 py-1 file:text-xs file:text-parchment disabled:opacity-50"
                />
              </div>
            </div>

            {!cloudEmail && (
              <p className="flex items-center gap-1.5 text-[11px] leading-relaxed text-ash/85">
                <HardDrive className="h-3 w-3 shrink-0 text-ash/75" />
                <span>
                  {isVi
                    ? "Ảnh cục bộ chỉ lưu trên thiết bị này cho đến khi bạn đăng nhập đồng bộ."
                    : "Local image stays on this device until you sign in to sync."}
                </span>
              </p>
            )}
          </div>

          {isBusy && (
            <p className="inline-flex items-center gap-1.5 text-xs text-amber-lantern">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {compressingImage
                  ? dict.proof.compressingImage
                  : cloudEmail
                  ? dict.proof.uploadingCloud
                  : isVi
                  ? "Đang lưu ảnh cục bộ..."
                  : "Saving local image..."}
              </span>
            </p>
          )}

          {hasAttachedImage && (
            <div className="space-y-2 overflow-clip rounded-xl border border-tavern-border bg-tavern-bg p-2.5">
              {previewSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewSrc}
                  alt={dict.proof.proofPreviewAlt}
                  className="max-h-36 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="flex items-center gap-2 px-1 py-1 text-xs text-parchment/90">
                  <ImagePlus className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                  <span className="truncate">
                    {interpolate(dict.proof.cloudProofAttached, {
                      filename:
                        existingImageRef?.split("/").pop() ?? existingImageRef ?? "",
                    })}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {compressedSizeLabel ? (
                  <span className="font-mono-num inline-flex items-center rounded-full border border-tavern-border bg-tavern-walnut/80 px-2.5 py-0.5 text-[11px] text-parchment/90 tabular-nums">
                    {compressedSizeLabel}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={submittingImage}
                  className="inline-flex items-center gap-1 rounded-lg border border-tavern-border px-2.5 py-1 text-[11px] text-ash transition-colors hover:border-crimson/40 hover:text-crimson disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  {dict.proof.removeImage}
                </button>
              </div>
            </div>
          )}

          {quotaExceeded && (
            <div className="space-y-2.5 rounded-xl border border-amber-lantern/45 bg-amber-lantern/10 p-3.5 text-xs">
              <div className="flex items-start gap-2 text-parchment">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-lantern" />
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-amber-lantern">
                    {isVi
                      ? "Đã đạt giới hạn dung lượng ảnh đám mây"
                      : "Cloud proof storage quota reached"}
                  </p>
                  <p className="leading-relaxed text-parchment/90">
                    {isVi
                      ? "Xóa bớt ảnh minh chứng cũ trong Nhật ký để giải phóng dung lượng, hoặc nâng cấp Pro (500 MB). Nội dung minh chứng bạn đang viết vẫn được giữ nguyên."
                      : "Delete older proof images in your Chronicle to free space, or upgrade to Pro for 500 MB. Your typed proof text stays intact here."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <Link
                  href="/log#chronicle"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 rounded-lg border border-tavern-border bg-tavern-surface px-2.5 py-1.5 text-[11px] font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
                >
                  <span>
                    {isVi ? "Quản lý ảnh trong Nhật ký" : "Manage images in Chronicle"}
                  </span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
                <Link
                  href="/calibration"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-lantern transition-colors hover:bg-amber-lantern/25"
                >
                  <Crown className="h-3 w-3" />
                  <span>
                    {isVi ? "Nâng cấp Pro (500 MB)" : "Upgrade to Pro (500 MB)"}
                  </span>
                </Link>
              </div>
            </div>
          )}

          {error && !quotaExceeded && (
            <div className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-3 text-xs text-crimson">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs text-ash hover:text-parchment"
            >
              {dict.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitDisabled}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submittingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {submittingImage
                ? isVi
                  ? "Đang lưu..."
                  : "Saving..."
                : isPunishment
                ? dict.proof.completeAndUnlock
                : interpolate(dict.proof.claimXp, { xp: quest.xpReward })}
            </button>
          </div>
        </form>
      </TavernCard>
    </ModalPortal>
  );
}
