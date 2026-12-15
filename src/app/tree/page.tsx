"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Lock,
} from "lucide-react";
import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_META,
  computeAttributes,
  getOverallCharacterLevel,
  getSkillStatus,
  xpToNextLevel,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { XpBar } from "@/components/ui/XpBar";
import { AttributeRadarChart } from "@/components/growth-log/AttributeRadarChart";

export default function FiveYearPathPage() {
  return (
    <AppShell>
      <FiveYearPathContent />
    </AppShell>
  );
}

function FiveYearPathContent() {
  const { state } = useGame();
  const [showAttributes, setShowAttributes] = useState(false);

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

  if (!state || !attributes) return null;

  const charLevel = getOverallCharacterLevel(state.skills);

  return (
    <div className="space-y-6">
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

      {/* Core Skills — Clean, Scannable Progress */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-parchment">
            Skills Compounding Toward Your Vision
          </h2>
          <p className="mt-0.5 text-xs text-ash">
            Every daily proof note levels these up. Neglecting a skill causes gradual decay.
          </p>
        </div>

        <div className="space-y-3">
          {state.skills.map((skill) => {
            const unlocked = skill.chapterIndex <= state.activeChapterIndex;
            const target = xpToNextLevel(skill.level);
            const status = getSkillStatus(skill, state.currentDayKey);
            const atRisk = unlocked && (status === "rusty" || status === "decaying");

            return (
              <div
                key={skill.id}
                className={`rounded-xl border border-white/[0.07] bg-[#120f0d] p-4 ${
                  unlocked ? "" : "opacity-55"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-parchment">{skill.name}</span>
                      {atRisk && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] font-medium text-[#ff9b87]">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {status === "decaying" ? "Decaying" : "Rusty"}
                        </span>
                      )}
                      {!unlocked && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ash">
                          <Lock className="h-3 w-3" /> Chapter {skill.chapterIndex}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-ash">{skill.description}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-num text-sm font-semibold text-amber-lantern">
                      Lv.{skill.level}
                    </div>
                    <div className="font-mono-num text-[11px] text-ash">
                      {skill.currentXp}/{target} XP
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <XpBar current={skill.currentXp} target={target} status={status} compact />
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
          {state.chapters.map((ch) => {
            const isActive = ch.status === "active";
            const isDone = ch.status === "completed";
            return (
              <div key={ch.index} className="relative pl-10">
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
                  <p className="mt-1 text-xs text-ash">{ch.milestoneSummary}</p>
                  <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-parchment/80">
                    <Crown className="h-3.5 w-3.5 text-amber-lantern" />
                    <span>Milestone: {ch.bossTitle}</span>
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
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-parchment">{meta.label}</span>
                      <span className="font-mono-num text-amber-lantern">{score}/100</span>
                    </div>
                    <div className="xp-track h-1.5 w-full overflow-hidden rounded-full">
                      <div
                        className="h-full w-full origin-left rounded-full transition-transform duration-300"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, score / 100))})`,
                          backgroundColor: meta.color,
                        }}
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
