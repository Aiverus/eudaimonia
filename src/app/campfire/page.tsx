"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Moon,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  getLocalDateKey,
  getSkillStatus,
  type CharacterState,
  type JudgmentSummary,
} from "@/lib/engine";
import type { RecentHistoryDay } from "@/lib/ai/schemas";
import { useGame } from "@/components/providers/GameProvider";
import { useLanguage } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { UpgradeInsightCard } from "@/components/calibration/UpgradeInsightCard";

function buildRecentHistoryPayload(
  state: CharacterState,
  todayKey: string = getLocalDateKey()
): RecentHistoryDay[] {
  const priorLogs = [...state.dailyLogs]
    .filter((log) => /^\d{4}-\d{2}-\d{2}$/.test(log.dayKey) && log.dayKey < todayKey)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
    .slice(-6);

  if (priorLogs.length === 0) return [];

  const completedHoursByDay = new Map<string, number[]>();
  for (const quest of state.quests) {
    if (quest.status !== "completed" || !quest.completedAt) continue;
    const completedDate = new Date(quest.completedAt);
    if (Number.isNaN(completedDate.getTime())) continue;
    const localDayKey = getLocalDateKey(completedDate);
    const hours = completedHoursByDay.get(localDayKey) ?? [];
    if (hours.length < 20) {
      hours.push(completedDate.getHours());
      completedHoursByDay.set(localDayKey, hours);
    }
  }

  return priorLogs.map((log) => {
    const completedHoursLocal = completedHoursByDay.get(log.dayKey);
    const skippedQuestTitles = state.quests
      .filter((q) => q.dueDate === log.dayKey && q.status !== "completed")
      .map((q) => q.title.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, 10);

    const trimmedWin = log.winNote?.trim().slice(0, 400);
    const trimmedObstacle = log.obstacleNote?.trim().slice(0, 400);

    return {
      dayKey: log.dayKey,
      status: log.status,
      completedCount: Math.max(0, Math.min(20, Math.round(log.completedCount))),
      missedCount: Math.max(0, Math.min(20, Math.round(log.missedCount))),
      disciplineRating: Math.max(1, Math.min(5, Math.round(log.disciplineRating))),
      ...(trimmedWin ? { winNote: trimmedWin } : {}),
      ...(trimmedObstacle ? { obstacleNote: trimmedObstacle } : {}),
      ...(completedHoursLocal && completedHoursLocal.length > 0
        ? { completedHoursLocal }
        : {}),
      ...(skippedQuestTitles.length > 0 ? { skippedQuestTitles } : {}),
    };
  });
}

