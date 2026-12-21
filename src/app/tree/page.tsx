"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_META,
  computeAdaptiveDomainTier,
  computeAttributes,
  estimateQuestMinutes,
  getBossCriteriaStatus,
  getLocalDateKey,
  getOverallCharacterLevel,
  getRealityCalibration,
  getSkillStatus,
  getWeeklyPrerequisiteStatus,
  TIER_LABELS,
  xpToNextLevel,
  type BaselineLevel,
  type CapacityMode,
  type MilestoneTier,
  type RealityCalibration,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { XpBar } from "@/components/ui/XpBar";
import { AttributeRadarChart } from "@/components/growth-log/AttributeRadarChart";
import { useStaggerReveal } from "@/lib/motion/useStaggerReveal";

const BUDGET_PRESETS = [30, 60, 90, 120] as const;

const CAPACITY_OPTIONS: Array<{ mode: CapacityMode; label: string; hint: string }> = [
  { mode: "light", label: "Light", hint: "0.7× duration" },
  { mode: "standard", label: "Standard", hint: "1× normal" },
  { mode: "deep", label: "Deep", hint: "1.25× push" },
];

const BASELINE_LEVELS: BaselineLevel[] = ["beginner", "intermediate", "advanced"];

export default function FiveYearPathPage() {
  return (
    <AppShell>
      <FiveYearPathContent />
    </AppShell>
  );
}

