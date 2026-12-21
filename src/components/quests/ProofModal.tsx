"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Crown,
  ImagePlus,
  Link2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  getBossCriteriaStatus,
  getWeeklyPrerequisiteStatus,
  TIER_LABELS,
  validateDailyProof,
  validateWeeklyProof,
  type CharacterState,
  type MilestoneTier,
  type Quest,
  type QuestProofInput,
  type Skill,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { uploadBossProofImage } from "@/lib/storage/supabase";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_GUEST_IMAGE_DIM = 1024;
const GUEST_IMAGE_JPEG_QUALITY = 0.72;

function compressGuestImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error("Could not read the selected image file. Please try another file."));
    };
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Could not decode the selected image file."));
        return;
      }
      const img = new Image();
      img.onerror = () => {
        reject(new Error("The selected file could not be loaded as a valid image."));
      };
      img.onload = () => {
        try {
          const longest = Math.max(img.width, img.height);
          const scale = longest > MAX_GUEST_IMAGE_DIM ? MAX_GUEST_IMAGE_DIM / longest : 1;
          const targetWidth = Math.max(1, Math.round(img.width * scale));
          const targetHeight = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(reader.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const compressed = canvas.toDataURL("image/jpeg", GUEST_IMAGE_JPEG_QUALITY);
          resolve(compressed);
        } catch {
          reject(new Error("Failed to compress proof image."));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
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
  const [proofImageDataUrl, setProofImageDataUrl] = useState<string | undefined>(
    quest.proofImageDataUrl
  );
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const isBoss = quest.type === "boss";
  const isWeekly = quest.type === "weekly";
  const isPunishment = quest.type === "punishment";
  const usesDailyProofValidation = !isBoss && !isWeekly;

  const dailyCheck = useMemo(() => validateDailyProof(proofText), [proofText]);
  const trimmedProofLen = proofText.trim().length;

  const weeklyPrereq = useMemo(() => {
    if (!isWeekly || !state) return null;
    return getWeeklyPrerequisiteStatus(state, quest);
  }, [isWeekly, state, quest]);

  const bossStatus = useMemo(() => {
    if (!isBoss || !state) return null;
    return getBossCriteriaStatus(state, quest, {
      proofText,
      proofUrl: proofUrl.trim() || undefined,
      proofOutcomeMetric,
      proofReflection,
      proofImageDataUrl,
    });
  }, [
    isBoss,
    state,
    quest,
    proofText,
    proofUrl,
    proofOutcomeMetric,
    proofReflection,
    proofImageDataUrl,
  ]);

  const bossTier: MilestoneTier = (quest.tier ??
    Math.min(4, Math.max(1, quest.chapterIndex))) as MilestoneTier;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPEG, PNG, WebP, or GIF).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError("Please keep proof images under 2 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setError(null);
    setUploadingImage(true);

    try {
      if (cloudEmail) {
        const res = await uploadBossProofImage(file);
        if (!res.ok) {
          setError(res.error || "Failed to upload proof image.");
          if (fileInputRef.current) fileInputRef.current.value = "";
          return;
        }
        const objectUrl = URL.createObjectURL(file);
        setLocalPreviewUrl((prev) => {
          if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return objectUrl;
        });
        setProofImageDataUrl(res.path);
      } else {
        const compressedDataUrl = await compressGuestImage(file);
        setLocalPreviewUrl((prev) => {
          if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return null;
        });
        setProofImageDataUrl(compressedDataUrl);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process the selected proof image."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setUploadingImage(false);
    }
  }

  function handleRemoveImage() {
    setLocalPreviewUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return null;
    });
    setProofImageDataUrl(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setError(null);
  }

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (uploadingImage) return;

    const cleanedUrl = proofUrl.trim();
    if (cleanedUrl && !/^https?:\/\//i.test(cleanedUrl)) {
      setError("Deliverable link must start with https:// or http://");
      return;
    }

    const payload: QuestProofInput = {
      proofText,
      proofUrl: cleanedUrl || undefined,
      proofImageDataUrl,
      proofOutcomeMetric: proofOutcomeMetric.trim() || undefined,
      proofPrerequisiteOverride: proofPrerequisiteOverride.trim() || undefined,
      proofReflection: proofReflection.trim() || undefined,
    };

    if (usesDailyProofValidation) {
      const check = validateDailyProof(proofText);
      if (!check.valid) {
        setError(check.error || "Write at least 15 non-filler characters of concrete proof.");
        return;
      }
    } else if (isWeekly && state) {
      const check = validateWeeklyProof(state, quest, payload);
      if (!check.valid) {
        setError(check.error || "Please complete all Weekly Challenge proof fields.");
        return;
      }
    } else if (isBoss && bossStatus && !bossStatus.allMet) {
      setError(
        `Meet all ${bossStatus.totalCount} milestone criteria (${bossStatus.metCount}/${bossStatus.totalCount} currently met) to claim this Chapter Milestone.`
      );
      return;
    }

    const res = onSubmit(payload);
    if (!res.ok) {
      setError(res.error || "Please add concrete proof of what you completed.");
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

  const submitDisabled = uploadingImage || (isBoss && bossStatus ? !bossStatus.allMet : false);
  const previewSrc =
    localPreviewUrl ??
    (proofImageDataUrl &&
    (proofImageDataUrl.startsWith("data:image/") ||
      proofImageDataUrl.startsWith("blob:") ||
      /^https?:\/\//i.test(proofImageDataUrl))
      ? proofImageDataUrl
      : null);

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
                  "Missed-Day Recovery Step"
                ) : isBoss ? (
                  <>
                    <Crown className="h-3 w-3" />
                    90-Day Chapter Milestone
                  </>
                ) : isWeekly ? (
                  <>
                    <Sparkles className="h-3 w-3" />
                    Weekly Challenge
                  </>
                ) : (
                  "Daily Quest Proof"
                )}
              </p>
              {isBoss && (
                <span className="rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                  Tier {bossTier} · {TIER_LABELS[bossTier]}
                </span>
              )}
            </div>
            <h2 className="font-display mt-1 text-lg font-semibold text-parchment">
              {quest.title}
            </h2>
            <p className="mt-0.5 text-xs text-ash">
              {skill ? `${skill.name} • ` : ""}
              <span className="font-mono-num text-amber-lantern">+{quest.xpReward} XP</span>
              {quest.servesGoal ? ` • Serves: ${quest.servesGoal}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close proof modal"
            className="rounded-lg p-1 text-ash hover:bg-white/5 hover:text-parchment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-divider my-4" />

        <form onSubmit={handleConfirm} className="space-y-4">
          {/* 90-DAY CHAPTER BOSS: Live Multi-Criteria Checklist + Progress Bar */}
          {isBoss && bossStatus && (
            <div className="rounded-xl border border-amber-lantern/25 bg-[#120f0d] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-parchment">Deliverable Checklist</span>
                <span
                  className={`font-mono-num font-semibold ${
                    bossStatus.allMet ? "text-verdant" : "text-amber-lantern"
                  }`}
                >
                  {bossStatus.metCount} / {bossStatus.totalCount} criteria met
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Chapter milestone criteria progress"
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
            <div className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-parchment">Weekly Prerequisite</span>
                <span
                  className={`font-mono-num font-medium ${
                    weeklyPrereq.met ? "text-verdant" : "text-amber-lantern"
                  }`}
                >
                  {weeklyPrereq.completedCount}/{weeklyPrereq.requiredCount} related dailies
                  logged this week
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Weekly prerequisite progress"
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
                    Override justification (optional if you prefer to log more dailies first, min
                    15 chars to claim now)
                  </label>
                  <input
                    type="text"
                    value={proofPrerequisiteOverride}
                    onChange={(e) => {
                      setProofPrerequisiteOverride(e.target.value);
                      setError(null);
                    }}
                    placeholder="e.g., Completed 4 deep sessions offline during travel week"
                    className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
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
                  Measurable Outcome / Number <span className="text-amber-lantern">*</span>
                </label>
                <span className="font-mono-num text-[11px] text-ash">
                  Include a number or 15+ chars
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
                placeholder="e.g., Shipped v1 PR with 6 passing tests and 3 user replies"
                className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* BOSS: Key Metric / Real Impact */}
          {isBoss && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-parchment/90">
                  Key Metric / Real-World Impact <span className="text-amber-lantern">*</span>
                </label>
                <span
                  className={`font-mono-num text-[11px] ${
                    proofOutcomeMetric.trim().length >= 10 ? "text-verdant" : "text-ash"
                  }`}
                >
                  {proofOutcomeMetric.trim().length}/10 min
                </span>
              </div>
              <input
                type="text"
                value={proofOutcomeMetric}
                onChange={(e) => {
                  setProofOutcomeMetric(e.target.value);
                  setError(null);
                }}
                placeholder="e.g., 25 active testers onboarded, 0 critical bugs, 10km in 52m"
                className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* PRIMARY PROOF SUMMARY / ARTIFACT DESCRIPTION */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-parchment/90">
                {isBoss
                  ? "Tangible Artifact Description (or provide live URL below)"
                  : isWeekly
                  ? "Proof Summary (min 15 chars)"
                  : isPunishment
                  ? "Recovery Step Proof: what did you complete?"
                  : "Concrete Proof: what did you actually do?"}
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
                  ? `${trimmedProofLen}/30 chars`
                  : `${trimmedProofLen}/15 chars min`}
              </span>
            </div>

            {quest.promptHint && !isPunishment && (
              <p className="mb-2 text-[11px] leading-relaxed text-ash">
                Hint: {quest.promptHint}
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
                  ? "Describe the concrete deliverable you shipped and what it proved (30+ chars)..."
                  : quest.promptHint
                  ? quest.promptHint
                  : "e.g., Built the API endpoint and completed 25m without checking my phone."
              }
              className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
            />

            {usesDailyProofValidation && trimmedProofLen >= 15 && !dailyCheck.valid && !error && (
              <p className="mt-1.5 text-[11px] text-[#ff9b87]">{dailyCheck.error}</p>
            )}
          </div>

          {/* BOSS: Reflection Summary */}
          {isBoss && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-parchment/90">
                  Chapter Reflection &amp; Lessons Learned{" "}
                  <span className="text-amber-lantern">*</span>
                </label>
                <span
                  className={`font-mono-num text-[11px] ${
                    proofReflection.trim().length >= 25 ? "text-verdant" : "text-ash"
                  }`}
                >
                  {proofReflection.trim().length}/25 min
                </span>
              </div>
              <textarea
                rows={2}
                value={proofReflection}
                onChange={(e) => {
                  setProofReflection(e.target.value);
                  setError(null);
                }}
                placeholder="What compounded most during this chapter, and what will you carry forward?"
                className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
              />
            </div>
          )}

          {/* LINK + IMAGE UPLOAD (Boss & Weekly) */}
          {(isBoss || isWeekly) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] text-ash">
                  <Link2 className="h-3.5 w-3.5" />
                  {isBoss ? "Live https:// Link (or 30+ char artifact)" : "Link / Artifact URL (optional)"}
                </label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => {
                    setProofUrl(e.target.value);
                    setError(null);
                  }}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] text-ash">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Photo / Screenshot (optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={uploadingImage}
                  onChange={handleFileChange}
                  className="block w-full text-xs text-ash file:mr-2 file:rounded-lg file:border file:border-white/15 file:bg-white/[0.05] file:px-2.5 py-1 file:text-xs file:text-parchment disabled:opacity-50"
                />
              </div>
            </div>
          )}

          {uploadingImage && (
            <p className="text-xs text-amber-lantern">
              {cloudEmail ? "Uploading proof image to cloud..." : "Compressing proof image..."}
            </p>
          )}

          {proofImageDataUrl && (
            <div className="space-y-2 overflow-clip rounded-xl border border-white/10 bg-[#110e0c] p-2.5">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt="Proof preview"
                  className="max-h-36 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="flex items-center gap-2 px-1 py-1 text-xs text-parchment/90">
                  <ImagePlus className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                  <span className="truncate">
                    Cloud proof attached ({proofImageDataUrl.split("/").pop() ?? proofImageDataUrl})
                  </span>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-ash transition-colors hover:border-crimson/40 hover:text-[#ff9b87]"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove image
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-3 text-xs text-[#ff9b87]">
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
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitDisabled}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPunishment
                ? "Complete Step & Unlock"
                : isBoss
                ? `Claim +${quest.xpReward} XP`
                : `Claim +${quest.xpReward} XP`}
            </button>
          </div>
        </form>
      </TavernCard>
    </ModalPortal>
  );
}