const MidnightCountdown = React.memo(function MidnightCountdown() {
  const [label, setLabel] = useState("--:--:--");
  useEffect(() => {
    function tick() {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setLabel(`${h}:${m}:${s}`);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="eu-timer-readout eu-timer-readout--hms text-right text-sm font-semibold text-parchment">
      {label}
    </span>
  );
});

export default function CampfirePage() {
  return (
    <AppShell>
      <CampfireContent />
    </AppShell>
  );
}

function CampfireContent() {
  const { state, settleEveningCampfire } = useGame();
  const { lang, dict, interpolate } = useLanguage();

  const [winNote, setWinNote] = useState("");
  const [obstacleNote, setObstacleNote] = useState("");
  const [disciplineRating, setDisciplineRating] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verdictNote, setVerdictNote] = useState<string | null>(null);
  const [summary, setSummary] = useState<JudgmentSummary | null>(null);

  if (!state) return null;

  const todayKey = getLocalDateKey();
  const isDayClosed = state.closedDayKey === todayKey;
  const todaysLog = state.dailyLogs.find((l) => l.dayKey === todayKey);

  const isInnRestToday = state.innRestScheduledForDayKey === todayKey;
  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === todayKey
  );
  const completedMandatory = todaysDailies.filter((q) => q.status === "completed");
  const missedMandatory = todaysDailies.filter((q) => q.status !== "completed");
  const xpEarnedToday = state.events
    .filter((e) => e.type === "xp_gain" && e.dayKey === todayKey)
    .reduce((sum, e) => sum + Math.max(0, e.xpDelta ?? 0), 0);

  const atRiskSkills = state.skills.filter(
    (s) =>
      s.chapterIndex <= state.activeChapterIndex &&
      (getSkillStatus(s, todayKey) === "rusty" ||
        getSkillStatus(s, todayKey) === "decaying")
  );

  async function handleSettleMidnight(e: React.FormEvent) {
    e.preventDefault();
    if (!state || isDayClosed) return;
    setError(null);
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

    const recentHistory = buildRecentHistoryPayload(state, todayKey);

    const verdictPromise = fetch("/api/ai/campfire-verdict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        archetypeClass: state.archetypeClass,
        dayStatus: projectedStatus,
        winNote:
          winNote.trim() ||
          (lang === "vi" ? "Đã ghi nhận nhìn lại cuối ngày." : "Logged evening reflection."),
        obstacleNote:
          obstacleNote.trim() || (lang === "vi" ? "Không ghi nhận." : "None noted."),
        disciplineRating,
        completedCount: completedMandatory.length,
        missedCount: isInnRestToday ? 0 : missedMandatory.length,
        streak:
          projectedStatus === "disciplined"
            ? state.disciplinedStreak + 1
            : projectedStatus === "inn_rest"
            ? state.disciplinedStreak
            : 0,
        ...(recentHistory.length > 0 ? { recentHistory } : {}),
        language: lang,
      }),
    }).then(async (res) => {
      if (!res.ok) return undefined;
      const data = await res.json();
      return typeof data.verdictNote === "string" ? data.verdictNote : undefined;
    });

    const shouldFetchPunishment =
      !isInnRestToday && missedMandatory.length > 0 && !state.punishmentLocked;
    const primaryMissed = missedMandatory[0];
    const missedSkill = primaryMissed
      ? state.skills.find((s) => s.id === primaryMissed.skillId) ?? state.skills[0]
      : undefined;

    const punishmentPromise = shouldFetchPunishment && primaryMissed
      ? fetch("/api/ai/generate-punishment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            missedQuestTitles: missedMandatory.map((q) => q.title),
            missedSkillName:
              missedSkill?.name ?? (lang === "vi" ? "Kỹ năng cốt lõi" : "Core Craft"),
            missedSkillId: missedSkill?.id ?? primaryMissed.skillId,
            vision5Yr: state.vision5Yr,
            comfortBoundaries: state.comfortBoundaries,
            language: lang,
          }),
        }).then(async (res) => {
          if (!res.ok) return undefined;
          const pData = await res.json();
          if (pData.punishment?.title) {
            return {
              title: pData.punishment.title,
              description: pData.punishment.description,
              skillId: missedSkill?.id,
            };
          }
          return undefined;
        })
      : Promise.resolve(undefined);

    const [verdictResult, punishmentResult] = await Promise.allSettled([
      verdictPromise,
      punishmentPromise,
    ]);

    if (verdictResult.status === "fulfilled" && verdictResult.value) {
      aiVerdict = verdictResult.value;
    }
    if (punishmentResult.status === "fulfilled" && punishmentResult.value) {
      aiPunishment = punishmentResult.value;
    }

    const result = settleEveningCampfire(
      {
        winNote:
          winNote.trim() ||
          (isInnRestToday
            ? lang === "vi"
              ? "Đã nghỉ ngày phục hồi có kế hoạch."
              : "Took a Planned Rest Day."
            : lang === "vi"
            ? "Đã chốt tổng kết hôm nay."
            : "Closed today's check-in."),
        obstacleNote:
          obstacleNote.trim() || (lang === "vi" ? "Không ghi nhận." : "None noted."),
        disciplineRating,
        verdictNote: aiVerdict,
      },
      aiPunishment
    );

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    setVerdictNote(aiVerdict ?? null);
    setSummary(result.summary ?? null);
    setWinNote("");
    setObstacleNote("");
    setSubmitting(false);
  }

  const sealedStatus = summary?.dayStatus ?? todaysLog?.status;
  const sealedCompleted = summary?.completedCount ?? todaysLog?.completedCount ?? completedMandatory.length;
  const sealedMissed = summary?.missedCount ?? todaysLog?.missedCount ?? missedMandatory.length;
  const sealedXp = summary?.xpEarnedToday ?? todaysLog?.xpEarned ?? xpEarnedToday;
  const sealedDecayed = summary?.xpDecayed ?? todaysLog?.xpDecayed ?? 0;
  const sealedStreak = summary?.newStreak ?? state.disciplinedStreak;
  const sealedVerdict = verdictNote ?? todaysLog?.verdictNote ?? null;
  const sealedPunishmentTriggered =
    summary?.punishmentTriggered ??
    (Boolean(state.punishmentLocked) &&
      (sealedStatus === "partial" || sealedStatus === "missed"));
  const sealedCardVariant = sealedPunishmentTriggered
    ? "crimson"
    : sealedStatus === "partial" || sealedStatus === "missed"
    ? "wood"
    : "ember";
  const sealedHeading =
    summary?.innRestProtected || sealedStatus === "inn_rest"
      ? dict.campfire.sealedRestHeading
      : sealedStatus === "disciplined"
      ? dict.campfire.sealedDisciplinedHeading
      : sealedPunishmentTriggered
      ? sealedStatus === "partial"
        ? dict.campfire.sealedPartialRecoveryHeading
        : dict.campfire.sealedMissedRecoveryHeading
      : sealedStatus === "partial"
      ? dict.campfire.sealedPartialSavedHeading
      : sealedStatus === "missed"
      ? dict.campfire.sealedMissedSavedHeading
      : dict.campfire.sealedDefaultHeading;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Atmospheric Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] uppercase tracking-[0.2em] text-amber-lantern">
            {interpolate(dict.campfire.eyebrow, { dayKey: todayKey })}
          </p>
          <h1 className="font-display mt-1 text-2xl text-parchment sm:text-3xl">
            {dict.campfire.title}
          </h1>
          <p className="mt-1 text-xs text-ash">{dict.campfire.subtitle}</p>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-lantern/40 bg-amber-lantern/10 shadow-[0_0_25px_rgba(245,166,35,0.18)]">
          <Flame className="h-6 w-6 text-amber-lantern" />
        </span>
      </div>

      {/* Verdict Summary / Real-Time Day Closed View */}
      {summary || isDayClosed ? (
        <TavernCard
          variant={sealedCardVariant}
          rivets
          scrollTrim
          className="p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="font-mono-num inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-amber-lantern">
                <Lock className="h-3.5 w-3.5" />
                {interpolate(dict.tavern.dayClosedTag, {
                  dayKey: summary?.judgedDayKey ?? todayKey,
                })}
              </p>
              <h2 className="font-display mt-1 text-2xl text-parchment">
                {sealedHeading}
              </h2>
              <p className="mt-1 text-xs text-ash">{dict.campfire.sealedSubtitle}</p>
            </div>

            <div className="shrink-0 rounded-xl border border-tavern-border bg-tavern-bg px-4 py-2.5 text-right">
              <div className="text-[10px] font-medium uppercase tracking-wider text-ash">
                {dict.tavern.nextDayUnlocksIn}
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-lantern" />
                <MidnightCountdown />
              </div>
            </div>
          </div>

          {sealedVerdict && (
            <blockquote className="mt-4 rounded-xl border border-gold/25 bg-tavern-bg/90 p-4 text-sm italic leading-relaxed text-parchment/95">
              &ldquo;{sealedVerdict}&rdquo;
            </blockquote>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
              <div className="text-[11px] text-ash">
                {dict.campfire.statQuestsCompleted}
              </div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-parchment">
                {sealedCompleted}/{sealedCompleted + sealedMissed}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
              <div className="text-[11px] text-ash">{dict.campfire.statXpEarned}</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-verdant">
                +{sealedXp}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
              <div className="text-[11px] text-ash">
                {dict.campfire.statConsistencyDrop}
              </div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-crimson">
                -{sealedDecayed}
              </div>
            </div>
            <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
              <div className="text-[11px] text-ash">{dict.campfire.statStreak}</div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-amber-lantern">
                {interpolate(dict.common.daysShort, { count: sealedStreak })}
              </div>
            </div>
          </div>

          {summary && summary.deLeveledSkills.length > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-crimson/45 bg-crimson/12 p-3 text-xs text-crimson">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {dict.campfire.deLeveledBanner}{" "}
                <strong>{summary.deLeveledSkills.join(", ")}</strong>
              </span>
            </div>
          )}

          {summary?.punishmentTriggered && summary.punishmentQuestTitle && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-crimson/45 bg-crimson/12 p-3.5 text-xs text-parchment">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
              <div>
                <div className="font-semibold text-crimson">
                  {interpolate(dict.campfire.recoveryAssignedTitle, {
                    title: summary.punishmentQuestTitle,
                  })}
                </div>
                <p className="mt-0.5 text-parchment/85">
                  {dict.campfire.recoveryAssignedBody}
                </p>
              </div>
            </div>
          )}

          {summary?.innRestEarned && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-lantern/45 bg-amber-lantern/15 p-3 text-xs text-amber-lantern">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{dict.campfire.restEarnedBanner}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Link
              href="/log"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/35 bg-tavern-surface px-4 py-2.5 text-xs font-semibold text-parchment hover:border-amber-lantern"
            >
              <TrendingUp className="h-4 w-4 text-gold" />
              {dict.campfire.viewGrowthLog}
            </Link>
            <Link
              href="/tavern"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-2.5 text-xs font-semibold text-tavern-surface shadow-md transition-[opacity,filter] hover:brightness-110"
            >
              {dict.campfire.returnToToday}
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
              {dict.campfire.step1Title}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
                <div className="text-[11px] text-ash">
                  {dict.campfire.dailyQuestsDone}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-verdant">
                  {completedMandatory.length}/{todaysDailies.length}
                </div>
              </div>
              <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
                <div className="text-[11px] text-ash">{dict.campfire.statXpEarned}</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-amber-lantern">
                  +{xpEarnedToday}
                </div>
              </div>
              <div className="rounded-lg border border-gold/20 bg-tavern-bg p-3">
                <div className="text-[11px] text-ash">
                  {dict.campfire.needsPractice}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-crimson">
                  {atRiskSkills.length}{" "}
                  {atRiskSkills.length === 1
                    ? dict.campfire.skillSingular
                    : dict.campfire.skillPlural}
                </div>
              </div>
            </div>

            {isInnRestToday ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-lantern/35 bg-amber-lantern/10 p-3 text-xs text-amber-lantern">
                <Moon className="h-4 w-4 shrink-0" />
                <span>{dict.campfire.restProtectsTonight}</span>
              </div>
            ) : missedMandatory.length > 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-crimson/45 bg-crimson/12 p-3 text-xs text-crimson">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                <div>
                  <strong>{dict.campfire.headsUpPrefix}</strong>{" "}
                  {interpolate(
                    missedMandatory.length === 1
                      ? dict.campfire.unfinishedWarningSingular
                      : dict.campfire.unfinishedWarning,
                    {
                      count: missedMandatory.length,
                      titles: missedMandatory.map((q) => q.title).join(", "),
                    }
                  )}
                </div>
              </div>
            ) : todaysDailies.length === 0 ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 p-3 text-xs text-parchment/85">
                <Clock className="h-4 w-4 shrink-0 text-gold" />
                <span>{dict.campfire.noDailiesScheduled}</span>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-verdant/40 bg-verdant/10 p-3 text-xs text-verdant">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{dict.campfire.allCompletedBanner}</span>
              </div>
            )}
          </TavernCard>

          {/* Step 2: Fireside Reflection Prompts */}
          <TavernCard variant="scroll" rivets scrollTrim className="p-6">
            <p className="font-mono-num text-[11px] uppercase tracking-widest text-amber-lantern">
              {dict.campfire.step2Title}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="campfire-win-note"
                    className="block text-xs font-semibold uppercase tracking-wider text-gold/90"
                  >
                    {dict.campfire.winPrompt}
                  </label>
                  <span className="font-mono-num shrink-0 text-[11px] text-ash/70">
                    {winNote.length}/600
                  </span>
                </div>
                <textarea
                  id="campfire-win-note"
                  rows={2}
                  required
                  maxLength={600}
                  value={winNote}
                  onChange={(e) => {
                    setWinNote(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={dict.campfire.winPlaceholder}
                  className="w-full rounded-lg border border-gold/25 bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="campfire-obstacle-note"
                    className="block text-xs font-semibold uppercase tracking-wider text-gold/90"
                  >
                    {dict.campfire.obstaclePrompt}
                  </label>
                  <span className="font-mono-num shrink-0 text-[11px] text-ash/70">
                    {obstacleNote.length}/600
                  </span>
                </div>
                <textarea
                  id="campfire-obstacle-note"
                  rows={2}
                  required
                  maxLength={600}
                  value={obstacleNote}
                  onChange={(e) => {
                    setObstacleNote(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={dict.campfire.obstaclePlaceholder}
                  className="w-full rounded-lg border border-gold/25 bg-tavern-bg px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/60 focus:border-amber-lantern focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gold/90">
                  {dict.campfire.disciplinePrompt} ({disciplineRating}/5)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setDisciplineRating(rating)}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                        rating <= disciplineRating
                          ? "border-amber-lantern/60 bg-amber-lantern/18 text-amber-lantern shadow-[0_0_12px_rgba(245,166,35,0.2)]"
                          : "border-gold/20 bg-tavern-bg text-ash/60 hover:border-gold/40"
                      }`}
                      aria-label={
                        lang === "vi"
                          ? `Đánh giá kỷ luật ${rating} trên 5`
                          : `Rate discipline ${rating} out of 5`
                      }
                    >
                      <Flame className="h-5 w-5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-crimson/40 bg-crimson/12 p-3 text-xs text-crimson">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="scroll-divider my-5" />

            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-[11px] text-ash">
                {lang === "vi"
                  ? `Chốt ngày sẽ lưu ${todayKey} đến nửa đêm giờ địa phương, khi nhiệm vụ ngày mai tự động mở khóa.`
                  : `Closing saves ${todayKey} until local midnight, when tomorrow's quests unlock automatically.`}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-lantern to-ember px-5 py-3 text-xs font-semibold text-tavern-surface shadow-md transition-[opacity,filter] hover:brightness-110 disabled:opacity-60 sm:w-auto"
              >
                <Flame className="h-4 w-4" />
                {submitting ? dict.campfire.sealingDay : dict.campfire.closeDaySubmit}
              </button>
            </div>
          </TavernCard>
        </form>
      )}

      {/* Day 5+ Contextual Upgrade Moment (Free users with >= 5 logged days) */}
      <UpgradeInsightCard context="campfire" />
    </div>
  );
}
