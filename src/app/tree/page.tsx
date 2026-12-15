"use client";

import React from "react";
import { CheckCircle2, Crown, Flame, Lock } from "lucide-react";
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
import { SkillIcon } from "@/components/ui/SkillIcon";
import { SkillStatusBadge, XpBar } from "@/components/ui/XpBar";
import { AttributeRadarChart } from "@/components/growth-log/AttributeRadarChart";

export default function SkillTreePage() {
  return (
    <AppShell>
      <SkillTreeContent />
    </AppShell>
  );
}

function SkillTreeContent() {
  const { state } = useGame();
  if (!state) return null;

  const attributes = computeAttributes(
    state.skills,
    state.disciplinedStreak,
    state.totalDisciplinedDays
  );
  const charLevel = getOverallCharacterLevel(state.skills);

  const radarData = ATTRIBUTE_KEYS.map((key) => ({
    attribute: ATTRIBUTE_META[key].label,
    now: attributes[key],
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-gold/85">
          Character Build &amp; Five-Year Roadmap
        </p>
        <h1 className="font-display mt-1 text-2xl text-parchment sm:text-3xl">
          {state.archetypeClass} — Character Sheet &amp; Skill Tree
        </h1>
      </div>

      {/* Character Sheet + Attribute Radar */}
      <div className="grid gap-6 lg:grid-cols-5">
        <TavernCard variant="scroll" rivets scrollTrim className="p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-num text-xs text-amber-lantern">
                Level {charLevel} • {state.archetypeTitle}
              </span>
              <h2 className="font-display text-xl text-parchment">{state.displayName}</h2>
            </div>
            <span className="rounded-full border border-gold/30 bg-[#17120e] px-3 py-1 text-xs text-parchment">
              Active Chapter {state.activeChapterIndex} / {state.chapters.length}
            </span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-parchment/90">{state.archetypeBio}</p>

          <div className="mt-4 rounded-xl border border-gold/25 bg-[#15110d]/90 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-gold/85">
              5-Year North Star Vision
            </div>
            <p className="mt-1 text-xs leading-relaxed italic text-parchment/90">
              &ldquo;{state.vision5Yr}&rdquo;
            </p>
          </div>

          {/* 5 Core Attribute Bars */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {ATTRIBUTE_KEYS.map((key) => {
              const meta = ATTRIBUTE_META[key];
              const score = attributes[key];
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-parchment">{meta.label}</span>
                    <span className="font-mono-num text-amber-lantern">{score}/100</span>
                  </div>
                  <div className="xp-track h-2 w-full overflow-hidden rounded-full">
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
        </TavernCard>

        <TavernCard variant="wood" rivets className="flex flex-col justify-center p-5 lg:col-span-2">
          <div className="mb-1 text-center">
            <h3 className="font-display text-sm uppercase tracking-wider text-gold">
              Core Attribute Radar
            </h3>
            <p className="text-[11px] text-ash">Derived live from skill mastery &amp; discipline</p>
          </div>
          <AttributeRadarChart data={radarData} height={260} />
        </TavernCard>
      </div>

      {/* Specific Learnable Skills */}
      <TavernCard variant="wood" className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-parchment">Learnable Skills &amp; Decay Status</h2>
            <p className="text-xs text-ash">
              Neglecting an unlocked skill past its grace window drains XP daily and can de-level it.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {state.skills.map((skill) => {
            const unlocked = skill.chapterIndex <= state.activeChapterIndex;
            const target = xpToNextLevel(skill.level);
            const status = getSkillStatus(skill, state.currentDayKey);
            return (
              <div
                key={skill.id}
                className={`rounded-xl border p-4 ${
                  unlocked
                    ? "border-gold/25 bg-[#17120e]"
                    : "border-gold/12 bg-[#14100d]/70 opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <SkillIcon icon={skill.icon} framed />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-parchment">{skill.name}</h3>
                        <span className="font-mono-num rounded bg-gold/15 px-1.5 py-0.5 text-[10px] text-gold">
                          {ATTRIBUTE_META[skill.primaryAttribute].short}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ash">{skill.description}</p>
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-lg border border-gold/30 bg-[#211a14] px-2 py-1 text-xs font-semibold text-amber-lantern">
                    Lv.{skill.level}
                  </span>
                </div>

                <div className="mt-3.5 space-y-1.5">
                  <XpBar current={skill.currentXp} target={target} status={status} />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono-num text-ash">
                      {skill.currentXp} / {target} XP • Total {skill.totalXpEarned} XP
                    </span>
                    {unlocked ? (
                      <SkillStatusBadge status={status} />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ash">
                        <Lock className="h-3 w-3" /> Unlocks Ch.{skill.chapterIndex}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>

      {/* Year 1 - 5 Phased Skill Tree Roadmap */}
      <TavernCard variant="scroll" rivets scrollTrim className="p-6">
        <div className="mb-5">
          <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
            Phased 90-Day Chapters • Year 1 to Year 5
          </p>
          <h2 className="font-display mt-1 text-xl text-parchment">
            Your Five-Year Progression Tree
          </h2>
          <p className="mt-1 text-xs text-ash">
            Defeat the active Chapter Boss with verifiable proof to unlock the next chapter on your
            roadmap.
          </p>
        </div>

        <div className="relative space-y-4 before:absolute before:bottom-6 before:left-5 before:top-6 before:w-px before:bg-gradient-to-b before:from-amber-lantern/70 before:via-gold/35 before:to-gold/10">
          {state.chapters.map((chapter) => {
            const isActive = chapter.status === "active";
            const isDone = chapter.status === "completed";
            return (
              <div key={chapter.index} className="relative pl-14">
                {/* Tree Node Marker */}
                <span
                  className={`absolute left-2 top-4 flex h-7 w-7 items-center justify-center rounded-full border ${
                    isDone
                      ? "border-verdant bg-verdant/20 text-verdant"
                      : isActive
                      ? "border-amber-lantern bg-amber-lantern/20 text-amber-lantern"
                      : "border-gold/25 bg-[#16120f] text-ash/60"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : isActive ? (
                    <Flame className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                </span>

                <div
                  className={`rounded-xl border p-4 transition ${
                    isActive
                      ? "border-amber-lantern/50 bg-[#221a13]"
                      : isDone
                      ? "border-verdant/35 bg-verdant/[0.06]"
                      : "border-gold/15 bg-[#16120e]/80 opacity-75"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] uppercase tracking-wider text-gold">
                      Chapter {chapter.index} • {chapter.subtitle}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        isActive
                          ? "bg-amber-lantern/20 text-amber-lantern"
                          : isDone
                          ? "bg-verdant/20 text-verdant"
                          : "bg-white/5 text-ash"
                      }`}
                    >
                      {chapter.status}
                    </span>
                  </div>

                  <h3 className="font-display mt-1 text-base text-parchment">{chapter.title}</h3>
                  <p className="mt-1 text-xs text-ash">{chapter.milestoneSummary}</p>

                  <div className="mt-3 flex items-center gap-2 text-xs text-parchment/85">
                    <Crown className="h-3.5 w-3.5 shrink-0 text-amber-lantern" />
                    <span>
                      <strong className="text-gold">Chapter Boss:</strong> {chapter.bossTitle}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>
    </div>
  );
}
