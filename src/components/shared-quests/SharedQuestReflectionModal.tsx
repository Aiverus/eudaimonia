"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, ShieldAlert, Users, X } from "lucide-react";
import {
  submitSharedQuestLog,
  validateSharedReflection,
  type SharedQuestState,
} from "@/lib/shared-quests";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { TavernCard } from "@/components/ui/TavernCard";

export interface SharedQuestReflectionModalProps {
  sharedQuestId: string;
  todayKey: string;
  questTitle: string;
  minutesFocused: number;
  partnerName?: string | null;
  partnerCompletedToday?: boolean;
  onClose: () => void;
  onSuccess: (nextState: SharedQuestState) => void;
}

const MAX_REFLECTION_CHARS = 300;

export function SharedQuestReflectionModal({
  sharedQuestId,
  todayKey,
  questTitle,
  minutesFocused,
  partnerName,
  partnerCompletedToday = false,
  onClose,
  onSuccess,
}: SharedQuestReflectionModalProps) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const [reflection, setReflection] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedLen = reflection.trim().length;
  const partnerLabel =
    partnerName?.trim() || (isVi ? "bạn đồng hành" : "your partner");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const check = validateSharedReflection(reflection);
    if (!check.valid) {
      if (isVi) {
        setError(
          trimmedLen < 5
            ? "Hãy viết ít nhất 5 ký tự chia sẻ điều bạn vừa hoàn thành."
            : "Hãy chia sẻ ngắn gọn, cụ thể điều bạn đã hoàn thành thay vì từ chung chung."
        );
      } else {
        setError(
          check.message ||
            "Write a brief, specific sentence about what you finished today."
        );
      }
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await submitSharedQuestLog({
        sharedQuestId,
        logDate: todayKey,
        questTitle,
        minutesFocused,
        reflectionText: reflection.trim(),
      });

      if (!res.ok) {
        setError(
          res.error ||
            (isVi
              ? "Không thể lưu phản tư lúc này. Vui lòng thử lại."
              : "Could not save your reflection right now. Please try again.")
        );
        return;
      }

      onSuccess(res.data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalPortal
      onClose={onClose}
      ariaLabel={
        isVi
          ? "Phản tư Nhiệm vụ Chung"
          : "Shared Quest Reflection"
      }
    >
      <TavernCard
        variant="elevated"
        className="eu-modal-enter my-auto w-full max-w-md bg-tavern-surface p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-lantern">
              <Users className="h-3.5 w-3.5" />
              {isVi ? "Nhiệm vụ Chung" : "Shared Quest"}
            </p>
            <h2 className="font-display mt-1 text-lg font-semibold text-parchment">
              {isVi
                ? "Hôm nay bạn đã thực sự hoàn thành điều gì?"
                : "What did you actually finish today?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={isVi ? "Đóng" : "Close"}
            className="rounded-lg p-1 text-ash transition-colors hover:bg-tavern-walnut hover:text-parchment disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Qualifying quest context */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5">
          <span className="truncate text-xs font-medium text-parchment">
            {questTitle}
          </span>
          <span className="font-mono-num tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-lantern/35 bg-amber-lantern/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-lantern">
            <Clock className="h-3 w-3" />
            {minutesFocused}m
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-ash">
          {partnerCompletedToday
            ? isVi
              ? `${partnerLabel} đã ghi nhận hôm nay. Gửi 1 câu phản tư để mở khóa ghi chú của họ và tính 1 ngày đồng hành.`
              : `${partnerLabel} already logged today. Share one sentence to unlock their reflection and count today as a mutual day.`
            : isVi
            ? `Ghi lại 1 câu ngắn gọn cho ${partnerLabel}. Ghi chú của hai bạn sẽ mở khóa khi cả hai cùng hoàn thành hôm nay.`
            : `Leave a quick one-sentence note for ${partnerLabel}. Reflections unlock once both of you log today.`}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="shared-quest-reflection-input"
                className="text-xs font-medium text-parchment/90"
              >
                {isVi ? "Phản tư 1 câu" : "One-sentence reflection"}
              </label>
              <span
                className={`font-mono-num tabular-nums text-[11px] ${
                  trimmedLen >= 5 ? "text-verdant" : "text-ash"
                }`}
              >
                {reflection.length}/{MAX_REFLECTION_CHARS}
              </span>
            </div>
            <textarea
              id="shared-quest-reflection-input"
              rows={3}
              autoFocus
              maxLength={MAX_REFLECTION_CHARS}
              value={reflection}
              onChange={(e) => {
                setReflection(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                isVi
                  ? "VD: Hoàn thành bản nháp phần giới thiệu và gửi review cho nhóm."
                  : "e.g., Finished the intro draft and shipped two unit tests."
              }
              className="w-full resize-none rounded-xl border border-tavern-border bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 transition-colors focus:border-amber-lantern/70 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-3 text-xs text-crimson"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl px-4 py-2 text-xs font-medium text-ash transition-colors hover:text-parchment disabled:opacity-50"
            >
              {isVi ? "Để sau" : "Skip"}
            </button>
            <button
              type="submit"
              disabled={submitting || trimmedLen < 5}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {submitting
                ? isVi
                  ? "Đang gửi..."
                  : "Submitting..."
                : isVi
                ? "Gửi phản tư"
                : "Submit Reflection"}
            </button>
          </div>
        </form>
      </TavernCard>
    </ModalPortal>
  );
}
