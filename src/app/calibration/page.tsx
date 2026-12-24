"use client";

import React, { useEffect, useState } from "react";
import { Check, SlidersHorizontal, Sparkles } from "lucide-react";
import {
  buildWorkingStyleProfile,
  WORKING_STYLE_SCENARIOS,
  type WorkingStyleAnswers,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { DeepCalibrationPanel } from "@/components/calibration/DeepCalibrationPanel";
import { UpgradeInsightCard } from "@/components/calibration/UpgradeInsightCard";

const DEFAULT_WORKING_STYLE: WorkingStyleAnswers = {
  stalledProject: "prototype_fast",
  learningStyle: "build_and_break",
  pressureRecharge: "solo_quiet",
};

export default function CalibrationPage() {
  return (
    <AppShell>
      <CalibrationContent />
    </AppShell>
  );
}

function CalibrationContent() {
  const { state, saveWorkingStyleProfile } = useGame();
  const { lang } = useLanguage();
  const isVi = lang === "vi";

  const [answers, setAnswers] = useState<WorkingStyleAnswers>(DEFAULT_WORKING_STYLE);
  const [editingStyle, setEditingStyle] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!state?.workingStyleProfile) return;
    setAnswers({
      stalledProject: state.workingStyleProfile.stalledProject,
      learningStyle: state.workingStyleProfile.learningStyle,
      pressureRecharge: state.workingStyleProfile.pressureRecharge,
    });
  }, [
    state?.workingStyleProfile?.stalledProject,
    state?.workingStyleProfile?.learningStyle,
    state?.workingStyleProfile?.pressureRecharge,
  ]);

  if (!state) return null;

  const isPro = (state.planTier ?? "free") === "pro";

  function handleSaveWorkingStyle() {
    const profile = buildWorkingStyleProfile(answers, lang);
    saveWorkingStyleProfile(profile);
    setEditingStyle(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-amber-lantern/90">
            {isVi ? "Không gian hiệu chuẩn" : "Calibration Studio"}
          </p>
          <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
            {isVi ? "Hiệu chuẩn & Pro" : "Calibration & Pro"}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-ash">
            {isVi
              ? "Tách riêng phần hiệu chuẩn tâm lý và các công cụ Pro để lộ trình 5 năm và bảng hôm nay luôn gọn gàng."
              : "Dedicated space for your operating style, Deep Calibration, and Pro tools—keeping Today and 5-Year Path uncluttered."}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
            isPro
              ? "border-amber-lantern/45 bg-amber-lantern/15 text-amber-lantern"
              : "border-tavern-border bg-tavern-surface text-ash"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isPro
            ? isVi
              ? "Gói Pro (Xem trước)"
              : "Pro Preview"
            : isVi
            ? "Gói Miễn phí"
            : "Free Plan"}
        </span>
      </div>

      {/* Day 5+ Contextual Upgrade Moment (Free users with >= 5 logged days) */}
      <UpgradeInsightCard context="calibration" />

      {/* Working-Style Lens (Free) */}
      <TavernCard variant="surface" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-amber-lantern" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-parchment">
                  {isVi ? "Phong cách làm việc" : "Working-Style Lens"}
                </h2>
                <span className="rounded-full border border-tavern-border bg-tavern-bg px-2 py-0.5 text-[10px] font-medium text-ash">
                  {isVi ? "Miễn phí" : "Free"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ash">
                {state.workingStyleProfile?.summary
                  ? state.workingStyleProfile.summary
                  : isVi
                  ? "Chưa thiết lập. Chọn nhanh 3 tình huống để nhiệm vụ phù hợp hơn với cách bạn vận hành."
                  : "Not set yet. Tap 3 quick scenarios so quests fit how you naturally operate."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingStyle((v) => !v)}
            className="rounded-xl border border-tavern-border bg-tavern-bg px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/50 hover:text-amber-lantern"
          >
            {editingStyle
              ? isVi
                ? "Đóng"
                : "Cancel"
              : state.workingStyleProfile
              ? isVi
                ? "Chỉnh sửa"
                : "Edit"
              : isVi
              ? "Thiết lập nhanh"
              : "Quick Setup"}
          </button>
        </div>

        {savedNotice && (
          <p className="mt-3 text-xs text-verdant">
            {isVi ? "Đã lưu phong cách làm việc." : "Working-style profile saved."}
          </p>
        )}

        {editingStyle && (
          <div className="mt-4 space-y-4 border-t border-tavern-border pt-4">
            {WORKING_STYLE_SCENARIOS.map((scenario) => (
              <div key={scenario.key} className="space-y-2">
                <p className="text-xs font-medium text-parchment">
                  {isVi ? scenario.promptVi : scenario.promptEn}
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {scenario.options.map((opt) => {
                    const selected = answers[scenario.key] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [scenario.key]: opt.value }))
                        }
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          selected
                            ? "border-amber-lantern bg-amber-lantern/15 text-parchment"
                            : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/40 hover:text-parchment"
                        }`}
                      >
                        <div className="text-xs font-medium">
                          {isVi ? opt.labelVi : opt.labelEn}
                        </div>
                        <div className="mt-0.5 text-[11px] opacity-80">
                          {isVi ? opt.detailVi : opt.detailEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveWorkingStyle}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-tavern-surface transition-opacity hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                {isVi ? "Lưu phong cách làm việc" : "Save Working Style"}
              </button>
            </div>
          </div>
        )}
      </TavernCard>

      {/* Pro Deep Calibration (VIA Top 5 + 20-Item Mini-IPIP + 80/20 Mentor Engine) */}
      <DeepCalibrationPanel />
    </div>
  );
}