function FiveYearPathContent() {
  const { state, updateCalibration } = useGame();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [showAttributes, setShowAttributes] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const savedNoticeTimerRef = useRef<number | null>(null);
  const syncedStateIdRef = useRef<string | null>(null);

  const revealKey = state
    ? `${state.skills.length}-${state.chapters.length}`
    : "loading";
  useStaggerReveal(pageRef, revealKey);

  const calibration = useMemo(
    () => (state ? getRealityCalibration(state) : null),
    [state]
  );

  // Local draft state for smooth text & number editing before save
  const [draftWeekday, setDraftWeekday] = useState<number>(90);
  const [draftWeekend, setDraftWeekend] = useState<number>(120);
  const [draftConstraints, setDraftConstraints] = useState("");
  const [draftTarget90, setDraftTarget90] = useState("");

  useEffect(() => {
    if (!state || !calibration) return;
    if (syncedStateIdRef.current === state.id) return;
    syncedStateIdRef.current = state.id;
    setDraftWeekday(calibration.weekdayCapacityMinutes);
    setDraftWeekend(calibration.weekendCapacityMinutes);
    setDraftConstraints(calibration.constraints);
    setDraftTarget90(calibration.target90DayOutcome);
  }, [state, calibration]);

  useEffect(() => {
    return () => {
      if (savedNoticeTimerRef.current !== null) {
        window.clearTimeout(savedNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#reality-calibration") {
      setShowCalibration(true);
      const rafId = window.requestAnimationFrame(() => {
        document
          .getElementById("reality-calibration")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, []);

  const attributes = useMemo(
    () =>
      state
        ? computeAttributes(
            state.skills,
            state.disciplinedStreak,
            state.totalDisciplinedDays
          )
        : null,
    [state]
  );

  const radarData = useMemo(
    () =>
      attributes
        ? ATTRIBUTE_KEYS.map((key) => ({
            attribute: ATTRIBUTE_META[key].label,
            now: attributes[key],
          }))
        : [],
    [attributes]
  );

  if (!state || !attributes || !calibration) return null;

  const todayKey = getLocalDateKey();
  const charLevel = getOverallCharacterLevel(state.skills);
  const activeChapter = state.chapters.find((c) => c.index === state.activeChapterIndex);
  const activeBoss = state.quests.find(
    (q) => q.type === "boss" && q.chapterIndex === state.activeChapterIndex
  );
  const activeBossCriteria = activeBoss ? getBossCriteriaStatus(state, activeBoss) : null;
  const activeBossTier: MilestoneTier = (activeBoss?.tier ??
    Math.min(4, Math.max(1, state.activeChapterIndex))) as MilestoneTier;

  const activeWeekly = state.quests.find(
    (q) =>
      q.type === "weekly" &&
      q.chapterIndex <= state.activeChapterIndex &&
      q.status !== "missed" &&
      q.dueDate >= todayKey
  );
  const activeWeeklyPrereq = activeWeekly
    ? getWeeklyPrerequisiteStatus(state, activeWeekly)
    : null;

  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === todayKey
  );
  const todaysDoneCount = todaysDailies.filter((q) => q.status === "completed").length;

  function flashSaved() {
    setSavedNotice(true);
    if (savedNoticeTimerRef.current !== null) {
      window.clearTimeout(savedNoticeTimerRef.current);
    }
    savedNoticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedNoticeTimerRef.current = null;
    }, 2200);
  }

  function applyQuickCalibration(patch: Partial<RealityCalibration>) {
    updateCalibration(patch);
    if (patch.weekdayCapacityMinutes !== undefined) {
      setDraftWeekday(patch.weekdayCapacityMinutes);
    }
    if (patch.weekendCapacityMinutes !== undefined) {
      setDraftWeekend(patch.weekendCapacityMinutes);
    }
    flashSaved();
  }

  function handleSaveCalibrationForm(e: React.FormEvent) {
    e.preventDefault();
    const nextWeekday = Math.max(15, Math.min(240, Number(draftWeekday) || 90));
    const nextWeekend = Math.max(15, Math.min(300, Number(draftWeekend) || 120));
    const nextConstraints = draftConstraints.trim();
    const nextTarget90 = draftTarget90.trim();
    updateCalibration({
      weekdayCapacityMinutes: nextWeekday,
      weekendCapacityMinutes: nextWeekend,
      constraints: nextConstraints,
      target90DayOutcome: nextTarget90,
    });
    setDraftWeekday(nextWeekday);
    setDraftWeekend(nextWeekend);
    setDraftConstraints(nextConstraints);
    setDraftTarget90(nextTarget90);
    flashSaved();
  }

  return (
    <div ref={pageRef} className="space-y-6">
      {/* Top-Down 5-Year Vision Hero */}
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-amber-lantern/90">
          Top-Down Vision
        </p>
        <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
          Your 5-Year Path
        </h1>
      </div>

      <TavernCard variant="amber" className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-lantern">
            <Compass className="h-3.5 w-3.5" />
            {state.archetypeClass}
          </span>
          <span className="font-mono-num rounded-full bg-white/[0.08] px-3 py-1 text-xs text-parchment">
            Level {charLevel} • Chapter {state.activeChapterIndex}/{state.chapters.length}
          </span>
        </div>

        <p className="mt-3 text-base font-medium leading-relaxed text-parchment sm:text-lg">
          &ldquo;{state.vision5Yr}&rdquo;
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ash">{state.archetypeBio}</p>
      </TavernCard>

      {/* BACKWARD-MAPPED PLAN VIEW: 5-Year North Star -> 90-Day Boss -> Weekly Sprint -> Today's 3 Quests */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-parchment">
              Backward-Mapped Plan View
            </h2>
            <p className="mt-0.5 text-xs text-ash">
              How your 5-year vision breaks down cleanly into today&apos;s exact actions.
            </p>
          </div>
          <Link
            href="/tavern"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#120f0d] px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:border-amber-lantern/50"
          >
            Open Today <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="space-y-2.5">
          {/* Layer 1: 5-Year North Star */}
          <div className="rounded-xl border border-amber-lantern/30 bg-amber-lantern/[0.05] p-3.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-lantern">
                <Compass className="h-3.5 w-3.5" />
                1. 5-Year North Star
              </span>
              <span className="text-ash">{state.archetypeClass}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-parchment">
              &ldquo;{state.vision5Yr}&rdquo;
            </p>
          </div>

          <div className="flex justify-center text-ash/40" aria-hidden="true">
            <ArrowDown className="h-3.5 w-3.5" />
          </div>

          {/* Layer 2: Active 90-Day Chapter Boss */}
          <div className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-lantern/90">
                <Crown className="h-3.5 w-3.5" />
                2. Active 90-Day Chapter Milestone (Ch.{state.activeChapterIndex})
              </span>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full border border-amber-lantern/30 bg-amber-lantern/10 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                  {TIER_LABELS[activeBossTier]}
                </span>
                {activeBossCriteria && (
                  <span
                    className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      activeBoss?.status === "completed" || activeBossCriteria.allMet
                        ? "bg-verdant/15 text-verdant"
                        : "bg-white/[0.06] text-parchment"
                    }`}
                  >
                    {activeBoss?.status === "completed"
                      ? `${activeBossCriteria.metCount} / ${activeBossCriteria.totalCount} met`
                      : `${activeBossCriteria.metCount} / ${activeBossCriteria.totalCount} criteria`}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-1 text-sm font-medium text-parchment">
              {activeBoss?.title ?? activeChapter?.bossTitle ?? "Chapter Milestone"}
            </div>
            {calibration.target90DayOutcome && (
              <p className="mt-0.5 text-xs text-ash">
                90-day target: {calibration.target90DayOutcome}
              </p>
            )}
          </div>

          <div className="flex justify-center text-ash/40" aria-hidden="true">
            <ArrowDown className="h-3.5 w-3.5" />
          </div>

          {/* Layer 3: Active Weekly Sprint */}
          <div className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                3. Active Weekly Challenge
              </span>
              {activeWeekly && activeWeeklyPrereq ? (
                <span
                  className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    activeWeekly.status === "completed" || activeWeeklyPrereq.met
                      ? "bg-verdant/15 text-verdant"
                      : "bg-white/[0.06] text-ash"
                  }`}
                >
                  {activeWeekly.status === "completed"
                    ? "Completed"
                    : `${activeWeeklyPrereq.completedCount}/${activeWeeklyPrereq.requiredCount} dailies this week`}
                </span>
              ) : (
                <span className="text-ash">Aligned to Chapter {state.activeChapterIndex}</span>
              )}
            </div>
            <div className="mt-1 text-sm font-medium text-parchment">
              {activeWeekly?.title ?? "Complete consistent daily quests to unlock your next weekly challenge"}
            </div>
            {activeWeekly?.description && (
              <p className="mt-0.5 text-xs text-ash">{activeWeekly.description}</p>
            )}
          </div>

          <div className="flex justify-center text-ash/40" aria-hidden="true">
            <ArrowDown className="h-3.5 w-3.5" />
          </div>

          {/* Layer 4: Today's 3 Quests */}
          <div className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-parchment">
                <Target className="h-3.5 w-3.5 text-verdant" />
                4. Today&apos;s Quests ({todaysDoneCount}/{todaysDailies.length})
              </span>
              <span className="font-mono-num text-ash">{todayKey}</span>
            </div>

            {todaysDailies.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5">
                {todaysDailies.map((q) => {
                  const done = q.status === "completed";
                  return (
                    <li
                      key={q.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-[#161310] px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            done
                              ? "border-verdant bg-verdant text-[#0f0d0b]"
                              : "border-white/20"
                          }`}
                        >
                          {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <span
                          className={`truncate ${
                            done ? "text-ash line-through" : "text-parchment"
                          }`}
                        >
                          {q.title}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono-num text-[11px]">
                        <span className="text-ash">{estimateQuestMinutes(q)}m</span>
                        <span className="text-amber-lantern">+{q.xpReward} XP</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-ash">
                Today&apos;s quests will refresh automatically at local midnight.
              </p>
            )}
          </div>
        </div>
      </TavernCard>

      {/* COLLAPSIBLE REALITY CALIBRATION EDITOR CARD */}
      <TavernCard id="reality-calibration" variant="surface" className="overflow-x-clip">
        <button
          type="button"
          aria-expanded={showCalibration}
          onClick={() => setShowCalibration((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-semibold text-parchment">
                  Reality Calibration
                </span>
                <span className="font-mono-num rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-amber-lantern">
                  {calibration.dailyBudgetMinutes}m/day • {calibration.capacityMode}
                </span>
                {savedNotice && (
                  <span className="rounded-full bg-verdant/15 px-2 py-0.5 text-[10px] font-medium text-verdant">
                    Saved
                  </span>
                )}
              </div>
              <div className="text-xs text-ash">
                Weekday {calibration.weekdayCapacityMinutes}m · Weekend{" "}
                {calibration.weekendCapacityMinutes}m • Calibrate daily quests to your real life
              </div>
            </div>
          </div>
          {showCalibration ? (
            <ChevronUp className="h-4 w-4 text-ash" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ash" />
          )}
        </button>

        {showCalibration && (
          <form
            onSubmit={handleSaveCalibrationForm}
            className="space-y-5 border-t border-white/[0.07] p-5"
          >
            {/* Daily Focus Budget Presets */}
            <div>
              <span className="mb-2 block text-xs font-medium text-ash">
                Daily Focus Budget
              </span>
              <div className="grid grid-cols-4 gap-2">
                {BUDGET_PRESETS.map((mins) => {
                  const active = calibration.dailyBudgetMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        applyQuickCalibration({
                          dailyBudgetMinutes: mins,
                          weekdayCapacityMinutes: mins,
                        })
                      }
                      className={`font-mono-num rounded-xl border py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                          : "border-white/10 bg-[#120f0d] text-ash hover:border-white/25 hover:text-parchment"
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weekday vs Weekend Minutes + Capacity Mode */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="calibration-weekday"
                    className="mb-1.5 block text-xs font-medium text-ash"
                  >
                    Weekday (min)
                  </label>
                  <input
                    id="calibration-weekday"
                    type="number"
                    min={15}
                    max={240}
                    step={5}
                    value={draftWeekday}
                    onChange={(e) => setDraftWeekday(Number(e.target.value))}
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="calibration-weekend"
                    className="mb-1.5 block text-xs font-medium text-ash"
                  >
                    Weekend (min)
                  </label>
                  <input
                    id="calibration-weekend"
                    type="number"
                    min={15}
                    max={300}
                    step={5}
                    value={draftWeekend}
                    onChange={(e) => setDraftWeekend(Number(e.target.value))}
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment focus:border-amber-lantern/70 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-ash">
                  Capacity Mode
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {CAPACITY_OPTIONS.map((opt) => {
                    const active = calibration.capacityMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => applyQuickCalibration({ capacityMode: opt.mode })}
                        className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                          active
                            ? "border-amber-lantern/60 bg-amber-lantern/15 text-parchment"
                            : "border-white/10 bg-[#120f0d] text-ash hover:border-white/25 hover:text-parchment"
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Domain Baselines */}
            <div>
              <span className="mb-2 block text-xs font-medium text-ash">
                Domain Starting Baselines
              </span>
              <div className="space-y-2">
                {ATTRIBUTE_KEYS.map((domainKey) => {
                  const currentLevel = calibration.domainBaselines[domainKey] ?? "intermediate";
                  return (
                    <div
                      key={domainKey}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#120f0d] px-3.5 py-2"
                    >
                      <span className="text-xs font-medium text-parchment">
                        {ATTRIBUTE_META[domainKey].label}
                      </span>
                      <div className="inline-flex items-center gap-1">
                        {BASELINE_LEVELS.map((lvl) => {
                          const active = currentLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() =>
                                applyQuickCalibration({
                                  domainBaselines: {
                                    ...calibration.domainBaselines,
                                    [domainKey]: lvl,
                                  },
                                })
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] capitalize transition-colors ${
                                active
                                  ? "bg-amber-lantern/20 font-medium text-amber-lantern"
                                  : "text-ash hover:bg-white/[0.05] hover:text-parchment"
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Real-World Constraints & 90-Day Target */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="calibration-constraints"
                  className="mb-1.5 block text-xs font-medium text-ash"
                >
                  Main Real-World Constraints
                </label>
                <input
                  id="calibration-constraints"
                  type="text"
                  maxLength={240}
                  value={draftConstraints}
                  onChange={(e) => setDraftConstraints(e.target.value)}
                  placeholder="e.g., 9–5 work, classes 9am–2pm, peak energy mornings"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="calibration-target-90"
                  className="mb-1.5 block text-xs font-medium text-ash"
                >
                  90-Day Measurable Target
                </label>
                <input
                  id="calibration-target-90"
                  type="text"
                  maxLength={240}
                  value={draftTarget90}
                  onChange={(e) => setDraftTarget90(e.target.value)}
                  placeholder="e.g., Ship v1 product to 25 users & run 10km under 55m"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              {savedNotice && (
                <span className="text-xs text-verdant">Calibration saved to your path.</span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-4 py-2 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                Save Calibration
              </button>
            </div>
          </form>
        )}
      </TavernCard>

      {/* Core Skills — Clean, Scannable Progress with Adaptive Tier & 7-Day Pacing */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-parchment">
            Skills Compounding Toward Your Vision
          </h2>
          <p className="mt-0.5 text-xs text-ash">
            Every daily proof note levels these up. Tiers adapt automatically from your trailing
            7-day pace.
          </p>
        </div>

        <div className="space-y-3">
          {state.skills.map((skill, idx) => {
            const unlocked = skill.chapterIndex <= state.activeChapterIndex;
            const target = xpToNextLevel(skill.level);
            const status = getSkillStatus(skill, todayKey);
            const atRisk = unlocked && (status === "rusty" || status === "decaying");
            const adaptive = computeAdaptiveDomainTier(state, skill.id);

            return (
              <div
                key={skill.id}
                data-eu-reveal
                className="eu-reveal-card rounded-xl border border-white/[0.07] bg-[#120f0d] p-4"
                style={{ "--i": idx } as React.CSSProperties}
              >
                <div className={unlocked ? undefined : "opacity-55"}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-parchment">{skill.name}</span>

                        {/* Adaptive Tier Badge */}
                        <span className="rounded-full border border-amber-lantern/30 bg-amber-lantern/10 px-2 py-0.5 text-[10px] font-medium text-amber-lantern">
                          Tier {adaptive.tier} · {adaptive.tierLabel}
                        </span>

                        {/* Trailing 7-Day Pacing Indicator */}
                        {unlocked && (
                          <span
                            className={`font-mono-num inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              adaptive.recommendation === "promote"
                                ? "bg-verdant/15 text-verdant"
                                : adaptive.recommendation === "recalibrate"
                                ? "bg-amber-lantern/15 text-amber-lantern"
                                : "bg-white/[0.06] text-ash"
                            }`}
                          >
                            {adaptive.recommendation === "promote" && (
                              <TrendingUp className="h-2.5 w-2.5" />
                            )}
                            {adaptive.recommendation === "recalibrate" && (
                              <TrendingDown className="h-2.5 w-2.5" />
                            )}
                            7d: {adaptive.trailing7DayRate}%
                            {adaptive.recommendation === "promote"
                              ? " · Promoting"
                              : adaptive.recommendation === "recalibrate"
                              ? " · Recalibrating"
                              : " · Steady"}
                          </span>
                        )}

                        {atRisk && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] font-medium text-[#ff9b87]">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {status === "decaying" ? "Losing XP" : "Needs Practice"}
                          </span>
                        )}
                        {!unlocked && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ash">
                            <Lock className="h-3 w-3" /> Chapter {skill.chapterIndex}
                          </span>
                        )}
                      </div>
                      <div className="eu-reveal-meta">
                        <p className="mt-1 text-xs text-ash">{skill.description}</p>
                        {unlocked && (
                          <p className="mt-1 text-[11px] text-ash/80">{adaptive.suggestionText}</p>
                        )}
                      </div>
                    </div>
                    <div className="eu-reveal-meta shrink-0 text-right">
                      <div className="font-mono-num text-sm font-semibold text-amber-lantern">
                        Lv.{skill.level}
                      </div>
                      <div className="font-mono-num text-[11px] text-ash">
                        {skill.currentXp}/{target} XP
                      </div>
                    </div>
                  </div>
                  <div className="eu-reveal-meta mt-3">
                    <XpBar
                      current={skill.currentXp}
                      target={target}
                      status={status}
                      compact
                      ariaLabel={`${skill.name} XP progress`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>

      {/* Year 1 to Year 5 Phased Chapters */}
      <TavernCard variant="surface" className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-display text-base font-semibold text-parchment">
            Year 1 → Year 5 Roadmap
          </h2>
          <p className="mt-0.5 text-xs text-ash">
            Focus only on your active 90-day chapter. Complete its milestone to unlock the next arc.
          </p>
        </div>

        <div className="relative space-y-3.5 before:absolute before:bottom-5 before:left-3.5 before:top-5 before:w-px before:bg-white/10">
          {state.chapters.map((ch, idx) => {
            const isActive = ch.status === "active";
            const isDone = ch.status === "completed";
            return (
              <div
                key={ch.index}
                data-eu-reveal
                className="eu-reveal-card relative pl-10"
                style={{ "--i": idx } as React.CSSProperties}
              >
                <span
                  className={`absolute left-1 top-3.5 flex h-5 w-5 items-center justify-center rounded-full border ${
                    isDone
                      ? "border-verdant bg-verdant/20 text-verdant"
                      : isActive
                      ? "border-amber-lantern bg-amber-lantern/20 text-amber-lantern"
                      : "border-white/15 bg-[#120f0d] text-ash/50"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : isActive ? (
                    <span className="h-2 w-2 rounded-full bg-amber-lantern" />
                  ) : (
                    <Lock className="h-2.5 w-2.5" />
                  )}
                </span>

                <div
                  className={`rounded-xl border p-4 ${
                    isActive
                      ? "border-amber-lantern/40 bg-amber-lantern/[0.05]"
                      : "border-white/[0.07] bg-[#120f0d]"
                  } ${ch.status === "locked" ? "opacity-65" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono-num text-ash">
                      Year {ch.yearHorizon} • Chapter {ch.index}
                    </span>
                    <span
                      className={`font-medium capitalize ${
                        isActive
                          ? "text-amber-lantern"
                          : isDone
                          ? "text-verdant"
                          : "text-ash/70"
                      }`}
                    >
                      {ch.status}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-parchment">{ch.title}</h3>
                  <div className="eu-reveal-meta">
                    <p className="mt-1 text-xs text-ash">{ch.milestoneSummary}</p>
                    <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-parchment/80">
                      <Crown className="h-3.5 w-3.5 text-amber-lantern" />
                      <span>Milestone: {ch.bossTitle}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>

      {/* Progressive Disclosure: 5-Attribute Radar Breakdown */}
      <TavernCard variant="surface">
        <button
          type="button"
          aria-expanded={showAttributes}
          onClick={() => setShowAttributes((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
        >
          <span>View 5-Attribute Breakdown &amp; Radar</span>
          {showAttributes ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showAttributes && (
          <div className="grid gap-6 border-t border-white/[0.07] p-5 sm:grid-cols-2">
            <div className="space-y-3">
              {ATTRIBUTE_KEYS.map((key) => {
                const meta = ATTRIBUTE_META[key];
                const score = attributes[key];
                const ratio = Math.max(0, Math.min(1, score / 100));
                const percent = Math.round(ratio * 100);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-parchment">{meta.label}</span>
                      <span className="font-mono-num text-amber-lantern">{score}/100</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${meta.label} attribute score`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      className="eu-progress-track h-1.5 w-full"
                    >
                      <div
                        className="eu-progress-fill"
                        style={
                          {
                            "--progress-ratio": ratio,
                            "--eu-progress-fill-bg": meta.color,
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <AttributeRadarChart data={radarData} height={220} />
          </div>
        )}
      </TavernCard>
    </div>
  );
}
