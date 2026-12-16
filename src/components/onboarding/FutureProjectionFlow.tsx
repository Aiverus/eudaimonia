"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Sparkles,
} from "lucide-react";
import type { ComfortBoundaries } from "@/lib/engine";
import type { ForgedBuild } from "@/lib/ai/schemas";
import { buildCharacterFromForge } from "@/lib/storage/bootstrap";
import { useGame } from "@/components/providers/GameProvider";
import { TavernCard } from "@/components/ui/TavernCard";

const STUDENT_PRESETS = [
  {
    label: "Software Builder",
    vision:
      "Become a sharp software engineer shipping my own tools, physically fit enough to run a half-marathon, and confident sharing my work.",
    friction: "Late-night scrolling",
  },
  {
    label: "Med / Grad Scholar",
    vision:
      "Enter med or graduate school with deep mastery, calm zero-cramming study habits, strong energy, and real mentors.",
    friction: "Exam crunch & cramming",
  },
  {
    label: "Indie Founder",
    vision:
      "Build my own profitable creative business, speak clearly in any room, stay physically strong, and own my time.",
    friction: "Overthinking instead of shipping",
  },
];

const FRICTION_OPTIONS = [
  "Late-night scrolling",
  "Inconsistent routine",
  "Overthinking instead of shipping",
  "Exam crunch & cramming",
];

