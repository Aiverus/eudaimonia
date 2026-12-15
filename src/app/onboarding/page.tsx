"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  Shield,
  Sparkles,
  Swords,
} from "lucide-react";
import type { ComfortBoundaries } from "@/lib/engine";
import { ATTRIBUTE_META } from "@/lib/engine";
import type { ForgedBuild } from "@/lib/ai/schemas";
import { buildCharacterFromForge } from "@/lib/storage/bootstrap";
import { useGame } from "@/components/providers/GameProvider";
import { TavernCard } from "@/components/ui/TavernCard";
import { SkillIcon } from "@/components/ui/SkillIcon";

const VISION_PROMPTS = [
  {
    label: "Systems Builder",
    vision:
      "In 5 years I want to be a top-tier software engineer building my own products, physically strong enough to run a half-marathon, and confident sharing my work publicly.",
    baseline: "20-year-old CS student battling late-night scrolling and inconsistent routines.",
    oath: "Ship real code before entertainment every single day.",
  },
  {
    label: "Iron Scholar",
    vision:
      "In 5 years I want to enter medical or graduate school with deep mastery, rock-solid study habits without cramming, calm mental stamina, and genuine mentorship relationships.",
    baseline: "Undergrad student who crams before exams and skips workouts when stressed.",
    oath: "Show up for active recall daily so I never fear exam week again.",
  },
  {
    label: "Guild Founder",
    vision:
      "In 5 years I want to lead my own profitable indie business or studio, speak fearlessly in any room, maintain elite fitness, and have full financial independence.",
    baseline: "22-year-old ambitious builder stuck planning instead of reaching out and shipping.",
    oath: "Choose action and outreach over comfortable overthinking.",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { saveCharacter } = useGame();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState("");
  const [vision5Yr, setVision5Yr] = useState("");
  const [currentBaseline, setCurrentBaseline] = useState("");
  const [day1Oath, setDay1Oath] = useState("");
  const [boundaries, setBoundaries] = useState<ComfortBoundaries>({
    physical: true,
    social: true,
    focus: true,
    intensity: "demanding",
    exclusions: "",
  });

  const [forged, setForged] = useState<ForgedBuild | null>(null);
  const [providerUsed, setProviderUsed] = useState<string>("fallback");
  const [error, setError] = useState<string | null>(null);

  function applyInspiration(preset: (typeof VISION_PROMPTS)[number]) {
    setVision5Yr(preset.vision);
    setCurrentBaseline(preset.baseline);
    setDay1Oath(preset.oath);
  }

  function goToStep2() {
    setError(null);
    if (!displayName.trim()) {
      setError("Enter a character or display name.");
      return;
    }
    if (vision5Yr.trim().length < 15) {
      setError("Describe your 5-year vision in at least a sentence or two.");
      return;
    }
    if (currentBaseline.trim().length < 5) {
      setError("Briefly share where you're starting from today.");
      return;
    }
    if (day1Oath.trim().length < 5) {
      setError("Write a short Day 1 Oath to seal into your Growth Log.");
      return;
    }
    setStep(2);
  }

  async function handleForgeBuild() {
    setError(null);
    setStep(3);
    try {
      const res = await fetch("/api/ai/forge-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          vision5Yr: vision5Yr.trim(),
          currentBaseline: currentBaseline.trim(),
          day1Oath: day1Oath.trim(),
          comfortBoundaries: boundaries,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.build) {
        throw new Error(data.error || "Failed to forge build.");
      }
      setForged(data.build);
      setProviderUsed(data.provider || "fallback");
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not forge build.");
      setStep(2);
    }
  }

  function handleLockAndEnter() {
    if (!forged) return;
    const character = buildCharacterFromForge({
      displayName: displayName.trim(),
      vision5Yr: vision5Yr.trim(),
      currentBaseline: currentBaseline.trim(),
      day1Oath: day1Oath.trim(),
      comfortBoundaries: boundaries,
      forged,
      mode: "guest",
    });
    saveCharacter(character);
    router.push("/tavern");
  }

  return (
    <div className="relative z-10 mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-ash hover:text-parchment"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Gate
        </Link>

        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((num) => (
            <span
              key={num}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                step === num
                  ? "w-7 bg-amber-lantern"
                  : step > num
                  ? "w-4 bg-gold/60"
                  : "w-4 bg-gold/15"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step 1: 5-Year Vision & Oath */}
      {step === 1 && (
        <TavernCard variant="scroll" rivets scrollTrim className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <img
              src="/brand/logo-hearth-laurel.jpg"
              alt="Eudaimonia"
              className="h-11 w-11 rounded-xl border border-gold/40"
            />
            <div>
              <p className="font-mono-num text-[11px] uppercase tracking-widest text-gold">
                Step 1 of 3 • The Five-Year Horizon
              </p>
              <h1 className="font-display text-2xl text-parchment">
                Who Are You Becoming in 5 Years?
              </h1>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-ash">Need inspiration?</span>
            {VISION_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyInspiration(preset)}
                className="rounded-full border border-gold/25 bg-[#18130f] px-3 py-1 text-xs text-parchment/85 transition hover:border-amber-lantern/60 hover:text-amber-lantern"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="scroll-divider my-5" />

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                Your Name / Callsign
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Duy, Aria, Marcus"
                className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                Your 5-Year Vision (Career, Craft, Health & Character)
              </label>
              <textarea
                rows={4}
                value={vision5Yr}
                onChange={(e) => setVision5Yr(e.target.value)}
                placeholder="Describe who you want to be 5 years from today — your skills, physical state, discipline, and achievements..."
                className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm leading-relaxed text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                Where Are You Starting Today? (Honest Baseline)
              </label>
              <input
                type="text"
                value={currentBaseline}
                onChange={(e) => setCurrentBaseline(e.target.value)}
                placeholder="e.g., 21-year-old university student, inconsistent focus, rarely finishing side projects"
                className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                Your Day 1 Oath (Frozen in Your Growth Log for Then vs. Now)
              </label>
              <input
                type="text"
                value={day1Oath}
                onChange={(e) => setDay1Oath(e.target.value)}
                placeholder="e.g., No zero days. Keep the midnight oath even when motivation dies."
                className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-crimson/45 bg-crimson/15 px-3.5 py-2 text-xs text-[#ff9b87]">
              {error}
            </p>
          )}

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={goToStep2}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-2.5 text-sm font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              Calibrate Hardcore Trials
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </TavernCard>
      )}

      {/* Step 2: Comfort-Zone Calibration */}
      {step === 2 && (
        <TavernCard variant="scroll" rivets scrollTrim className="p-6 sm:p-8">
          <p className="font-mono-num text-[11px] uppercase tracking-widest text-gold">
            Step 2 of 3 • Safe Comfort-Zone Calibration
          </p>
          <h1 className="font-display mt-1 text-2xl text-parchment">
            Set Your Punishment Trial Boundaries
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-ash">
            In Eudaimonia, missing mandatory daily quests before midnight locks Main &amp; Boss
            Quest XP until you complete a Punishment Trial with proof. Choose which safe-but-hard
            comfort zones the system may assign.
          </p>

          <div className="scroll-divider my-5" />

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  key: "focus",
                  title: "Deep Focus",
                  desc: "Phone-in-another-room unbroken study/build blocks.",
                },
                {
                  key: "physical",
                  title: "Physical Grit",
                  desc: "Outdoor runs, bodyweight circuits, no-headphone training.",
                },
                {
                  key: "social",
                  title: "Social Courage",
                  desc: "Reach out to mentors, peers, or share work publicly.",
                },
              ] as const
            ).map((cat) => {
              const enabled = boundaries[cat.key];
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() =>
                    setBoundaries((prev) => ({ ...prev, [cat.key]: !prev[cat.key] }))
                  }
                  className={`rounded-xl border p-4 text-left transition ${
                    enabled
                      ? "border-amber-lantern/55 bg-amber-lantern/10"
                      : "border-gold/20 bg-[#171310] opacity-70 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm text-parchment">{cat.title}</span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                        enabled
                          ? "border-amber-lantern bg-amber-lantern text-[#16110b]"
                          : "border-gold/30"
                      }`}
                    >
                      {enabled && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-ash">{cat.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gold/90">
              Trial Intensity
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: "moderate", label: "Moderate", sub: "45m focus / 20m grit" },
                  { id: "demanding", label: "Demanding", sub: "60m focus / 25m grit" },
                  { id: "spartan", label: "Spartan", sub: "90m focus / 35m grit" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBoundaries((p) => ({ ...p, intensity: opt.id }))}
                  className={`rounded-lg border px-3 py-2.5 text-left transition ${
                    boundaries.intensity === opt.id
                      ? "border-amber-lantern bg-amber-lantern/12 text-parchment"
                      : "border-gold/20 bg-[#15110e] text-ash hover:border-gold/40"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
              Personal Exclusions / Safety Notes (Optional)
            </label>
            <input
              type="text"
              value={boundaries.exclusions}
              onChange={(e) =>
                setBoundaries((p) => ({ ...p, exclusions: e.target.value }))
              }
              placeholder="e.g., knee injury (no high-impact running), no outdoor exercise after 10pm"
              className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
            />
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-crimson/45 bg-crimson/15 px-3.5 py-2 text-xs text-[#ff9b87]">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gold/25 px-4 py-2 text-xs text-ash hover:text-parchment"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <button
              type="button"
              onClick={handleForgeBuild}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-2.5 text-sm font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Forge My Character Build
            </button>
          </div>
        </TavernCard>
      )}

      {/* Step 3: Forging Animation */}
      {step === 3 && (
        <TavernCard variant="ember" rivets className="px-6 py-16 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl border border-amber-lantern/50 bg-[#1a130e] shadow-[0_0_40px_rgba(245,166,35,0.28)]">
            <Flame className="h-8 w-8 text-amber-lantern" />
          </div>
          <h2 className="font-display text-2xl text-parchment">
            Forging Your 5-Year Build...
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-ash">
            Assigning your RPG Class, mapping learnable Skills to Core Attributes, and carving
            Chapter I of your 5-year Skill Tree.
          </p>
        </TavernCard>
      )}

      {/* Step 4: Reveal Build & Seal Day 1 */}
      {step === 4 && forged && (
        <div className="space-y-5">
          <TavernCard variant="ember" rivets scrollTrim className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
                  Build Forged • {providerUsed === "fallback" ? "Guild Archetype Engine" : `AI Forged (${providerUsed})`}
                </p>
                <h1 className="font-display mt-1 text-3xl text-parchment">
                  {forged.archetypeClass}
                </h1>
                <p className="text-xs font-medium text-gold">
                  {displayName} • {forged.archetypeTitle}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-[#1b1510] px-3 py-1 text-xs text-parchment">
                <Shield className="h-3.5 w-3.5 text-amber-lantern" />1 Starter Inn Rest Token
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-parchment/90">
              {forged.archetypeBio}
            </p>

            <div className="scroll-divider my-5" />

            {/* Forged Skills */}
            <h2 className="font-display text-sm uppercase tracking-wider text-gold">
              Your Core Skill Set
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {forged.skills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex items-start gap-3 rounded-xl border border-gold/20 bg-[#18130f]/90 p-3.5"
                >
                  <SkillIcon icon={skill.icon} framed />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-parchment">
                        {skill.name}
                      </span>
                      <span className="font-mono-num rounded bg-gold/15 px-1.5 py-0.5 text-[10px] uppercase text-gold">
                        {ATTRIBUTE_META[skill.primaryAttribute].short}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ash">{skill.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Chapter 1 Preview & Daily Quests */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-gold/25 bg-[#17120e] p-4">
                <p className="font-mono-num text-[11px] uppercase tracking-wider text-amber-lantern">
                  Active Arc • {forged.chapters[0]?.subtitle}
                </p>
                <h3 className="font-display mt-1 text-base text-parchment">
                  {forged.chapters[0]?.title}
                </h3>
                <p className="mt-1 text-xs text-ash">{forged.chapters[0]?.milestoneSummary}</p>
                <div className="mt-3 rounded-lg border border-crimson/35 bg-crimson/10 p-2.5 text-xs">
                  <span className="font-semibold text-[#ff9b87]">Chapter Boss: </span>
                  <span className="text-parchment/90">{forged.chapters[0]?.bossTitle}</span>
                </div>
              </div>

              <div className="rounded-xl border border-gold/25 bg-[#17120e] p-4">
                <p className="font-mono-num text-[11px] uppercase tracking-wider text-gold">
                  Day 1 Mandatory Quests
                </p>
                <ul className="mt-2 space-y-2">
                  {forged.dailyTemplates.map((q) => (
                    <li
                      key={q.id}
                      className="flex items-center justify-between gap-2 text-xs text-parchment/90"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Swords className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                        {q.title}
                      </span>
                      <span className="font-mono-num shrink-0 text-[11px] text-amber-lantern">
                        +{q.xpReward} XP
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full rounded-lg border border-gold/25 px-4 py-2.5 text-xs text-ash hover:text-parchment sm:w-auto"
              >
                Adjust Boundaries &amp; Re-Forge
              </button>
              <button
                type="button"
                onClick={handleLockAndEnter}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-6 py-3 text-sm font-semibold text-[#17110b] shadow-lg transition hover:brightness-110 sm:w-auto"
              >
                <Flame className="h-4 w-4" />
                Seal Day 1 Baseline &amp; Enter Tavern
              </button>
            </div>
          </TavernCard>
        </div>
      )}
    </div>
  );
}
