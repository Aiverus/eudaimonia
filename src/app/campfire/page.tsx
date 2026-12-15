"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Moon,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getSkillStatus, type JudgmentSummary } from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";

export default function CampfirePage() {
  return (
    <AppShell>
      <CampfireContent />
    </AppShell>
  );
}

function CampfireContent() {
  const { state, settleEveningCampfire } = useGame();

  const [winNote, setWinNote] = useState("");
  const [obstacleNote, setObstacleNote] = useState("");
  const [disciplineRating, setDisciplineRating] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [verdictNote, setVerdictNote] = useState<string | null>(null);
  const [summary, setSummary] = useState<JudgmentSummary | null>(null);

  if (!state) return null;

  const isInnRestToday = state.innRestScheduledForDayKey === state.currentDayKey;
  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === state.currentDayKey
  );
  const completedMandatory = todaysDailies.filter((q) => q.status === "completed");
  const missedMandatory = todaysDailies.filter((q) => q.status !== "completed");
  const xpEarnedToday = state.quests
    .filter((q) => q.status === "completed" && q.dueDate === state.currentDayKey)
    .reduce((sum, q) => sum + q.xpReward, 0);

  const atRiskSkills = state.skills.filter(
    (s) =>
      s.chapterIndex <= state.activeChapterIndex &&
      (getSkillStatus(s, state.currentDayKey) === "rusty" ||
        getSkillStatus(s, state.currentDayKey) === "decaying")
  );

  async function handleSettleMidnight(e: React.FormEvent) {
    e.preventDefault();
    if (!state) return;
    setSubmitting(true);

    const projectedStatus = isInnRestToday
      ? "inn_rest"
      : missedMandatory.length === 0 && todaysDailies.length > 0
      ? "disciplined"
      : completedMandatory.length > 0
      ? "partial"
      : "missed";

    let aiVerdict: string | undefined;
    let aiPunishment:
      | { title: string; description: string; skillId?: string }
      | undefined;

    try {
      const verdictRes = await fetch("/api/ai/campfire-verdict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archetypeClass: state.archetypeClass,
          dayStatus: projectedStatus,
          winNote: winNote.trim() || "Logged evening campfire.",
          obstacleNote: obstacleNote.trim() || "None noted.",
          disciplineRating,
          completedCount: completedMandatory.length,
          missedCount: isInnRestToday ? 0 : missedMandatory.length,
          streak:
            projectedStatus === "disciplined"
              ? state.disciplinedStreak + 1
              : projectedStatus === "inn_rest"
              ? state.disciplinedStreak
              : 0,
        }),
      });
      if (verdictRes.ok) {
        const data = await verdictRes.json();
        aiVerdict = data.verdictNote;
      }

      if (!isInnRestToday && missedMandatory.length > 0 && !state.punishmentLocked) {
        const primaryMissed = missedMandatory[0];
        const missedSkill =
          state.skills.find((s) => s.id === primaryMissed.skillId) ?? state.skills[0];
        const punRes = await fetch("/api/ai/generate-punishment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            missedQuestTitles: missedMandatory.map((q) => q.title),
            missedSkillName: missedSkill?.name ?? "Core Craft",
            missedSkillId: missedSkill?.id ?? primaryMissed.skillId,
            vision5Yr: state.vision5Yr,
            comfortBoundaries: state.comfortBoundaries,
          }),
        });
        if (punRes.ok) {
          const pData = await punRes.json();
          if (pData.punishment?.title) {
            aiPunishment = {
              title: pData.punishment.title,
              description: pData.punishment.description,
              skillId: missedSkill?.id,
            };
          }
        }
      }
    } catch {
      // Pure engine fallback handles smoothly
    }

    const result = settleEveningCampfire(
      {
        winNote: winNote.trim() || (isInnRestToday ? "Rested at the Inn." : "Closed today's ledger."),
        obstacleNote: obstacleNote.trim() || "None noted.",
        disciplineRating,
        verdictNote: aiVerdict,
      },
      aiPunishment
    );

    setVerdictNote(aiVerdict ?? null);
    setSummary(result);
    setWinNote("");
    setObstacleNote("");
    setSubmitting(false);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Atmospheric Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] uppercase tracking-[0.2em] text-amber-lantern">
            5-Minute Evening Ritual • Day {state.currentDayKey}
          </p>
          <h1 className="font-display mt-1 text-2xl text-parchment sm:text-3xl">
            The Evening Campfire
          </h1>
          <p className="mt-1 text-xs text-ash">
            Reflect honestly, close today&apos;s ledger, and receive your Midnight Judgment.
          </p>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-lantern/40 bg-amber-lantern/10 shadow-[0_0_25px_rgba(245,166,35,0.2)]">
          <Flame className="h-6 w-6 text-amber-lantern" />
        </span>
      </div>

      {/* Verdict Summary View (after settling midnight) */}
      {summary ? (
        <TavernCard
          variant={summary.punishmentTriggered ? "crimson" : "ember"}
          rivets
          scrollTrim
          className="p-6 sm:p-8"
        >
          <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
            Midnight Judgment Sealed • {summary.judgedDayKey} → {summary.nextDayKey}
          </p>
          <h2 className="font-display mt-1 text-2xl text-parchment">
            {summary.innRestProtected
              ? "Inn Sanctuary Honored"
              : summary.dayStatus === "disciplined"
              ? "Oath Honored — Disciplined Day!"
              : "Oath Broken — Punishment Lock Issued"}
          </h2>

          {verdictNote && (
            <blockquote className="mt-4 rounded-xl border border-gold/25 bg-[#15110d]/90 p-4 text-sm italic leading-relaxed text-parchment/95">
              &ldquo;{verdictNote}&rdquo;
            </blockquote>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-gold/20 bg-[#17120e] p-3">
              <div className="text-[11px] text-ash">Quests Sealed</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-parchment">
                {summary.completedCount}/{summary.completedCount + summary.missedCount}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-[#17120e] p-3">
              <div className="text-[11px] text-ash">XP Earned</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-verdant">
                +{summary.xpEarnedToday}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-[#17120e] p-3">
              <div className="text-[11px] text-ash">XP Decayed</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-[#ff937d]">
                -{summary.xpDecayed}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-[#17120e] p-3">
              <div className="text-[11px] text-ash">Streak</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-amber-lantern">
                {summary.newStreak}d
              </div>
            </div>
          </div>

          {summary.deLeveledSkills.length > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-crimson/50 bg-crimson/15 p-3 text-xs text-[#ff9b87]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                De-leveled due to neglect: <strong>{summary.deLeveledSkills.join(", ")}</strong>
              </span>
            </div>
          )}

          {summary.punishmentTriggered && summary.punishmentQuestTitle && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-crimson/55 bg-crimson/20 p-3.5 text-xs text-[#ffd0c4]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff937d]" />
              <div>
                <div className="font-semibold text-white">
                  Punishment Lock Activated: {summary.punishmentQuestTitle}
                </div>
                <p className="mt-0.5 opacity-90">
                  Main &amp; Boss Quest XP is locked until you complete this trial with proof in the
                  Tavern.
                </p>
              </div>
            </div>
          )}

          {summary.innRestEarned && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 p-3 text-xs text-amber-lantern">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>10 disciplined days achieved! You earned +1 Inn Rest Token.</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Link
              href="/log"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/35 bg-[#191410] px-4 py-2.5 text-xs font-semibold text-parchment hover:border-amber-lantern"
            >
              <TrendingUp className="h-4 w-4 text-gold" />
              View Growth Log
            </Link>
            <Link
              href="/tavern"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-2.5 text-xs font-semibold text-[#17110b] shadow-md transition hover:brightness-110"
            >
              Begin Day {summary.nextDayKey} in Tavern
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </TavernCard>
      ) : (
        /* Step 1 + 2: Ledger Review & Structured Campfire Reflection */
        <form onSubmit={handleSettleMidnight} className="space-y-5">
          {/* Step 1: Today's Tally */}
          <TavernCard variant="wood" className="p-5">
            <p className="font-mono-num text-[11px] uppercase tracking-widest text-gold">
              Step 1 • Tonight&apos;s Ledger Preview
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-gold/20 bg-[#15110e] p-3">
                <div className="text-[11px] text-ash">Mandatory Done</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-verdant">
                  {completedMandatory.length}/{todaysDailies.length}
                </div>
              </div>
              <div className="rounded-lg border border-gold/20 bg-[#15110e] p-3">
                <div className="text-[11px] text-ash">XP Claimed</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-amber-lantern">
                  +{xpEarnedToday}
                </div>
              </div>
              <div className="rounded-lg border border-gold/20 bg-[#15110e] p-3">
                <div className="text-[11px] text-ash">Decay Risk</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-[#ff937d]">
                  {atRiskSkills.length} {atRiskSkills.length === 1 ? "skill" : "skills"}
                </div>
              </div>
            </div>

            {isInnRestToday ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-lantern/35 bg-amber-lantern/10 p-3 text-xs text-amber-lantern">
                <Moon className="h-4 w-4 shrink-0" />
                <span>Inn Rest Token protects tonight — zero decay and zero Punishment Lock.</span>
              </div>
            ) : missedMandatory.length > 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-crimson/45 bg-crimson/15 p-3 text-xs text-[#ffb09e]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff937d]" />
                <div>
                  <strong>Warning:</strong> {missedMandatory.length} mandatory daily quest
                  {missedMandatory.length === 1 ? " is" : "s are"} still uncompleted (
                  {missedMandatory.map((q) => q.title).join(", ")}). Settling Midnight Judgment now
                  will break your streak and trigger a <strong>Punishment Quest Lock</strong>.
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-verdant/40 bg-verdant/10 p-3 text-xs text-[#9ddba7]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All mandatory daily oaths completed! Settling tonight extends your streak.</span>
              </div>
            )}
          </TavernCard>

          {/* Step 2: Fireside Reflection Prompts */}
          <TavernCard variant="scroll" rivets scrollTrim className="p-6">
            <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
              Step 2 • Fireside Reflection (Archived to Growth Log)
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                  1. Win of the Day — What are you genuinely proud of?
                </label>
                <textarea
                  rows={2}
                  required
                  value={winNote}
                  onChange={(e) => setWinNote(e.target.value)}
                  placeholder="e.g., Kept my phone in another room for a full 60m coding block even though I felt tired."
                  className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                  2. Biggest Obstacle or Excuse — Where did friction hit?
                </label>
                <textarea
                  rows={2}
                  required
                  value={obstacleNote}
                  onChange={(e) => setObstacleNote(e.target.value)}
                  placeholder="e.g., Wasted 40 minutes scrolling after lunch; need a stricter afternoon trigger."
                  className="w-full rounded-lg border border-gold/25 bg-[#14100d] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                  3. Honest Discipline Rating ({disciplineRating}/5 Embers)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setDisciplineRating(rating)}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                        rating <= disciplineRating
                          ? "border-amber-lantern/60 bg-amber-lantern/18 text-amber-lantern shadow-[0_0_12px_rgba(245,166,35,0.2)]"
                          : "border-gold/20 bg-[#15110e] text-ash/50 hover:border-gold/40"
                      }`}
                      aria-label={`Rate discipline ${rating} out of 5`}
                    >
                      <Flame className="h-5 w-5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="scroll-divider my-5" />

            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-[11px] text-ash">
                Settling locks Day {state.currentDayKey} permanently and advances your Tavern to the
                next day.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-3 text-xs font-semibold text-[#17110b] shadow-md transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
              >
                <Flame className="h-4 w-4" />
                {submitting ? "Weighing Midnight Verdict..." : "Seal Reflection & Settle Midnight"}
              </button>
            </div>
          </TavernCard>
        </form>
      )}
    </div>
  );
}
