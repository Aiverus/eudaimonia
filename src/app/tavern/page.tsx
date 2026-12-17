"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Lock,
  Moon,
  Plus,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  addDaysToDayKey,
  DAYS_PER_INN_REST_TOKEN,
  getSkillStatus,
  type JudgmentSummary,
  type Quest,
} from "@/lib/engine";
import { useGame } from "@/components/providers/GameProvider";
import { AppShell } from "@/components/layout/AppShell";
import { TavernCard } from "@/components/ui/TavernCard";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ProofModal } from "@/components/quests/ProofModal";
import { QuestFocusTimer } from "@/components/quests/QuestFocusTimer";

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
  return <span className="font-mono-num text-xs text-parchment">{label}</span>;
});

export default function TodayPage() {
  return (
    <AppShell>
      <TodayContent />
    </AppShell>
  );
}

function TodayContent() {
  const {
    state,
    swearOath,
    submitQuestProof,
    createSideQuest,
    activateInnRest,
    settleEveningCampfire,
  } = useGame();

  const [activeProofQuest, setActiveProofQuest] = useState<Quest | null>(null);
  const handleTimerComplete = useCallback((quest: Quest) => {
    setActiveProofQuest(quest);
  }, []);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Progressive disclosure states (calm by default!)
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showMilestonesDrawer, setShowMilestonesDrawer] = useState(false);
  const [showSideDrawer, setShowSideDrawer] = useState(false);
  const [showInnModal, setShowInnModal] = useState(false);

  // Inline Evening Check-In state
  const [winNote, setWinNote] = useState("");
  const [obstacleNote, setObstacleNote] = useState("");
  const [disciplineRating, setDisciplineRating] = useState(4);
  const [settling, setSettling] = useState(false);
  const [verdictNote, setVerdictNote] = useState<string | null>(null);
  const [verdictSummary, setVerdictSummary] = useState<JudgmentSummary | null>(null);

  // Side quest form
  const [sideTitle, setSideTitle] = useState("");
  const [sideSkillId, setSideSkillId] = useState("");
  const [sideDiff, setSideDiff] = useState<"easy" | "medium" | "hard">("medium");

  const skillMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state>["skills"][number]>();
    state?.skills.forEach((s) => map.set(s.id, s));
    return map;
  }, [state]);

  if (!state) return null;

  const isOathSworn = state.oathSwornDayKey === state.currentDayKey;
  const isInnRestToday = state.innRestScheduledForDayKey === state.currentDayKey;
  const activeChapter = state.chapters.find((c) => c.index === state.activeChapterIndex);

  const activePunishment = state.activePunishmentQuestId
    ? state.quests.find((q) => q.id === state.activePunishmentQuestId && q.status !== "completed")
    : undefined;

  const todaysDailies = state.quests.filter(
    (q) => q.type === "daily" && q.dueDate === state.currentDayKey
  );
  const completedCount = todaysDailies.filter((q) => q.status === "completed").length;
  const missedCount = todaysDailies.length - completedCount;
  const progressRatio =
    todaysDailies.length > 0 ? completedCount / todaysDailies.length : 0;

  const sideQuests = state.quests.filter(
    (q) => q.type === "side" && q.dueDate === state.currentDayKey
  );
  const weeklyQuests = state.quests.filter(
    (q) =>
      q.type === "weekly" &&
      q.chapterIndex <= state.activeChapterIndex &&
      q.status !== "missed" &&
      q.dueDate >= state.currentDayKey
  );
  const activeBosses = state.quests.filter(
    (q) => q.type === "boss" && q.chapterIndex === state.activeChapterIndex
  );

  function showBanner(kind: "ok" | "err", text: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ kind, text });
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }

  function handleAddSide(e: React.FormEvent) {
    e.preventDefault();
    if (!sideTitle.trim()) return;
    createSideQuest({
      title: sideTitle.trim(),
      description: "",
      skillId: sideSkillId || state!.skills[0].id,
      difficulty: sideDiff,
    });
    setSideTitle("");
    showBanner("ok", "Extra task added to Today.");
  }

  function handleScheduleRest(targetDayKey: string) {
    const res = activateInnRest(targetDayKey);
    if (!res.ok) {
      showBanner("err", res.error || "Could not schedule Rest Shield.");
      return;
    }
    setShowInnModal(false);
    showBanner("ok", `Rest Shield active for ${targetDayKey}. Decay & penalties paused.`);
  }

  async function handleEveningClose(e: React.FormEvent) {
    e.preventDefault();
    if (!state) return;
    setSettling(true);

    const projectedStatus = isInnRestToday
      ? "inn_rest"
      : missedCount === 0 && todaysDailies.length > 0
      ? "disciplined"
      : completedCount > 0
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
          winNote: winNote.trim() || "Completed daily check-in.",
          obstacleNote: obstacleNote.trim() || "None noted.",
          disciplineRating,
          completedCount,
          missedCount: isInnRestToday ? 0 : missedCount,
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

      const missedList = todaysDailies.filter((q) => q.status !== "completed");
      if (!isInnRestToday && missedList.length > 0 && !state.punishmentLocked) {
        const primaryMissed = missedList[0];
        const missedSkill =
          state.skills.find((s) => s.id === primaryMissed.skillId) ?? state.skills[0];
        const punRes = await fetch("/api/ai/generate-punishment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            missedQuestTitles: missedList.map((q) => q.title),
            missedSkillName: missedSkill?.name ?? "Core Skill",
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
      // Deterministic fallback runs seamlessly
    }

    const summary = settleEveningCampfire(
      {
        winNote: winNote.trim() || (isInnRestToday ? "Rested cleanly." : "Closed today."),
        obstacleNote: obstacleNote.trim() || "None noted.",
        disciplineRating,
        verdictNote: aiVerdict,
      },
      aiPunishment
    );

    setVerdictNote(aiVerdict ?? null);
    setVerdictSummary(summary);
    setWinNote("");
    setObstacleNote("");
    setSettling(false);
  }

  return (
    <div className="space-y-6">
      {/* Top-Down 5-Year North Star Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/tree"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-lantern/90 hover:text-amber-lantern"
          >
            <span>
              Chapter {state.activeChapterIndex}: {activeChapter?.title}
            </span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <h1 className="font-display mt-1 text-2xl font-semibold text-parchment sm:text-3xl">
            Today
          </h1>
          <p className="mt-1 line-clamp-1 max-w-lg text-xs text-ash">
            North Star: &ldquo;{state.vision5Yr}&rdquo;
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#161310] px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-lantern" />
            <MidnightCountdown />
          </div>
          <button
            type="button"
            onClick={() => setShowInnModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161310] px-3 py-1.5 text-xs text-ash transition-colors hover:border-white/20 hover:text-parchment"
          >
            <Moon className="h-3.5 w-3.5 text-gold" />
            <span className="font-mono-num text-parchment">{state.innRestTokens}</span>
            <span className="hidden sm:inline">Rest</span>
          </button>
        </div>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-verdant/40 bg-verdant/12 text-[#a4e2ae]"
              : "border-crimson/45 bg-crimson/12 text-[#ff9b87]"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Midnight Verdict Card (shown right after settling evening check-in) */}
      {verdictSummary && (
        <TavernCard
          variant={verdictSummary.punishmentTriggered ? "crimson" : "amber"}
          className="p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                Day Closed • {verdictSummary.judgedDayKey} → {verdictSummary.nextDayKey}
              </p>
              <h2 className="font-display mt-1 text-xl font-semibold text-parchment">
                {verdictSummary.innRestProtected
                  ? "Rest Shield honored"
                  : verdictSummary.dayStatus === "disciplined"
                  ? "Strong day — streak extended"
                  : "Missed deadline — trial assigned"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setVerdictSummary(null);
                setShowCheckIn(false);
              }}
              className="rounded-lg bg-white/[0.06] px-3 py-1.5 text-xs text-parchment hover:bg-white/[0.12]"
            >
              Done
            </button>
          </div>

          {verdictNote && (
            <p className="mt-3 text-sm leading-relaxed text-parchment/90">{verdictNote}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-verdant">
              +{verdictSummary.xpEarnedToday} XP
            </span>
            {verdictSummary.xpDecayed > 0 && (
              <span className="font-mono-num rounded-full bg-crimson/20 px-3 py-1 text-[#ff9b87]">
                -{verdictSummary.xpDecayed} XP decayed
              </span>
            )}
            <span className="font-mono-num rounded-full bg-white/[0.06] px-3 py-1 text-amber-lantern">
              {verdictSummary.newStreak}d streak
            </span>
            <Link
              href="/log"
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-amber-lantern hover:underline"
            >
              See habit insights <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </TavernCard>
      )}

      {/* Active Punishment Trial (only shown when triggered) */}
      {state.punishmentLocked && activePunishment && (
        <TavernCard variant="crimson" className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#ff9b87]">
                <Lock className="h-3.5 w-3.5" />
                Accountability Trial Active
              </div>
              <h2 className="font-display text-lg font-semibold text-parchment">
                {activePunishment.title}
              </h2>
              <p className="text-xs leading-relaxed text-parchment/80">
                {activePunishment.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveProofQuest(activePunishment)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#d95b43] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <ShieldAlert className="h-4 w-4" />
              Complete Trial
            </button>
          </div>
        </TavernCard>
      )}

      {/* Rest Shield Active Notice */}
      {isInnRestToday && (
        <TavernCard variant="amber" className="flex items-center gap-3 p-4 text-xs">
          <Moon className="h-4 w-4 shrink-0 text-amber-lantern" />
          <span className="text-parchment/90">
            <strong>Rest Shield active today</strong> ({state.currentDayKey}) — skill decay and
            midnight penalties are paused.
          </span>
        </TavernCard>
      )}

      {/* PRIMARY FOCUS: Today's Core Quests */}
      <TavernCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-parchment">
              Daily Focus ({completedCount}/{todaysDailies.length})
            </h2>
            <p className="text-xs text-ash">
              Tap any quest to log 1 line of proof and compound your skills.
            </p>
          </div>

          {!isOathSworn && !isInnRestToday && (
            <button
              type="button"
              onClick={() => {
                swearOath();
                showBanner("ok", "Today's focus locked in until midnight.");
              }}
              className="rounded-full border border-amber-lantern/35 bg-amber-lantern/10 px-3 py-1 text-[11px] font-medium text-amber-lantern transition-colors hover:bg-amber-lantern/20"
            >
              Lock commitment
            </button>
          )}
        </div>

        {/* Clean GPU-transform progress bar */}
        <div className="xp-track mt-4 h-1.5 w-full overflow-hidden rounded-full">
          <div
            className="h-full w-full origin-left rounded-full bg-amber-lantern transition-transform duration-300"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>

        <div className="mt-5 space-y-2.5">
          {todaysDailies.map((quest) => {
            const skill = skillMap.get(quest.skillId);
            const done = quest.status === "completed";
            const skillStatus = skill ? getSkillStatus(skill, state.currentDayKey) : "thriving";
            const needsAttention = !done && (skillStatus === "rusty" || skillStatus === "decaying");

            return (
              <div
                key={quest.id}
                className={`relative flex items-start gap-3.5 overflow-hidden rounded-xl border p-4 transition-colors ${
                  done
                    ? "border-verdant/25 bg-verdant/[0.05]"
                    : "border-white/[0.07] bg-[#120f0d] hover:border-white/15"
                }`}
              >
                <button
                  type="button"
                  disabled={done}
                  onClick={() => setActiveProofQuest(quest)}
                  aria-label={`Complete ${quest.title}`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    done
                      ? "border-verdant bg-verdant text-[#0f0d0b]"
                      : "border-white/25 bg-transparent hover:border-amber-lantern"
                  }`}
                >
                  {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => setActiveProofQuest(quest)}
                      className={`text-left text-sm font-medium ${
                        done ? "text-ash line-through" : "text-parchment hover:text-amber-lantern"
                      }`}
                    >
                      {quest.title}
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <QuestFocusTimer
                        quest={quest}
                        disabled={done}
                        onTimerComplete={handleTimerComplete}
                      />
                      <span className="font-mono-num shrink-0 text-xs text-amber-lantern/90">
                        +{quest.xpReward}
                      </span>
                    </div>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ash">
                    <span>{skill?.name}</span>
                    {needsAttention && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#ff9b87]">
                        <AlertTriangle className="h-3 w-3" />
                        Needs practice (decay risk)
                      </span>
                    )}
                  </div>

                  {done && quest.proofText && (
                    <p className="mt-2 text-xs italic text-ash">
                      &ldquo;{quest.proofText}&rdquo;
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </TavernCard>

      {/* STEP 2 OF LINEAR FLOW: Inline Evening Check-In */}
      <TavernCard variant="surface" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCheckIn((v) => !v)}
          className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-white/[0.02]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-lantern/12 text-amber-lantern">
              <Flame className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-sm font-semibold text-parchment">
                Evening Check-In &amp; Close Day
              </div>
              <div className="text-xs text-ash">
                60-second reflection • Feeds your habit pattern insights
              </div>
            </div>
          </div>
          {showCheckIn ? (
            <ChevronUp className="h-4 w-4 text-ash" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ash" />
          )}
        </button>

        {showCheckIn && (
          <form
            onSubmit={handleEveningClose}
            className="space-y-4 border-t border-white/[0.07] p-5"
          >
            {!isInnRestToday && missedCount > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-crimson/35 bg-crimson/10 p-3 text-xs text-[#ffb09e]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {missedCount} daily quest{missedCount === 1 ? "" : "s"} still open. Closing
                  midnight now will assign an accountability trial tomorrow.
                </span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ash">
                  One win today
                </label>
                <textarea
                  rows={2}
                  required
                  value={winNote}
                  onChange={(e) => setWinNote(e.target.value)}
                  placeholder="What went well?"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ash">
                  Main obstacle or trigger
                </label>
                <textarea
                  rows={2}
                  required
                  value={obstacleNote}
                  onChange={(e) => setObstacleNote(e.target.value)}
                  placeholder="What slowed you down? (Used for pattern detection)"
                  className="w-full rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2.5 text-sm text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-ash">Discipline:</span>
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDisciplineRating(r)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                      r <= disciplineRating
                        ? "border-amber-lantern/60 bg-amber-lantern/15 text-amber-lantern"
                        : "border-white/10 bg-[#110e0c] text-ash"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={settling}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-5 py-2.5 text-xs font-semibold text-[#14100b] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {settling ? "Closing Day..." : `Close ${state.currentDayKey}`}
              </button>
            </div>
          </form>
        )}
      </TavernCard>

      {/* PROGRESSIVE DISCLOSURE DRAWERS: Hardcore Depth Without Clutter */}
      <div className="space-y-3">
        {/* Drawer 1: Chapter Boss & Weekly Stretch */}
        <TavernCard variant="surface">
          <button
            type="button"
            onClick={() => setShowMilestonesDrawer((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Crown className="h-3.5 w-3.5 text-amber-lantern" />
              Chapter Milestone &amp; Weekly Challenge
              {state.punishmentLocked && (
                <span className="rounded-full bg-crimson/20 px-2 py-0.5 text-[10px] text-[#ff9b87]">
                  Locked
                </span>
              )}
            </span>
            {showMilestonesDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showMilestonesDrawer && (
            <div className="grid gap-3 border-t border-white/[0.07] p-5 sm:grid-cols-2">
              {activeBosses.map((boss) => {
                const done = boss.status === "completed";
                return (
                  <div
                    key={boss.id}
                    className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-4"
                  >
                    <div className="text-[11px] font-medium uppercase tracking-wider text-amber-lantern">
                      90-Day Chapter Boss • +{boss.xpReward} XP
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-parchment">{boss.title}</h3>
                    <p className="mt-1 text-xs text-ash">{boss.description}</p>
                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(boss)}
                      className="mt-3 w-full rounded-lg border border-amber-lantern/40 bg-amber-lantern/10 px-3 py-2 text-xs font-medium text-amber-lantern transition-colors hover:bg-amber-lantern hover:text-[#14100b] disabled:opacity-40"
                    >
                      {done
                        ? "Completed"
                        : state.punishmentLocked
                        ? "Complete Trial to Unlock"
                        : "Submit Deliverable Proof"}
                    </button>
                  </div>
                );
              })}

              {weeklyQuests.map((wq) => {
                const done = wq.status === "completed";
                return (
                  <div
                    key={wq.id}
                    className="rounded-xl border border-white/[0.08] bg-[#120f0d] p-4"
                  >
                    <div className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-gold">
                      <Sparkles className="h-3 w-3" />
                      Weekly Stretch • +{wq.xpReward} XP
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-parchment">{wq.title}</h3>
                    <p className="mt-1 text-xs text-ash">{wq.description}</p>
                    <button
                      type="button"
                      disabled={done || state.punishmentLocked}
                      onClick={() => setActiveProofQuest(wq)}
                      className="mt-3 w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
                    >
                      {done ? "Completed" : "Log Proof"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </TavernCard>

        {/* Drawer 2: Extra Side Quests */}
        <TavernCard variant="surface">
          <button
            type="button"
            onClick={() => setShowSideDrawer((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ash transition-colors hover:text-parchment"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-3.5 w-3.5 text-ash" />
              Optional Extra Tasks ({sideQuests.length})
            </span>
            {showSideDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showSideDrawer && (
            <div className="space-y-3 border-t border-white/[0.07] p-5">
              <form onSubmit={handleAddSide} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  value={sideTitle}
                  onChange={(e) => setSideTitle(e.target.value)}
                  placeholder="Add an optional bonus task..."
                  className="flex-1 rounded-xl border border-white/10 bg-[#110e0c] px-3.5 py-2 text-xs text-parchment placeholder:text-ash/50 focus:border-amber-lantern/70 focus:outline-none"
                />
                <select
                  value={sideSkillId || state.skills[0]?.id}
                  onChange={(e) => setSideSkillId(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment"
                >
                  {state.skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={sideDiff}
                  onChange={(e) => setSideDiff(e.target.value as "easy" | "medium" | "hard")}
                  className="rounded-xl border border-white/10 bg-[#110e0c] px-3 py-2 text-xs text-parchment"
                >
                  <option value="easy">+25 XP</option>
                  <option value="medium">+45 XP</option>
                  <option value="hard">+75 XP</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-white/[0.08] px-4 py-2 text-xs font-medium text-parchment hover:bg-white/[0.14]"
                >
                  Add
                </button>
              </form>

              {sideQuests.map((q) => {
                const done = q.status === "completed";
                return (
                  <div
                    key={q.id}
                    className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-xl border border-white/[0.07] bg-[#120f0d] px-3.5 py-2.5 text-xs"
                  >
                    <span className={done ? "text-ash line-through" : "text-parchment"}>
                      {q.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <QuestFocusTimer
                        quest={q}
                        disabled={done}
                        onTimerComplete={handleTimerComplete}
                      />
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-verdant" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveProofQuest(q)}
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-parchment hover:border-amber-lantern"
                        >
                          Done (+{q.xpReward})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TavernCard>
      </div>

      {/* Proof Modal */}
      {activeProofQuest && (
        <ProofModal
          quest={activeProofQuest}
          skill={skillMap.get(activeProofQuest.skillId)}
          onClose={() => setActiveProofQuest(null)}
          onSubmit={(proof) => {
            const res = submitQuestProof(activeProofQuest.id, proof);
            if (res.ok) {
              const lvlEvent = res.events?.find((e) => e.type === "level_up");
              if (lvlEvent) {
                showBanner("ok", lvlEvent.title);
              } else if (activeProofQuest.type === "punishment") {
                showBanner("ok", "Accountability trial completed! Milestones unlocked.");
              } else {
                showBanner("ok", `Completed (+${activeProofQuest.xpReward} XP)`);
              }
            }
            return res;
          }}
        />
      )}

      {/* Rest Shield (Inn Token) Modal */}
      {showInnModal && (
        <ModalPortal onClose={() => setShowInnModal(false)} ariaLabel="Rest Shield">
          <TavernCard variant="elevated" className="my-auto w-full max-w-md p-6">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-amber-lantern" />
              <h2 className="font-display text-lg font-semibold text-parchment">Rest Shield</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ash">
              Earn 1 Rest Shield every {DAYS_PER_INN_REST_TOKEN} disciplined days (max 3). Activate{" "}
              <strong className="text-parchment">in advance</strong> for exams or sick days to pause
              decay and penalties.
            </p>
            <div className="mt-4 rounded-xl bg-[#110e0c] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-ash">Available Shields</span>
                <span className="font-mono-num font-semibold text-amber-lantern">
                  {state.innRestTokens} / 3
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ash">Next Shield Progress</span>
                <span className="font-mono-num text-parchment">
                  {state.disciplinedDaysTowardsToken} / {DAYS_PER_INN_REST_TOKEN} days
                </span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={state.innRestTokens <= 0 || isInnRestToday}
                onClick={() => handleScheduleRest(state.currentDayKey)}
                className="rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Pause Today
              </button>
              <button
                type="button"
                disabled={state.innRestTokens <= 0}
                onClick={() => handleScheduleRest(addDaysToDayKey(state.currentDayKey, 1))}
                className="rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-parchment hover:border-amber-lantern disabled:opacity-40"
              >
                Pause Tomorrow
              </button>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInnModal(false)}
                className="rounded-xl px-4 py-1.5 text-xs text-ash hover:text-parchment"
              >
                Close
              </button>
            </div>
          </TavernCard>
        </ModalPortal>
      )}
    </div>
  );
}