export function FutureProjectionFlow({ isResetFlow = false }: { isResetFlow?: boolean }) {
  const router = useRouter();
  const { state, hydrated, saveCharacter, loadSampleVeteran } = useGame();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState("");
  const [vision5Yr, setVision5Yr] = useState("");
  const [driftHoursPerDay, setDriftHoursPerDay] = useState(2.5);
  const [mainFriction, setMainFriction] = useState(FRICTION_OPTIONS[0]);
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

  const fiveYearDriftHours = Math.round(driftHoursPerDay * 365 * 5);
  const fiveYearDriftDays = Math.round(fiveYearDriftHours / 24);
  const reclaimedDailyHours = Math.max(1, Number((driftHoursPerDay * 0.6).toFixed(1)));
  const fiveYearCompoundedHours = Math.round(reclaimedDailyHours * 365 * 5);

  function handleDemo() {
    loadSampleVeteran();
    router.push("/tavern");
  }

  function handleStep1Next() {
    setError(null);
    if (!displayName.trim()) {
      setError("Enter your first name or callsign.");
      return;
    }
    if (vision5Yr.trim().length < 15) {
      setError("Write at least one sentence describing who you want to be in 5 years.");
      return;
    }
    setStep(2);
  }

  async function handleGenerateProjection() {
    setError(null);
    setStep(3);
    const baseline = `Losing ~${driftHoursPerDay} hrs/day to ${mainFriction.toLowerCase()}.`;
    const oath = `Reclaim ${reclaimedDailyHours} focused hours a day toward my 5-year vision.`;

    try {
      const res = await fetch("/api/ai/forge-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          vision5Yr: vision5Yr.trim(),
          currentBaseline: baseline,
          day1Oath: oath,
          comfortBoundaries: boundaries,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.build) {
        throw new Error(data.error || "Could not build your 5-year path.");
      }
      setForged(data.build);
      setProviderUsed(data.provider || "fallback");
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate your plan.");
      setStep(2);
    }
  }

  function handleStartDay1() {
    if (!forged) return;
    const baseline = `Losing ~${driftHoursPerDay} hrs/day to ${mainFriction.toLowerCase()}.`;
    const oath = `Reclaim ${reclaimedDailyHours} focused hours a day toward my 5-year vision.`;
    const character = buildCharacterFromForge({
      displayName: displayName.trim(),
      vision5Yr: vision5Yr.trim(),
      currentBaseline: baseline,
      day1Oath: oath,
      comfortBoundaries: boundaries,
      forged,
      mode: "guest",
    });
    saveCharacter(character);
    router.push("/tavern");
  }

  return (
    <div className="relative z-10 h-dvh w-full overflow-y-auto overscroll-y-contain">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-between px-5 py-7 sm:px-8 sm:py-10">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/logo-hearth-laurel.jpg"
              alt="Eudaimonia"
              className="h-8 w-8 rounded-lg border border-white/15"
            />
            <span className="font-display text-sm font-semibold tracking-tight text-parchment">
              Eudaimonia
            </span>
          </div>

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

        {/* Center Focused Flow */}
        <main className="my-10">
          {/* Progress Dots */}
          <div className="mb-6 flex items-center justify-center gap-2">
            {[1, 2, 4].map((idx, i) => {
              const currentNum = step === 3 ? 4 : step;
              const active = currentNum === idx;
              const passed = currentNum > idx;
              return (
                <span
                  key={i}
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

          {/* STEP 1: 5-YEAR VISION */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern/90">
                  Top-Down Personal Growth
                </p>
                <h1 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
                  Who do you want to be in 5 years?
                </h1>
                <p className="mx-auto mt-3 max-w-md text-sm text-ash">
                  Most apps give you endless checkboxes. Eudaimonia starts from your 5-year future
                  and builds your daily system backward.
                </p>
              </div>

              <TavernCard variant="elevated" className="p-6 sm:p-7">
                <div className="space-y-5">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ash">
                      Your first name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Duy"
                      className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-4 py-3 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-ash">
                        Your 5-year vision (1–2 sentences)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {STUDENT_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              setVision5Yr(p.vision);
                              setMainFriction(p.friction);
                            }}
                            className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-ash transition-colors hover:border-amber-lantern/50 hover:text-parchment"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={3}
                      value={vision5Yr}
                      onChange={(e) => setVision5Yr(e.target.value)}
                      placeholder="In 5 years, I want to be..."
                      className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-4 py-3 text-sm leading-relaxed text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                    />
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
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </TavernCard>
            </div>
          )}

          {/* STEP 2: OPAL-STYLE DRIFT CHECK */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern/90">
                  Reality Check
                </p>
                <h1 className="font-display mt-3 text-3xl font-semibold leading-tight text-parchment sm:text-4xl">
                  How much of your day slips into drift?
                </h1>
                <p className="mx-auto mt-2.5 max-w-md text-sm text-ash">
                  Scrolling, procrastinating, or unfocused hours. Be honest — this powers your
                  5-year projection.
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
                    <label className="mb-2 block text-xs font-medium text-ash">
                      What pulls you off track most often?
                    </label>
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

                  {/* Progressive Disclosure: Optional Accountability Boundaries */}
                  <div className="rounded-xl border border-white/8 bg-[#120f0d]">
                    <button
                      type="button"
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
                        <input
                          type="text"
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
                      onClick={() => setStep(1)}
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

          {/* STEP 3: GENERATING */}
          {step === 3 && (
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

          {/* STEP 4: OPAL-STYLE FUTURE COMPARISON REVEAL */}
          {step === 4 && forged && (
            <div className="space-y-5">
              <div className="text-center">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-lantern">
                  Your 5-Year Projection •{" "}
                  {providerUsed === "fallback" ? "Smart Path Engine" : "AI Personalized"}
                </p>
                <h1 className="font-display mt-2 text-3xl font-semibold text-parchment sm:text-4xl">
                  Two futures for {displayName}.
                </h1>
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
                    Reclaiming just <strong className="text-amber-lantern">{reclaimedDailyHours}h/day</strong>{" "}
                    compounds into <strong className="text-parchment">{forged.archetypeClass}</strong>{" "}
                    across 6 phased chapters.
                  </p>
                </TavernCard>
              </div>

              {/* Immediate Actionable Benefit: Today's 3 Simple Quests */}
              <TavernCard variant="elevated" className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-parchment">
                      Start small. Here are your 3 quests for Day 1:
                    </h2>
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
                    onClick={() => setStep(2)}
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
        </main>

        <footer className="text-center text-[11px] text-ash/70">
          Simple daily discipline • Habit pattern insights • Built for your 5-year self
        </footer>
      </div>
    </div>
  );
}
