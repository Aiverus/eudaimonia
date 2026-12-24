"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Compass,
  Dumbbell,
  Flame,
  GraduationCap,
  Palette,
  PenLine,
  Rocket,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  WORKING_STYLE_SCENARIOS,
  buildWorkingStyleProfile,
  type BaselineLevel,
  type ComfortBoundaries,
  type RealityCalibration,
  type WorkingStyleAnswers,
} from "@/lib/engine";
import type { ForgedBuild } from "@/lib/ai/schemas";
import type { Dictionary, Language } from "@/lib/i18n";
import { buildCharacterFromForge } from "@/lib/storage/bootstrap";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";
import { TavernCard } from "@/components/ui/TavernCard";
import { PreferenceControls } from "@/components/ui/PreferenceControls";

type LifePathId = keyof Dictionary["onboarding"]["lifePaths"];

interface LifePathMeta {
  id: LifePathId;
  defaultFrictionIndex: number;
  icon: LucideIcon;
}

interface LifePathOption {
  id: LifePathId;
  label: string;
  tagline: string;
  identityPhrase: string;
  defaultFrictionIndex: number;
  icon: LucideIcon;
  goals: readonly string[];
}

const LIFE_PATH_META: readonly LifePathMeta[] = [
  { id: "software-builder", defaultFrictionIndex: 0, icon: Code2 },
  { id: "med-grad-scholar", defaultFrictionIndex: 3, icon: GraduationCap },
  { id: "indie-founder", defaultFrictionIndex: 2, icon: Rocket },
  { id: "creative-artisan", defaultFrictionIndex: 2, icon: Palette },
  { id: "iron-athlete", defaultFrictionIndex: 1, icon: Dumbbell },
  { id: "balanced-polymath", defaultFrictionIndex: 1, icon: Compass },
];

const DAILY_BUDGET_OPTIONS = [30, 60, 90, 120] as const;
const STARTING_LEVEL_VALUES: readonly BaselineLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
];

type FlowStep = 1 | 2 | 3 | "generating" | 4;

function formatGoalList(goals: string[], lang: Language): string {
  const cleaned = goals.map((g) => g.charAt(0).toLowerCase() + g.slice(1));
  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned[0];
  if (lang === "vi") {
    if (cleaned.length === 2) return `${cleaned[0]} và ${cleaned[1]}`;
    return `${cleaned.slice(0, -1).join(", ")} và ${cleaned[cleaned.length - 1]}`;
  }
  if (cleaned.length === 2) return `${cleaned[0]} and ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(", ")}, and ${cleaned[cleaned.length - 1]}`;
}

function composeVisionFromSelection(
  path: LifePathOption | null,
  goals: string[],
  dict: Dictionary,
  lang: Language,
  interpolateFn: (template: string, params?: Record<string, string | number>) => string
): string {
  if (!path) return "";
  if (goals.length === 0) {
    return interpolateFn(dict.onboarding.visionComposePrefix, {
      identity: path.identityPhrase,
    });
  }
  return interpolateFn(dict.onboarding.visionComposeWithGoals, {
    identity: path.identityPhrase,
    goals: formatGoalList(goals, lang),
  });
}

