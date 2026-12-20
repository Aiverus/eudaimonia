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
import type {
  BaselineLevel,
  ComfortBoundaries,
  RealityCalibration,
} from "@/lib/engine";
import type { ForgedBuild } from "@/lib/ai/schemas";
import { buildCharacterFromForge } from "@/lib/storage/bootstrap";
import { useGame } from "@/components/providers/GameProvider";
import { TavernCard } from "@/components/ui/TavernCard";

interface LifePathOption {
  id: string;
  label: string;
  tagline: string;
  identityPhrase: string;
  defaultFriction: string;
  icon: LucideIcon;
  goals: string[];
}

const LIFE_PATHS: LifePathOption[] = [
  {
    id: "software-builder",
    label: "Software Builder",
    tagline: "Sharp engineer shipping real products & resilient systems",
    identityPhrase: "a sharp software builder shipping tools people rely on",
    defaultFriction: "Late-night scrolling",
    icon: Code2,
    goals: [
      "Ship my own profitable product",
      "Build a 6-figure skill set",
      "Master systems & AI engineering",
      "Run a half-marathon",
      "Publish weekly technical writing",
      "Speak fearlessly in public",
    ],
  },
  {
    id: "med-grad-scholar",
    label: "Med / Grad Scholar",
    tagline: "Calm deep mastery, zero cramming, enduring energy",
    identityPhrase: "a calm, high-performing scholar with deep mastery and lasting energy",
    defaultFriction: "Exam crunch & cramming",
    icon: GraduationCap,
    goals: [
      "Zero-cramming 3.9 GPA",
      "Publish original research",
      "Build deep mentor relationships",
      "Run a half-marathon",
      "Own calm, consistent 6 AM mornings",
      "Speak fearlessly in public",
    ],
  },
  {
    id: "indie-founder",
    label: "Indie Founder",
    tagline: "Profitable independent business & full ownership of time",
    identityPhrase: "an independent founder who owns my craft, income, and calendar",
    defaultFriction: "Overthinking instead of shipping",
    icon: Rocket,
    goals: [
      "Ship my own profitable product",
      "Own my calendar & income",
      "Build an authentic audience",
      "Speak fearlessly in public",
      "Stay lean, strong & energized",
      "Read 24 books a year",
    ],
  },
  {
    id: "creative-artisan",
    label: "Creative Artisan",
    tagline: "Distinctive body of work & disciplined studio craft",
    identityPhrase: "a disciplined creative artisan known for original, enduring work",
    defaultFriction: "Overthinking instead of shipping",
    icon: Palette,
    goals: [
      "Publish a signature body of work",
      "Earn a living from my craft",
      "Ship creative work every week",
      "Build a calm daily studio ritual",
      "Speak fearlessly in public",
      "Stay physically strong & mobile",
    ],
  },
  {
    id: "iron-athlete",
    label: "Iron Athlete",
    tagline: "Relentless physical conditioning & unshakeable daily routine",
    identityPhrase: "a resilient athlete with peak conditioning and unshakeable discipline",
    defaultFriction: "Inconsistent routine",
    icon: Dumbbell,
    goals: [
      "Run a half-marathon",
      "Hit peak strength & conditioning",
      "Master sleep & nutrition habits",
      "Compete in a landmark endurance event",
      "Build a 6-figure skill set",
      "Lead others through discipline",
    ],
  },
  {
    id: "balanced-polymath",
    label: "Balanced Polymath",
    tagline: "Strong mind, fit body, meaningful work & calm evenings",
    identityPhrase: "a grounded polymath compounding career, health, and meaningful relationships",
    defaultFriction: "Inconsistent routine",
    icon: Compass,
    goals: [
      "Build a 6-figure skill set",
      "Run a half-marathon",
      "Ship my own profitable product",
      "Zero-cramming deep learning habit",
      "Speak fearlessly in public",
      "Protect calm evenings & relationships",
    ],
  },
];

const FRICTION_OPTIONS = [
  "Late-night scrolling",
  "Inconsistent routine",
  "Overthinking instead of shipping",
  "Exam crunch & cramming",
];

const DAILY_BUDGET_OPTIONS = [30, 60, 90, 120] as const;
const STARTING_LEVEL_OPTIONS: Array<{ value: BaselineLevel; label: string }> = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