export function FutureProjectionFlow({
  isResetFlow = false,
  embedded = false,
}: {
  isResetFlow?: boolean;
  embedded?: boolean;
}) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { lang, dict, interpolate } = useLanguage();
  const { state, hydrated, saveCharacter, loadSampleVeteran } = useGame();

  const isLight = resolvedTheme === "light";
  const amberCtaText = isLight ? "text-[#FFFDF9]" : "text-[#14100b]";

  const lifePaths = useMemo<LifePathOption[]>(
    () =>
      LIFE_PATH_META.map((meta) => {
        const localized = dict.onboarding.lifePaths[meta.id];
        return {
          id: meta.id,
          label: localized.label,
          tagline: localized.tagline,
          identityPhrase: localized.identityPhrase,
          defaultFrictionIndex: meta.defaultFrictionIndex,
          icon: meta.icon,
          goals: localized.goals,
        };
      }),
    [dict]
  );

  const frictionOptions = dict.onboarding.frictionOptions;

  const [step, setStep] = useState<FlowStep>(1);
  const [displayName, setDisplayName] = useState("");
  const [selectedPathId, setSelectedPathId] = useState<LifePathId | null>(null);
  const [selectedGoalIndices, setSelectedGoalIndices] = useState<number[]>([]);
  const [customVision, setCustomVision] = useState("");
  const [isCustomVision, setIsCustomVision] = useState(false);
  const [showCustomEditor, setShowCustomEditor] = useState(false);

  const [driftHoursPerDay, setDriftHoursPerDay] = useState(2.5);
  const [mainFrictionIndex, setMainFrictionIndex] = useState(0);
  const [dailyFocusBudget, setDailyFocusBudget] = useState<number>(90);
  const [startingLevel, setStartingLevel] = useState<BaselineLevel>("intermediate");
  const [calibrationConstraint, setCalibrationConstraint] = useState("");
  const [target90DayOutcome, setTarget90DayOutcome] = useState("");
  const [showBoundaries, setShowBoundaries] = useState(false);
  const [boundaries, setBoundaries] = useState<ComfortBoundaries>({
    physical: true,
    social: true,
    focus: true,
    intensity: "demanding",
    exclusions: "",
  });

  const [forged, setForged] = useState<ForgedBuild | null>(null);
  const [providerUsed, setProviderUsed] = useState("fallback");
  const [error, setError] = useState<string | null>(null);
  const [workingStyleAnswers, setWorkingStyleAnswers] = useState<WorkingStyleAnswers>({
    stalledProject: "prototype_fast",
    learningStyle: "build_and_break",
    pressureRecharge: "solo_quiet",
  });

  const workingStyleProfile = useMemo(
    () => buildWorkingStyleProfile(workingStyleAnswers, lang),
    [workingStyleAnswers, lang]
  );

  const operatingStyleDetail = useMemo(
    () =>
      workingStyleProfile.summary.replace(
        /^(Operating style:|Phong cách vận hành:)\s*/i,
        ""
      ),
    [workingStyleProfile.summary]
  );

  const selectedPath = useMemo(
    () => lifePaths.find((p) => p.id === selectedPathId) ?? null,
    [lifePaths, selectedPathId]
  );

  const selectedGoals = useMemo(() => {
    if (!selectedPath) return [];
    return selectedGoalIndices
      .map((idx) => selectedPath.goals[idx])
      .filter((g): g is string => typeof g === "string");
  }, [selectedPath, selectedGoalIndices]);

  const mainFriction = frictionOptions[mainFrictionIndex] ?? frictionOptions[0];

  const composedVision = useMemo(
    () => composeVisionFromSelection(selectedPath, selectedGoals, dict, lang, interpolate),
    [selectedPath, selectedGoals, dict, lang, interpolate]
  );

  const effectiveVision = isCustomVision ? customVision : composedVision;

  const fiveYearDriftHours = Math.round(driftHoursPerDay * 365 * 5);
  const fiveYearDriftDays = Math.round(fiveYearDriftHours / 24);
  const reclaimedDailyHours = Math.max(1, Number((driftHoursPerDay * 0.6).toFixed(1)));
  const fiveYearCompoundedHours = Math.round(reclaimedDailyHours * 365 * 5);

  const boundaryLabels: Record<"focus" | "physical" | "social", string> = {
    focus: dict.onboarding.boundaryFocus,
    physical: dict.onboarding.boundaryPhysical,
    social: dict.onboarding.boundarySocial,
  };

  function handleDemo() {
    loadSampleVeteran();
    router.push("/tavern");
  }

  function handleSelectPath(path: LifePathOption) {
    setError(null);
    const switchingPath = selectedPathId !== path.id;
    setSelectedPathId(path.id);
    if (switchingPath) {
      setSelectedGoalIndices([0, 1]);
      setMainFrictionIndex(path.defaultFrictionIndex);
      if (!isCustomVision) {
        setCustomVision(
          composeVisionFromSelection(
            path,
            [...path.goals.slice(0, 2)],
            dict,
            lang,
            interpolate
          )
        );
      }
    }
  }

  function handleToggleGoal(goalIndex: number) {
    setError(null);
    setSelectedGoalIndices((prev) => {
      const next = prev.includes(goalIndex)
        ? prev.filter((i) => i !== goalIndex)
        : [...prev, goalIndex];
      if (!isCustomVision && selectedPath) {
        const nextGoals = next
          .map((idx) => selectedPath.goals[idx])
          .filter((g): g is string => typeof g === "string");
        setCustomVision(
          composeVisionFromSelection(selectedPath, nextGoals, dict, lang, interpolate)
        );
      }
      return next;
    });
  }

  function handleStep1Next() {
    setError(null);
    if (!displayName.trim()) {
      setError(dict.onboarding.errEnterName);
      return;
    }
    if (!selectedPath) {
      setError(dict.onboarding.errChoosePath);
      return;
    }
    setStep(2);
  }

  function handleStep2Next() {
    setError(null);
    if (selectedGoalIndices.length === 0 && !isCustomVision) {
      setError(dict.onboarding.errPickGoal);
      return;
    }
    if (effectiveVision.trim().length < 15) {
      setError(dict.onboarding.errVisionShort);
      return;
    }
    setStep(3);
  }

  async function handleGenerateProjection() {
    setError(null);
    setStep("generating");
    const baseline = interpolate(dict.onboarding.baselineTemplate, {
      hours: driftHoursPerDay,
      friction: mainFriction.toLowerCase(),
    });
    const oath = interpolate(dict.onboarding.oathTemplate, {
      hours: reclaimedDailyHours,
    });

    try {
      const profileForForge = buildWorkingStyleProfile(workingStyleAnswers, lang);
      const res = await fetch("/api/ai/forge-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          vision5Yr: effectiveVision.trim(),
          currentBaseline: baseline,
          day1Oath: oath,
          comfortBoundaries: boundaries,
          workingStyleProfile: profileForForge,
          language: lang,
        }),
      });
      if (!res.ok) {
        let message = interpolate(dict.errors.forgeBuildFailed, { status: res.status });
        try {
          const errData = await res.json();
          if (errData && typeof errData.error === "string" && errData.error.trim()) {
            message = errData.error;
          }
        } catch {
          // Handle non-JSON error responses cleanly
        }
        throw new Error(message);
      }
      const data = await res.json();
      if (!data?.build) {
        throw new Error(data?.error || dict.errors.forgeBuildGeneric);
      }
      setForged(data.build);
      setProviderUsed(data.provider || "fallback");
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.errors.generatePlanGeneric);
      setStep(3);
    }
  }

  function handleStartDay1() {
    if (!forged) return;
    const baseline = interpolate(dict.onboarding.baselineTemplate, {
      hours: driftHoursPerDay,
      friction: mainFriction.toLowerCase(),
    });
    const oath = interpolate(dict.onboarding.oathTemplate, {
      hours: reclaimedDailyHours,
    });
    const calibration: Partial<RealityCalibration> = {
      dailyBudgetMinutes: dailyFocusBudget,
      weekdayCapacityMinutes: dailyFocusBudget,
      weekendCapacityMinutes: Math.min(240, Math.round(dailyFocusBudget * 1.25)),
      capacityMode: "standard",
      domainBaselines: {
        craft: startingLevel,
        charisma: startingLevel,
        vitality: startingLevel,
        intellect: startingLevel,
        willpower: startingLevel,
      },
      constraints: calibrationConstraint.trim() || boundaries.exclusions.trim(),
      target90DayOutcome: target90DayOutcome.trim(),
    };
    const profileForCharacter = buildWorkingStyleProfile(workingStyleAnswers, lang);
    const character = buildCharacterFromForge(
      {
        displayName: displayName.trim(),
        vision5Yr: effectiveVision.trim(),
        currentBaseline: baseline,
        day1Oath: oath,
        comfortBoundaries: boundaries,
        forged,
        mode: "guest",
        calibration,
        workingStyleProfile: profileForCharacter,
        lang,
      },
      calibration
    );
    saveCharacter(character);
    router.push("/tavern");
  }

  const progressIndex = step === "generating" ? 4 : step;

  const FlowWrapper = embedded ? "div" : "main";

  const flowContent = (
    <FlowWrapper className={embedded ? "w-full" : "my-10"}>
      {/* Progress Dots (4 Steps) */}
      <div className="mb-6 flex items-center justify-center gap-2">
        {[1, 2, 3, 4].map((idx) => {
          const active = progressIndex === idx;
          const passed = progressIndex > idx;
          return (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                active
                  ? "w-8 bg-amber-lantern"
                  : passed
                    ? "w-4 bg-amber-lantern/45"
                    : "w-4 bg-parchment/15"
              }`}
            />
          );
        })}
      </div>

      {/* STEP 1: CHOOSE YOUR PATH */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern/90">
              {dict.onboarding.step1Eyebrow}
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              {dict.onboarding.step1Title}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              {dict.onboarding.step1Subtitle}
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="eudaimonia-first-name"
                  className="mb-1.5 block text-xs font-medium text-ash"
                >
                  {dict.onboarding.nameLabel}
                </label>
                <input
                  id="eudaimonia-first-name"
                  type="text"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={dict.onboarding.namePlaceholder}
                  className="w-full rounded-xl border border-tavern-border bg-tavern-bg px-4 py-3 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-ash">
                    {dict.onboarding.selectPathLabel}
                  </span>
                  <span className="text-[11px] text-ash/75">{dict.onboarding.tapOneCard}</span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {lifePaths.map((path) => {
                    const Icon = path.icon;
                    const active = selectedPathId === path.id;
                    return (
                      <button
                        key={path.id}
                        type="button"
                        onClick={() => handleSelectPath(path)}
                        className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? "border-amber-lantern/70 bg-amber-lantern/12 text-parchment"
                            : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/35 hover:text-parchment"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            active
                              ? "border-amber-lantern/40 bg-amber-lantern/20 text-amber-lantern"
                              : "border-tavern-border bg-tavern-surface text-ash group-hover:text-parchment"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm font-semibold ${
                                active ? "text-parchment" : "text-parchment/90"
                              }`}
                            >
                              {path.label}
                            </span>
                            {active && (
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-lantern ${amberCtaText}`}
                              >
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-snug text-ash">{path.tagline}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-crimson">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleStep1Next}
                className={`flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
              >
                {dict.onboarding.step1Cta}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </TavernCard>
        </div>
      )}

      {/* STEP 2: PICK YOUR 5-YEAR GOALS (ZERO TYPING REQUIRED, OPTIONAL CUSTOM) */}
      {step === 2 && selectedPath && (
        <div className="space-y-6">
          <div className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern/90">
              {interpolate(dict.onboarding.step2Eyebrow, { pathLabel: selectedPath.label })}
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              {dict.onboarding.step2Title}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              {dict.onboarding.step2Subtitle}
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-5">
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ash">
                    {interpolate(dict.onboarding.curatedGoalsLabel, {
                      pathLabel: selectedPath.label,
                    })}
                  </span>
                  <span className="font-mono-num rounded-full border border-tavern-border bg-tavern-walnut/40 px-2.5 py-0.5 text-[11px] text-amber-lantern">
                    {interpolate(dict.onboarding.selectedCount, {
                      count: selectedGoalIndices.length,
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedPath.goals.map((goal, idx) => {
                    const active = selectedGoalIndices.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleToggleGoal(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "border-amber-lantern/70 bg-amber-lantern/15 text-parchment"
                            : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/40 hover:text-parchment"
                        }`}
                      >
                        <span
                          className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                            active
                              ? `border-amber-lantern bg-amber-lantern ${amberCtaText}`
                              : "border-tavern-border"
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Auto-Composed Vision Preview */}
              <div className="rounded-xl border border-tavern-border bg-tavern-bg px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern/90">
                    {dict.onboarding.visionPreviewLabel}{" "}
                    {isCustomVision
                      ? dict.onboarding.visionCustomizedTag
                      : dict.onboarding.visionAutoTag}
                  </span>
                  {isCustomVision && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomVision(false);
                        setCustomVision(composedVision);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-ash hover:text-parchment"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {dict.onboarding.resetToChips}
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-parchment/90">
                  {effectiveVision || dict.onboarding.visionEmptyHint}
                </p>
              </div>

              {/* Collapsible Optional Custom Vision Editor */}
              <div className="rounded-xl border border-tavern-border bg-tavern-bg">
                <button
                  type="button"
                  aria-expanded={showCustomEditor}
                  onClick={() => {
                    if (!showCustomEditor && !isCustomVision) {
                      setCustomVision(composedVision);
                    }
                    setShowCustomEditor((v) => !v);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3 text-xs text-ash transition-colors hover:text-parchment"
                >
                  <span className="inline-flex items-center gap-2">
                    <PenLine className="h-3.5 w-3.5 text-amber-lantern/80" />
                    {dict.onboarding.customizeVisionToggle}
                  </span>
                  {showCustomEditor ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showCustomEditor && (
                  <div className="border-t border-tavern-border px-4 py-3.5">
                    <label htmlFor="eudaimonia-custom-vision" className="sr-only">
                      {dict.onboarding.visionPreviewLabel}
                    </label>
                    <textarea
                      id="eudaimonia-custom-vision"
                      rows={3}
                      maxLength={1200}
                      value={isCustomVision ? customVision : composedVision}
                      onChange={(e) => {
                        setIsCustomVision(true);
                        setCustomVision(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={dict.onboarding.customVisionPlaceholder}
                      className="w-full rounded-xl border border-tavern-border bg-tavern-surface px-3.5 py-2.5 text-sm leading-relaxed text-parchment placeholder:text-ash/60 focus:border-amber-lantern/70 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Working-Style Lens: 3 Fast Single-Tap Scenarios (Free for Everyone) */}
              <div className="space-y-4 rounded-xl border border-tavern-border bg-tavern-bg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-parchment">
                      <Compass className="h-3.5 w-3.5 text-amber-lantern" />
                      {lang === "vi" ? "Phong cách làm việc của bạn" : "How you work best"}
                    </span>
                    <p className="mt-0.5 text-[11px] text-ash">
                      {lang === "vi"
                        ? "3 lựa chọn nhanh để tách biệt đích đến 5 năm với cách thực thi phù hợp nhất với bạn."
                        : "3 quick taps so your daily actions fit how you actually operate."}
                    </p>
                  </div>
                  <span className="font-mono-num rounded-full border border-tavern-border bg-tavern-surface px-2.5 py-0.5 text-[10px] font-medium text-ash">
                    {lang === "vi" ? "~10 giây" : "~10 sec"}
                  </span>
                </div>

                <div className="space-y-3.5">
                  {WORKING_STYLE_SCENARIOS.map((scenario, scenarioIdx) => {
                    const selectedVal = workingStyleAnswers[scenario.key];
                    return (
                      <div key={scenario.key} className="space-y-2">
                        <p className="text-xs font-medium text-parchment/95">
                          <span className="font-mono-num mr-1.5 text-amber-lantern">
                            {scenarioIdx + 1}.
                          </span>
                          {lang === "vi" ? scenario.promptVi : scenario.promptEn}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {scenario.options.map((opt) => {
                            const active = selectedVal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setWorkingStyleAnswers(
                                    (prev) =>
                                      ({
                                        ...prev,
                                        [scenario.key]: opt.value,
                                      }) as WorkingStyleAnswers
                                  )
                                }
                                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                                  active
                                    ? "border-amber-lantern/70 bg-amber-lantern/12 text-parchment"
                                    : "border-tavern-border bg-tavern-surface text-ash hover:border-amber-lantern/35 hover:text-parchment"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1.5">
                                  <span
                                    className={`text-xs font-semibold leading-snug ${
                                      active ? "text-parchment" : "text-parchment/90"
                                    }`}
                                  >
                                    {lang === "vi" ? opt.labelVi : opt.labelEn}
                                  </span>
                                  {active && (
                                    <span
                                      className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-lantern ${amberCtaText}`}
                                    >
                                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1.5 text-[11px] leading-snug text-ash">
                                  {lang === "vi" ? opt.detailVi : opt.detailEn}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-crimson">
                  {error}
                </p>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-tavern-border px-4 py-3 text-xs font-medium text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {dict.common.back}
                </button>
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
                >
                  {dict.onboarding.step2Cta}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </TavernCard>
        </div>
      )}

      {/* STEP 3: HONEST DRIFT CHECK */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern/90">
              {dict.onboarding.step3Eyebrow}
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              {dict.onboarding.step3Title}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              {dict.onboarding.step3Subtitle}
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-6">
              {/* Interactive Drift Slider + Instant Visceral Number */}
              <div className="rounded-xl border border-tavern-border bg-tavern-bg p-5 text-center">
                <div className="font-mono-num text-4xl font-semibold text-parchment">
                  {driftHoursPerDay.toFixed(1)}{" "}
                  <span className="text-base font-normal text-ash">
                    {dict.common.hoursPerDay}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={6}
                  step={0.5}
                  value={driftHoursPerDay}
                  onChange={(e) => setDriftHoursPerDay(Number(e.target.value))}
                  aria-label={dict.onboarding.driftSliderAria}
                  className="mt-4 w-full accent-amber-lantern"
                />
                <p className="mt-3 text-xs text-ash">
                  {interpolate(dict.onboarding.driftImpactText, {
                    hours: fiveYearDriftHours.toLocaleString(),
                    days: fiveYearDriftDays,
                  })}
                </p>
              </div>

              {/* Primary Friction Selector */}
              <div>
                <span className="mb-2 block text-xs font-medium text-ash">
                  {dict.onboarding.frictionLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {frictionOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMainFrictionIndex(idx)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        mainFrictionIndex === idx
                          ? "border-amber-lantern/60 bg-amber-lantern/12 text-parchment"
                          : "border-tavern-border bg-tavern-bg text-ash hover:border-amber-lantern/35 hover:text-parchment"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Reality Calibration */}
              <div className="space-y-4 rounded-xl border border-tavern-border bg-tavern-bg p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-parchment">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-amber-lantern" />
                    {dict.onboarding.calibrationTitle}
                  </span>
                  <span className="text-[11px] text-ash">{dict.onboarding.calibrationHint}</span>
                </div>

                {/* Daily Focus Budget Pills */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-ash">
                    {dict.onboarding.dailyBudgetLabel}
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {DAILY_BUDGET_OPTIONS.map((mins) => {
                      const active = dailyFocusBudget === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDailyFocusBudget(mins)}
                          className={`font-mono-num rounded-lg border py-2 text-xs font-semibold transition-colors ${
                            active
                              ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                              : "border-tavern-border bg-tavern-surface text-ash hover:border-amber-lantern/40 hover:text-parchment"
                          }`}
                        >
                          {interpolate(dict.common.minutesShort, { count: mins })}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Starting Level Pills */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-ash">
                    {dict.onboarding.startingLevelLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {STARTING_LEVEL_VALUES.map((level) => {
                      const active = startingLevel === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setStartingLevel(level)}
                          className={`rounded-lg border py-2 text-xs font-medium transition-colors ${
                            active
                              ? "border-amber-lantern/60 bg-amber-lantern/15 text-parchment"
                              : "border-tavern-border bg-tavern-surface text-ash hover:border-amber-lantern/40 hover:text-parchment"
                          }`}
                        >
                          {dict.engine.baselineLevels[level]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Constraint / Peak Window & 90-Day Target */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="eudaimonia-calibration-constraint"
                      className="mb-1 block text-[11px] text-ash"
                    >
                      {dict.onboarding.constraintLabel}
                    </label>
                    <input
                      id="eudaimonia-calibration-constraint"
                      type="text"
                      maxLength={200}
                      value={calibrationConstraint}
                      onChange={(e) => setCalibrationConstraint(e.target.value)}
                      placeholder={dict.onboarding.constraintPlaceholder}
                      className="w-full rounded-lg border border-tavern-border bg-tavern-surface px-3 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="eudaimonia-target-90"
                      className="mb-1 block text-[11px] text-ash"
                    >
                      {dict.onboarding.target90Label}
                    </label>
                    <input
                      id="eudaimonia-target-90"
                      type="text"
                      maxLength={200}
                      value={target90DayOutcome}
                      onChange={(e) => setTarget90DayOutcome(e.target.value)}
                      placeholder={dict.onboarding.target90Placeholder}
                      className="w-full rounded-lg border border-tavern-border bg-tavern-surface px-3 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Progressive Disclosure: Optional Accountability Boundaries */}
              <div className="rounded-xl border border-tavern-border bg-tavern-bg">
                <button
                  type="button"
                  aria-expanded={showBoundaries}
                  onClick={() => setShowBoundaries((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-xs text-ash hover:text-parchment"
                >
                  <span>{dict.onboarding.boundariesToggle}</span>
                  {showBoundaries ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showBoundaries && (
                  <div className="space-y-3 border-t border-tavern-border px-4 py-3.5">
                    <p className="text-[11px] text-ash">{dict.onboarding.boundariesHint}</p>
                    <div className="flex flex-wrap gap-2">
                      {(["focus", "physical", "social"] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setBoundaries((p) => {
                              const next = { ...p, [cat]: !p[cat] };
                              // Keep at least one accountability category active
                              if (!next.focus && !next.physical && !next.social) return p;
                              return next;
                            })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                            boundaries[cat]
                              ? "border-amber-lantern/50 bg-amber-lantern/12 text-parchment"
                              : "border-tavern-border text-ash"
                          }`}
                        >
                          {boundaries[cat] && <Check className="h-3 w-3 text-amber-lantern" />}
                          {boundaryLabels[cat]}
                        </button>
                      ))}
                    </div>
                    <label htmlFor="eudaimonia-boundaries-exclusions" className="sr-only">
                      {dict.onboarding.exclusionsPlaceholder}
                    </label>
                    <input
                      id="eudaimonia-boundaries-exclusions"
                      type="text"
                      maxLength={300}
                      value={boundaries.exclusions}
                      onChange={(e) =>
                        setBoundaries((p) => ({ ...p, exclusions: e.target.value }))
                      }
                      placeholder={dict.onboarding.exclusionsPlaceholder}
                      className="w-full rounded-lg border border-tavern-border bg-tavern-surface px-3 py-2 text-xs text-parchment placeholder:text-ash/60 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-crimson">
                  {error}
                </p>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-tavern-border px-4 py-3 text-xs font-medium text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {dict.common.back}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateProjection}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90`}
                >
                  <Sparkles className="h-4 w-4" />
                  {dict.onboarding.step3Cta}
                </button>
              </div>
            </div>
          </TavernCard>
        </div>
      )}

      {/* GENERATING STATE */}
      {step === "generating" && (
        <TavernCard variant="amber" className="px-6 py-16 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-lantern/15 text-amber-lantern">
            <Flame className="h-7 w-7" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-parchment">
            {dict.onboarding.generatingTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ash">
            {dict.onboarding.generatingSubtitle}
          </p>
        </TavernCard>
      )}

      {/* STEP 4: TWO FUTURES REVEAL */}
      {step === 4 && forged && (
        <div className="space-y-5">
          <div className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern">
              {interpolate(dict.onboarding.step4Eyebrow, {
                engineLabel:
                  providerUsed === "fallback"
                    ? dict.onboarding.engineSmart
                    : dict.onboarding.engineAi,
              })}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold text-parchment sm:text-4xl">
              {interpolate(dict.onboarding.step4Title, { name: displayName })}
            </h2>
          </div>

          {/* Visceral Side-by-Side Comparison */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TavernCard variant="surface" className="p-5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ash">
                {dict.onboarding.driftPathLabel}
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-crimson">
                {interpolate(dict.onboarding.driftPathValue, {
                  hours: fiveYearDriftHours.toLocaleString(),
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ash">
                {interpolate(dict.onboarding.driftPathBody, {
                  friction: mainFriction.toLowerCase(),
                })}
              </p>
            </TavernCard>

            <TavernCard variant="amber" className="p-5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                {dict.onboarding.eudaimoniaPathLabel}
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-parchment">
                {interpolate(dict.onboarding.eudaimoniaPathValue, {
                  hours: fiveYearCompoundedHours.toLocaleString(),
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-parchment/85">
                {interpolate(dict.onboarding.eudaimoniaPathBody, {
                  dailyHours: reclaimedDailyHours,
                  archetype: forged.archetypeClass,
                })}
              </p>
            </TavernCard>
          </div>

          {/* Immediate Actionable Benefit: Today's 3 Simple Quests */}
          <TavernCard variant="elevated" className="p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-parchment">
                  {dict.onboarding.day1QuestsTitle}
                </h3>
                <p className="mt-0.5 text-xs text-ash">
                  {interpolate(dict.onboarding.day1ChapterSub, {
                    title: forged.chapters[0]?.title ?? "",
                  })}
                </p>
              </div>
            </div>

            {/* Subtle 1-Line Operating Style Summary (Destination vs. Method) */}
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-tavern-border bg-tavern-bg/75 px-3 py-2 text-xs text-ash">
              <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-lantern" />
              <p className="leading-relaxed">
                <span className="font-medium text-parchment">
                  {lang === "vi"
                    ? "Tùy chỉnh theo cách bạn vận hành:"
                    : "Tailored to how you work:"}
                </span>{" "}
                {operatingStyleDetail}
              </p>
            </div>

            <ul className="mt-4 space-y-2.5">
              {forged.dailyTemplates.map((q) => (
                <li
                  key={q.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-tavern-border bg-tavern-bg px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-medium text-parchment">{q.title}</div>
                    <div className="text-xs text-ash">{q.description}</div>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-full bg-amber-lantern/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-lantern">
                    {interpolate(dict.common.xpAmount, { xp: q.xpReward })}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full rounded-xl border border-tavern-border px-4 py-3 text-xs font-medium text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment sm:w-auto"
              >
                {dict.onboarding.adjustInputs}
              </button>
              <button
                type="button"
                onClick={handleStartDay1}
                className={`flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-6 py-3.5 text-sm font-semibold ${amberCtaText} transition-opacity hover:opacity-90 sm:w-auto`}
              >
                {dict.onboarding.startDay1}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </TavernCard>
        </div>
      )}
    </FlowWrapper>
  );

  if (embedded) {
    return (
      <div className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8 sm:py-24">{flowContent}</div>
    );
  }

  return (
    <div className="relative z-10 h-dvh w-full overflow-y-auto overscroll-y-contain bg-tavern-bg text-parchment">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-between px-5 py-7 sm:px-8 sm:py-10">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/logo-hearth-laurel.jpg"
              alt={dict.common.appName}
              className="h-8 w-8 rounded-lg border border-tavern-border"
            />
            <span className="font-display text-sm font-semibold tracking-tight text-parchment">
              {dict.common.appName}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <PreferenceControls variant="topbar" />

            {hydrated && state && !isResetFlow ? (
              <Link
                href="/tavern"
                className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-surface px-3.5 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-amber-lantern/40"
              >
                {interpolate(dict.nav.continueAs, { name: state.displayName })}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleDemo}
                className="inline-flex items-center gap-1.5 rounded-full border border-tavern-border bg-tavern-surface px-3.5 py-1.5 text-xs font-medium text-ash transition-colors hover:border-amber-lantern/40 hover:text-parchment"
              >
                <Compass className="h-3.5 w-3.5 text-amber-lantern" />
                <span className="hidden sm:inline">{dict.nav.previewDemo}</span>
                <span className="sm:hidden">{dict.nav.demoShort}</span>
              </button>
            )}
          </div>
        </header>

        {flowContent}

        <footer className="text-center text-[11px] text-ash/75">
          {dict.onboarding.footerTagline}
        </footer>
      </div>
    </div>
  );
}