type FlowStep = 1 | 2 | 3 | "generating" | 4;

function formatGoalList(goals: string[]): string {
  const cleaned = goals.map((g) => g.charAt(0).toLowerCase() + g.slice(1));
  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned[0];
  if (cleaned.length === 2) return `${cleaned[0]} and ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(", ")}, and ${cleaned[cleaned.length - 1]}`;
}

function composeVisionFromSelection(path: LifePathOption | null, goals: string[]): string {
  if (!path) return "";
  if (goals.length === 0) {
    return `In 5 years, I want to become ${path.identityPhrase}.`;
  }
  return `In 5 years, I want to become ${path.identityPhrase}, where I ${formatGoalList(goals)}.`;
}

export function FutureProjectionFlow({
  isResetFlow = false,
  embedded = false,
}: {
  isResetFlow?: boolean;
  embedded?: boolean;
}) {
  const router = useRouter();
  const { state, hydrated, saveCharacter, loadSampleVeteran } = useGame();

  const [step, setStep] = useState<FlowStep>(1);
  const [displayName, setDisplayName] = useState("");
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [customVision, setCustomVision] = useState("");
  const [isCustomVision, setIsCustomVision] = useState(false);
  const [showCustomEditor, setShowCustomEditor] = useState(false);

  const [driftHoursPerDay, setDriftHoursPerDay] = useState(2.5);
  const [mainFriction, setMainFriction] = useState(FRICTION_OPTIONS[0]);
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

  const selectedPath = useMemo(
    () => LIFE_PATHS.find((p) => p.id === selectedPathId) ?? null,
    [selectedPathId]
  );

  const composedVision = useMemo(
    () => composeVisionFromSelection(selectedPath, selectedGoals),
    [selectedPath, selectedGoals]
  );

  const effectiveVision = isCustomVision ? customVision : composedVision;

  const fiveYearDriftHours = Math.round(driftHoursPerDay * 365 * 5);
  const fiveYearDriftDays = Math.round(fiveYearDriftHours / 24);
  const reclaimedDailyHours = Math.max(1, Number((driftHoursPerDay * 0.6).toFixed(1)));
  const fiveYearCompoundedHours = Math.round(reclaimedDailyHours * 365 * 5);

  function handleDemo() {
    loadSampleVeteran();
    router.push("/tavern");
  }

  function handleSelectPath(path: LifePathOption) {
    setError(null);
    const switchingPath = selectedPathId !== path.id;
    setSelectedPathId(path.id);
    if (switchingPath) {
      setSelectedGoals(path.goals.slice(0, 2));
      setMainFriction(path.defaultFriction);
      if (!isCustomVision) {
        setCustomVision(composeVisionFromSelection(path, path.goals.slice(0, 2)));
      }
    }
  }

  function handleToggleGoal(goal: string) {
    setError(null);
    setSelectedGoals((prev) => {
      const next = prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal];
      if (!isCustomVision) {
        setCustomVision(composeVisionFromSelection(selectedPath, next));
      }
      return next;
    });
  }

  function handleStep1Next() {
    setError(null);
    if (!displayName.trim()) {
      setError("Enter your first name or callsign.");
      return;
    }
    if (!selectedPath) {
      setError("Choose a 5-year path to get started.");
      return;
    }
    setStep(2);
  }

  function handleStep2Next() {
    setError(null);
    if (selectedGoals.length === 0 && !isCustomVision) {
      setError("Pick at least 1 goal chip or write your own vision below.");
      return;
    }
    if (effectiveVision.trim().length < 15) {
      setError("Your 5-year vision needs at least a short sentence (15+ characters).");
      return;
    }
    setStep(3);
  }

  async function handleGenerateProjection() {
    setError(null);
    setStep("generating");
    const baseline = `Losing ~${driftHoursPerDay} hrs/day to ${mainFriction.toLowerCase()}.`;
    const oath = `Reclaim ${reclaimedDailyHours} focused hours a day toward my 5-year vision.`;

    try {
      const res = await fetch("/api/ai/forge-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          vision5Yr: effectiveVision.trim(),
          currentBaseline: baseline,
          day1Oath: oath,
          comfortBoundaries: boundaries,
        }),
      });
      if (!res.ok) {
        let message = `Could not build your 5-year path (HTTP ${res.status}).`;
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
        throw new Error(data?.error || "Could not build your 5-year path.");
      }
      setForged(data.build);
      setProviderUsed(data.provider || "fallback");
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate your plan.");
      setStep(3);
    }
  }

  function handleStartDay1() {
    if (!forged) return;
    const baseline = `Losing ~${driftHoursPerDay} hrs/day to ${mainFriction.toLowerCase()}.`;
    const oath = `Reclaim ${reclaimedDailyHours} focused hours a day toward my 5-year vision.`;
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
                  : "w-4 bg-white/12"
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
              Step 1 of 4 • Choose Your Path
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              Who are you building toward?
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              No blank pages. Pick the 5-year direction that feels closest — you can tailor every
              goal next.
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="eudaimonia-first-name"
                  className="mb-1.5 block text-xs font-medium text-ash"
                >
                  Your first name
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
                  placeholder="e.g., Duy"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-4 py-3 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-ash">Select your 5-year life path</span>
                  <span className="text-[11px] text-ash/70">Tap one card</span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {LIFE_PATHS.map((path) => {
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
                            : "border-white/8 bg-[#120f0d] text-ash hover:border-white/20 hover:text-parchment"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            active
                              ? "border-amber-lantern/40 bg-amber-lantern/20 text-amber-lantern"
                              : "border-white/8 bg-white/[0.03] text-ash group-hover:text-parchment"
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
                              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-lantern text-[#14100b]">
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
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-[#ff9b87]">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleStep1Next}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3.5 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90"
              >
                Pick Your 5-Year Goals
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
              Step 2 of 4 • {selectedPath.label}
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              Pick your 5-year milestones.
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              Tap 2–3 goals that matter most. We compose your vision automatically — zero typing
              required.
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-5">
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ash">
                    Curated goals for {selectedPath.label}
                  </span>
                  <span className="font-mono-num rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-amber-lantern">
                    {selectedGoals.length} selected · aim for 2–3
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedPath.goals.map((goal) => {
                    const active = selectedGoals.includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => handleToggleGoal(goal)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "border-amber-lantern/70 bg-amber-lantern/15 text-parchment"
                            : "border-white/10 bg-[#120f0d] text-ash hover:border-white/25 hover:text-parchment"
                        }`}
                      >
                        <span
                          className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                            active
                              ? "border-amber-lantern bg-amber-lantern text-[#14100b]"
                              : "border-white/20"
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
              <div className="rounded-xl border border-white/8 bg-[#110e0c] px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern/90">
                    Your 5-Year Vision {isCustomVision ? "(Customized)" : "(Auto-composed)"}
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
                      Reset to chips
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-parchment/90">
                  {effectiveVision || "Select at least one goal chip above to compose your vision."}
                </p>
              </div>

              {/* Collapsible Optional Custom Vision Editor */}
              <div className="rounded-xl border border-white/8 bg-[#120f0d]">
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
                    Customize or write your own vision (optional)
                  </span>
                  {showCustomEditor ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showCustomEditor && (
                  <div className="border-t border-white/8 px-4 py-3.5">
                    <label htmlFor="eudaimonia-custom-vision" className="sr-only">
                      Custom 5-year vision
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
                      placeholder="In 5 years, I want to..."
                      className="w-full rounded-xl border border-white/10 bg-[#171310] px-3.5 py-2.5 text-sm leading-relaxed text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-[#ff9b87]">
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-4 py-3 text-xs font-medium text-ash hover:text-parchment"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90"
                >
                  Continue to Drift Check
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
              Step 3 of 4 • Reality Check
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
              How much of your day slips into drift?
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
              Scrolling, procrastinating, or unfocused hours. Be honest — this powers your 5-year
              projection.
            </p>
          </div>

          <TavernCard variant="elevated" className="p-6 sm:p-7">
            <div className="space-y-6">
              {/* Interactive Drift Slider + Instant Visceral Number */}
              <div className="rounded-xl bg-[#110e0c] p-5 text-center">
                <div className="font-mono-num text-4xl font-semibold text-parchment">
                  {driftHoursPerDay.toFixed(1)}{" "}
                  <span className="text-base font-normal text-ash">hrs / day</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={6}
                  step={0.5}
                  value={driftHoursPerDay}
                  onChange={(e) => setDriftHoursPerDay(Number(e.target.value))}
                  aria-label="Daily drift hours"
                  className="mt-4 w-full accent-amber-lantern"
                />
                <p className="mt-3 text-xs text-ash">
                  Over the next 5 years, that adds up to{" "}
                  <strong className="font-mono-num text-[#ff9b87]">
                    {fiveYearDriftHours.toLocaleString()} hours
                  </strong>{" "}
                  ({fiveYearDriftDays} full 24-hour days) lost to drift.
                </p>
              </div>

              {/* Primary Friction Selector */}
              <div>
                <span className="mb-2 block text-xs font-medium text-ash">
                  What pulls you off track most often?
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {FRICTION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMainFriction(opt)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        mainFriction === opt
                          ? "border-amber-lantern/60 bg-amber-lantern/12 text-parchment"
                          : "border-white/8 bg-[#120f0d] text-ash hover:border-white/20 hover:text-parchment"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Reality Calibration */}
              <div className="space-y-4 rounded-xl border border-white/8 bg-[#120f0d] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-parchment">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-amber-lantern" />
                    Reality Calibration
                  </span>
                  <span className="text-[11px] text-ash">Fits Day 1 to your real schedule</span>
                </div>

                {/* Daily Focus Budget Pills */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-ash">
                    Realistic daily focus budget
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
                              : "border-white/10 bg-[#171310] text-ash hover:border-white/25 hover:text-parchment"
                          }`}
                        >
                          {mins}m
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Starting Level Pills */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-ash">
                    Starting level across core skills
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {STARTING_LEVEL_OPTIONS.map((opt) => {
                      const active = startingLevel === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setStartingLevel(opt.value)}
                          className={`rounded-lg border py-2 text-xs font-medium transition-colors ${
                            active
                              ? "border-amber-lantern/60 bg-amber-lantern/15 text-parchment"
                              : "border-white/10 bg-[#171310] text-ash hover:border-white/25 hover:text-parchment"
                          }`}
                        >
                          {opt.label}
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
                      Constraint or peak window (optional)
                    </label>
                    <input
                      id="eudaimonia-calibration-constraint"
                      type="text"
                      maxLength={200}
                      value={calibrationConstraint}
                      onChange={(e) => setCalibrationConstraint(e.target.value)}
                      placeholder="e.g., 9–5 job, peak focus 7–9am"
                      className="w-full rounded-lg border border-white/10 bg-[#171310] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="eudaimonia-target-90"
                      className="mb-1 block text-[11px] text-ash"
                    >
                      90-day measurable target (optional)
                    </label>
                    <input
                      id="eudaimonia-target-90"
                      type="text"
                      maxLength={200}
                      value={target90DayOutcome}
                      onChange={(e) => setTarget90DayOutcome(e.target.value)}
                      placeholder="e.g., Ship v1 MVP or run 10km"
                      className="w-full rounded-lg border border-white/10 bg-[#171310] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Progressive Disclosure: Optional Accountability Boundaries */}
              <div className="rounded-xl border border-white/8 bg-[#120f0d]">
                <button
                  type="button"
                  aria-expanded={showBoundaries}
                  onClick={() => setShowBoundaries((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-xs text-ash hover:text-parchment"
                >
                  <span>Accountability trial settings (optional)</span>
                  {showBoundaries ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showBoundaries && (
                  <div className="space-y-3 border-t border-white/8 px-4 py-3.5">
                    <p className="text-[11px] text-ash">
                      If you miss mandatory quests at midnight, Eudaimonia locks major milestone
                      progress until you clear one safe comfort-zone trial.
                    </p>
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
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs capitalize transition-colors ${
                            boundaries[cat]
                              ? "border-amber-lantern/50 bg-amber-lantern/12 text-parchment"
                              : "border-white/10 text-ash"
                          }`}
                        >
                          {boundaries[cat] && <Check className="h-3 w-3 text-amber-lantern" />}
                          {cat}
                        </button>
                      ))}
                    </div>
                    <label htmlFor="eudaimonia-boundaries-exclusions" className="sr-only">
                      Physical or schedule exclusions
                    </label>
                    <input
                      id="eudaimonia-boundaries-exclusions"
                      type="text"
                      maxLength={300}
                      value={boundaries.exclusions}
                      onChange={(e) =>
                        setBoundaries((p) => ({ ...p, exclusions: e.target.value }))
                      }
                      placeholder="Any physical/schedule exclusions (optional)"
                      className="w-full rounded-lg border border-white/10 bg-[#171310] px-3 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/60 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-[#ff9b87]">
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-4 py-3 text-xs font-medium text-ash hover:text-parchment"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleGenerateProjection}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90"
                >
                  <Sparkles className="h-4 w-4" />
                  Reveal My 5-Year Future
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
            Mapping your 5-year trajectory...
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ash">
            Translating your vision into a focused skill path and 3 simple daily actions.
          </p>
        </TavernCard>
      )}

      {/* STEP 4: TWO FUTURES REVEAL */}
      {step === 4 && forged && (
        <div className="space-y-5">
          <div className="text-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern">
              Your 5-Year Projection •{" "}
              {providerUsed === "fallback" ? "Smart Path Engine" : "AI Personalized"}
            </p>
            <h2 className="font-display mt-2 text-3xl font-semibold text-parchment sm:text-4xl">
              Two futures for {displayName}.
            </h2>
          </div>

          {/* Visceral Side-by-Side Comparison */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TavernCard variant="surface" className="p-5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ash">
                Stay on Drift Path
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-[#ff9b87]">
                -{fiveYearDriftHours.toLocaleString()} hrs
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ash">
                Lost over 5 years to {mainFriction.toLowerCase()} — busy days, zero visible
                compounding toward your vision.
              </p>
            </TavernCard>

            <TavernCard variant="amber" className="p-5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                Your Eudaimonia Path
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-parchment">
                +{fiveYearCompoundedHours.toLocaleString()} hrs
              </div>
              <p className="mt-2 text-xs leading-relaxed text-parchment/85">
                Reclaiming just{" "}
                <strong className="text-amber-lantern">{reclaimedDailyHours}h/day</strong> compounds
                into <strong className="text-parchment">{forged.archetypeClass}</strong> across 6
                phased chapters.
              </p>
            </TavernCard>
          </div>

          {/* Immediate Actionable Benefit: Today's 3 Simple Quests */}
          <TavernCard variant="elevated" className="p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-parchment">
                  Start small. Here are your 3 quests for Day 1:
                </h3>
                <p className="mt-0.5 text-xs text-ash">
                  Chapter 1 of 6: {forged.chapters[0]?.title}
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              {forged.dailyTemplates.map((q) => (
                <li
                  key={q.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#120f0d] px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-medium text-parchment">{q.title}</div>
                    <div className="text-xs text-ash">{q.description}</div>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-full bg-amber-lantern/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-lantern">
                    +{q.xpReward} XP
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full rounded-xl border border-white/10 px-4 py-3 text-xs font-medium text-ash hover:text-parchment sm:w-auto"
              >
                Adjust Inputs
              </button>
              <button
                type="button"
                onClick={handleStartDay1}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-lantern px-6 py-3.5 text-sm font-semibold text-[#14100b] transition-opacity hover:opacity-90 sm:w-auto"
              >
                Start Day 1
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
    <div className="relative z-10 h-dvh w-full overflow-y-auto overscroll-y-contain">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-between px-5 py-7 sm:px-8 sm:py-10">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/logo-hearth-laurel.jpg"
              alt="Eudaimonia"
              className="h-8 w-8 rounded-lg border border-white/15"
            />
            <span className="font-display text-sm font-semibold tracking-tight text-parchment">
              Eudaimonia
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {hydrated && state && !isResetFlow ? (
              <Link
                href="/tavern"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-parchment transition-colors hover:bg-white/[0.12]"
              >
                Continue as {state.displayName}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleDemo}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-ash transition-colors hover:bg-white/[0.1] hover:text-parchment"
              >
                <Compass className="h-3.5 w-3.5 text-amber-lantern" />
                Preview 14-day demo
              </button>
            )}
          </div>
        </header>

        {flowContent}

        <footer className="text-center text-[11px] text-ash/70">
          Simple daily discipline • Habit pattern insights • Built for your 5-year self
        </footer>
      </div>
    </div>
  );
}
